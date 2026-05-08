import { NextRequest, NextResponse } from "next/server";
import { upsertConnectionDb } from "@/lib/db";
import { invalidateVitalsCache } from "@/lib/vitals-pull";

export const dynamic = "force-dynamic";

/**
 * POST /api/connections/persist
 *
 * Called from the auth widget's `onSuccess` callback once a user has
 * completed an OAuth handshake on the One side. Body shape mirrors the
 * connection object the widget hands back, projected to the fields we
 * actually store.
 */
interface PersistBody {
  platform: string;
  connectionKey: string;
  connectionId?: string;
  displayName?: string;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json().catch(() => null)) as PersistBody | null;
  if (!body?.platform || !body?.connectionKey) {
    return NextResponse.json(
      { error: "platform and connectionKey are required" },
      { status: 400 },
    );
  }

  const row = upsertConnectionDb({
    platform: body.platform,
    connectionKey: body.connectionKey,
    connectionId: body.connectionId,
    displayName: body.displayName,
  });
  // Server-side vitals cache is 30s; bust it now so the
  // just-connected platform shows its numbers without delay.
  invalidateVitalsCache();
  return NextResponse.json({ connection: row });
}
