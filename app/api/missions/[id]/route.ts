import { NextResponse } from "next/server";
import { getMissionDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const r = getMissionDb(id);
  if (!r) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: r.id,
    trigger: r.trigger,
    triggerLabel: r.triggerLabel,
    title: r.title,
    customerName: r.customerName ?? undefined,
    amountUsdCents: r.amountCents ?? undefined,
    finalText: r.finalText ?? undefined,
    audioUrl: r.audioUrl ?? undefined,
    inFlight: r.inFlight,
    createdAt: r.createdAt * 1000,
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
  });
}
