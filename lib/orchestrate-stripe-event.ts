import "server-only";

import { randomUUID } from "crypto";
import {
  appendMissionStepDb,
  createMissionDb,
  finishMissionDb,
  getConnectionByPlatform,
  updateMissionStepDb,
} from "@/lib/db";
import { searchActions, type OneAction } from "@/lib/one-api";
import {
  pickAmountCents,
  pickCustomerName,
  pickEmail,
  type StripeEvent,
} from "./orchestrators/extract";
import { composeSummary } from "./orchestrators/messages";
import {
  runGmailDraft,
  runHubSpotContactLookup,
  runHubSpotDealClose,
  runHubSpotLifecycleUpdate,
  runSlackPost,
  type StepRecorders,
} from "./orchestrators/steps";

/**
 * Stripe webhook orchestration with real passthrough calls.
 *
 * Flow when a `payment_intent.succeeded` (or similar) event arrives:
 *
 *   1. Persist a mission row up-front (in-flight)
 *   2. HubSpot search by email → contactId
 *   3. HubSpot patch lifecyclestage = "customer"
 *   4. HubSpot move associated deal → closedwon (or create one)
 *   5. Gmail create draft (onboarding template, not sent)
 *   6. Slack post Block Kit message
 *   7. ElevenLabs TTS step recorded — audio served lazily by /api/voice
 *
 * Each step is OPTIONAL — if the corresponding integration isn't
 * connected, that step is silently skipped so the demo functions
 * regardless of how many platforms the operator has wired.
 *
 * Step bodies live in lib/orchestrators/steps.ts; composers live in
 * lib/orchestrators/messages.ts; field extractors in
 * lib/orchestrators/extract.ts. This file is pure flow control.
 */

// ── Action lookup with module-level cache ─────────────────────────────────

const actionCache = new Map<string, OneAction | null>();

async function findAction(
  platform: string,
  search: string,
): Promise<OneAction | null> {
  const cacheKey = `${platform}::${search}`;
  if (actionCache.has(cacheKey)) return actionCache.get(cacheKey) ?? null;

  const results = await searchActions({ platform, search, limit: 5 });
  // Best heuristic match: title contains every word of the search term.
  const tokens = search.toLowerCase().split(/\s+/);
  const best =
    results.find((r) => {
      const title = r.title.toLowerCase();
      return tokens.every((t) => title.includes(t));
    }) ??
    results[0] ??
    null;
  actionCache.set(cacheKey, best);
  return best;
}

// ── Pacing + step recorders (factored into a single "recorders" bundle) ──

/**
 * Real Stripe webhooks arrive 2-8s after the charge — by the time
 * they're forwarded through the One relay. Inline-driven runs (the
 * dev mock-event escape hatch) skip that round-trip and finish in
 * <1s, which makes the timeline blur past unreadably. We pace each
 * step with a jittered sleep so the in_flight pulse is visible and
 * the demo feels asynchronous.
 */
function pace(ms = 900, jitter = 300): Promise<void> {
  const delay = ms + Math.random() * jitter;
  return new Promise((r) => setTimeout(r, delay));
}

function startStep(
  missionId: string,
  ord: number,
  tool: string,
  label: string,
  integrationId?: string,
): string {
  const id = randomUUID();
  appendMissionStepDb({
    id,
    missionId,
    ord,
    tool,
    label,
    status: "in_flight",
    integrationId,
  });
  return id;
}

function endStep(
  id: string,
  status: "success" | "error",
  result?: string,
  error?: string,
): void {
  updateMissionStepDb(id, { status, result, error });
}

const recorders: StepRecorders = { startStep, endStep, pace, findAction };

// ── Main orchestrator ─────────────────────────────────────────────────────

export async function orchestrateStripeEvent(
  event: StripeEvent,
): Promise<{ missionId: string }> {
  const missionId = randomUUID();
  const eventType = event.type ?? "unknown";
  const obj = event.data?.object;
  const amountCents = pickAmountCents(obj);
  const customerName = pickCustomerName(obj);
  const email = pickEmail(obj);

  createMissionDb({
    id: missionId,
    trigger: "webhook",
    triggerLabel: `stripe · ${eventType}`,
    title: customerName
      ? `${customerName}${amountCents ? ` · $${(amountCents / 100).toFixed(0)}` : ""}`
      : eventType,
    customerName,
    amountCents,
    payload: event,
  });

  // Step 1 — webhook receipt
  const recvId = startStep(
    missionId,
    1,
    "received",
    "Received webhook event",
    "stripe",
  );
  await pace();
  endStep(recvId, "success");

  // Steps 2-4 — HubSpot lookup + lifecycle update + deal close
  const hubspot = getConnectionByPlatform("hubspot");
  let contactId: string | null = null;

  if (hubspot && email) {
    contactId = await runHubSpotContactLookup({
      missionId,
      email,
      connectionKey: hubspot.connectionKey,
      recorders,
    });

    if (contactId) {
      await runHubSpotLifecycleUpdate({
        missionId,
        contactId,
        connectionKey: hubspot.connectionKey,
        recorders,
      });
      await runHubSpotDealClose({
        missionId,
        contactId,
        customerName,
        amountCents,
        connectionKey: hubspot.connectionKey,
        recorders,
      });
    }
  }

  // Step 5 — Gmail draft
  const gmail = getConnectionByPlatform("gmail");
  if (gmail) {
    await runGmailDraft({
      missionId,
      email,
      customerName,
      amountCents,
      connectionKey: gmail.connectionKey,
      recorders,
    });
  }

  // Step 6 — Slack post
  const slack = getConnectionByPlatform("slack");
  if (slack) {
    await runSlackPost({
      missionId,
      eventType,
      customerName,
      amountCents,
      email,
      contactUpdated: !!contactId,
      gmailDrafted: !!gmail,
      connectionKey: slack.connectionKey,
      recorders,
    });
  }

  // Step 7 — ElevenLabs TTS (audio is served lazily by /api/voice)
  const elevenLabs = getConnectionByPlatform("elevenlabs");
  const summary = composeSummary({
    eventType,
    customerName,
    amountCents,
    contactUpdated: !!contactId,
    gmail: !!gmail,
    slack: !!slack,
  });
  if (elevenLabs) {
    const stepId = startStep(
      missionId,
      7,
      "elevenlabs.tts",
      "Synthesizing voice reply",
      "elevenlabs",
    );
    await pace();
    endStep(stepId, "success", "ready to play");
  }

  finishMissionDb({
    missionId,
    finalText: summary,
    audioUrl: `/api/voice?text=${encodeURIComponent(summary)}`,
  });

  return { missionId };
}
