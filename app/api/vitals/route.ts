import { NextResponse } from "next/server";
import { getTodayPaymentsDb } from "@/lib/db";
import { getVitalsCached } from "@/lib/vitals-pull";

export const dynamic = "force-dynamic";

/**
 * GET /api/vitals
 *
 * Every number rendered on the left rail:
 *   - MRR (rolling 30d revenue)         ← Stripe /v1/charges
 *   - WoW delta                          ← Stripe (7d vs prior 7d)
 *   - Sparkline (daily for 30d)          ← Stripe
 *   - Today's count + collected          ← Stripe
 *   - Pipeline: lead / trial / customer  ← HubSpot lifecyclestage counts
 *   - Pipeline: paidToday                ← local missions table (live)
 *
 * Stripe + HubSpot pulls are cached for 30s; paidToday is always fresh.
 */
export async function GET(): Promise<NextResponse> {
  const today = getTodayPaymentsDb();
  const vitals = await getVitalsCached(today.count);
  return NextResponse.json(vitals);
}
