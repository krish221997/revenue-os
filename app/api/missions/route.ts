import { NextResponse } from "next/server";
import { listMissionsDb } from "@/lib/db";
import type { Mission } from "@/types/missions";

export const dynamic = "force-dynamic";

/**
 * GET /api/missions
 *
 * Returns the recent mission feed from SQLite. Populated by the webhook
 * handler at `/api/webhook/{platform}` and (once wired) by the voice
 * query route. The dashboard polls this every 2s via `useMissions`.
 */
export async function GET(): Promise<NextResponse> {
  const rows = listMissionsDb(50);
  const missions: Mission[] = rows.map((r) => ({
    id: r.id,
    trigger: r.trigger,
    triggerLabel: r.triggerLabel,
    title: r.title,
    customerName: r.customerName ?? undefined,
    amountUsdCents: r.amountCents ?? undefined,
    finalText: r.finalText ?? undefined,
    audioUrl: r.audioUrl ?? undefined,
    inFlight: r.inFlight,
    createdAt: r.createdAt * 1000, // db stores seconds; UI wants ms
    steps: r.steps.map((s) => ({
      id: s.id,
      tool: s.tool,
      label: s.label,
      result: s.result ?? undefined,
      error: s.error ?? undefined,
      status: s.status,
      integrationId: s.integrationId ?? undefined,
      startedAt: s.startedAt * 1000,
      endedAt: s.endedAt ? s.endedAt * 1000 : undefined,
    })),
  }));
  return NextResponse.json({ missions });
}
