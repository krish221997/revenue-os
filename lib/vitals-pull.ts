import "server-only";

import { executeAction } from "@/lib/one-api";
import { getConnectionByPlatform } from "@/lib/db";
import { ONE_ACTIONS } from "@/lib/one-actions";
import type { VitalSigns } from "@/types/vitals";

/**
 * Pulls live revenue + pipeline numbers from Stripe and HubSpot.
 *
 * Cached for 30s — vitals route is polled by the dashboard every 2-3s
 * and we don't want to pound Stripe / HubSpot for the same value
 * thirty times a minute. On error, we fall back to the previous cache
 * (graceful degradation) and only re-throw if the very first pull
 * fails.
 */

interface CachedVitals {
  ts: number;
  data: VitalSigns;
}

let cache: CachedVitals | null = null;
const TTL_MS = 30_000;

/**
 * Drop the cached vitals so the next /api/vitals call refetches.
 * Called by the connection persist + delete routes — without this,
 * just-connected platforms wouldn't show their numbers for up to 30s
 * even on a hard browser refresh (cache lives server-side).
 */
export function invalidateVitalsCache(): void {
  cache = null;
}

interface StripeCharge {
  id: string;
  amount: number;
  status: string;
  created: number; // unix seconds
}

/**
 * Pull up to 300 succeeded charges from the last 30 days, paginating
 * through Stripe's `starting_after` cursors. 3 pages × 100 ≈ enough for
 * any reasonable demo without burning round-trips.
 */
async function pullStripeCharges(): Promise<StripeCharge[]> {
  const stripe = getConnectionByPlatform("stripe");
  if (!stripe) return [];

  const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 86_400;
  const all: StripeCharge[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < 3; page++) {
    const query: Record<string, string> = {
      limit: "100",
      "created[gte]": String(thirtyDaysAgo),
    };
    if (cursor) query.starting_after = cursor;

    const res = (await executeAction({
      actionId: ONE_ACTIONS.stripe.listCharges,
      connectionKey: stripe.connectionKey,
      method: "GET",
      passthroughPath: "charges",
      query,
    })) as { data?: StripeCharge[]; has_more?: boolean };

    const rows = res.data ?? [];
    all.push(...rows);
    if (!res.has_more || rows.length === 0) break;
    cursor = rows[rows.length - 1].id;
  }
  return all;
}

interface HubSpotContact {
  properties?: { lifecyclestage?: string };
}

async function pullHubSpotPipeline(): Promise<{
  leads: number;
  trial: number;
  customers: number;
}> {
  const hubspot = getConnectionByPlatform("hubspot");
  if (!hubspot) return { leads: 0, trial: 0, customers: 0 };

  // One search returns all contacts with their lifecyclestage; we
  // bucket locally. Faster than 3 separate searches.
  const res = (await executeAction({
    actionId: ONE_ACTIONS.hubspot.searchContacts,
    connectionKey: hubspot.connectionKey,
    method: "POST",
    passthroughPath: "crm/v3/objects/contacts/search",
    body: {
      properties: ["lifecyclestage"],
      limit: 100,
    },
  })) as { results?: HubSpotContact[] };

  const counts = { leads: 0, trial: 0, customers: 0 };
  for (const c of res.results ?? []) {
    const stage = c.properties?.lifecyclestage;
    if (stage === "lead") counts.leads++;
    else if (
      stage === "opportunity" ||
      stage === "marketingqualifiedlead" ||
      stage === "salesqualifiedlead"
    )
      counts.trial++;
    else if (stage === "customer") counts.customers++;
  }
  return counts;
}

/**
 * Build a 30-bucket daily sparkline of revenue (in dollars). Most
 * recent day is last. Empty days are zero. Even if there are no
 * charges we return 30 buckets so the chart doesn't go jagged.
 */
function buildDailySparkline(
  charges: StripeCharge[],
): number[] {
  const buckets = new Array<number>(30).fill(0);
  const now = Date.now();
  const dayMs = 86_400_000;
  for (const c of charges) {
    if (c.status !== "succeeded") continue;
    const ageDays = Math.floor((now - c.created * 1000) / dayMs);
    if (ageDays < 0 || ageDays >= 30) continue;
    // bucket 29 = today, bucket 0 = 29 days ago
    buckets[29 - ageDays] += c.amount / 100;
  }
  return buckets;
}

/** Fresh pull — call only via getVitalsCached. */
async function pullVitalsFresh(
  paidToday: number,
): Promise<VitalSigns> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayUnix = Math.floor(startOfDay.getTime() / 1000);

  const [stripeRes, hubspotRes] = await Promise.allSettled([
    pullStripeCharges(),
    pullHubSpotPipeline(),
  ]);

  const charges =
    stripeRes.status === "fulfilled" ? stripeRes.value : [];
  const pipeline =
    hubspotRes.status === "fulfilled"
      ? hubspotRes.value
      : { leads: 0, trial: 0, customers: 0 };

  const succeeded = charges.filter((c) => c.status === "succeeded");

  // 30-day revenue (rolling) — closest proxy for MRR without going
  // into subscription math. Stripe's own dashboard shows the same.
  const mrrCents = succeeded.reduce((s, c) => s + c.amount, 0);

  // Today's charges
  const todayCharges = succeeded.filter((c) => c.created >= todayUnix);
  const todayCollectedCents = todayCharges.reduce(
    (s, c) => s + c.amount,
    0,
  );

  // WoW delta — compare last 7d vs prior 7d
  const sevenDaysAgo = Math.floor(Date.now() / 1000) - 7 * 86_400;
  const fourteenDaysAgo = Math.floor(Date.now() / 1000) - 14 * 86_400;
  const last7 = succeeded
    .filter((c) => c.created >= sevenDaysAgo)
    .reduce((s, c) => s + c.amount, 0);
  const prior7 = succeeded
    .filter((c) => c.created >= fourteenDaysAgo && c.created < sevenDaysAgo)
    .reduce((s, c) => s + c.amount, 0);
  // WoW delta — prior period of $0 makes the ratio explode, so we
  // clamp to ±100% which reads sanely in UI.
  const rawDelta = prior7 > 0 ? (last7 - prior7) / prior7 : last7 > 0 ? 1 : 0;
  const mrrWowDelta = Math.max(-1, Math.min(1, rawDelta));

  return {
    mrrCents,
    mrrWowDelta,
    mrrSparkline: buildDailySparkline(succeeded),
    todayPaymentsCount: todayCharges.length,
    todayCollectedCents,
    pipeline: {
      leads: pipeline.leads,
      trial: pipeline.trial,
      customers: pipeline.customers,
      paidToday,
    },
  };
}

/**
 * Public entrypoint. paidToday is sourced from the local missions DB
 * (already-tracked Stripe-driven webhook missions), kept as a separate
 * input because it ticks live as events fire — the cache shouldn't mask
 * that signal.
 */
export async function getVitalsCached(
  paidToday: number,
): Promise<VitalSigns> {
  if (cache && Date.now() - cache.ts < TTL_MS) {
    return { ...cache.data, pipeline: { ...cache.data.pipeline, paidToday } };
  }
  try {
    const fresh = await pullVitalsFresh(paidToday);
    cache = { ts: Date.now(), data: fresh };
    return fresh;
  } catch (err) {
    if (cache) {
      // Stale-while-erroring: keep showing the last good numbers.
      return {
        ...cache.data,
        pipeline: { ...cache.data.pipeline, paidToday },
      };
    }
    throw err;
  }
}
