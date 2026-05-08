import { NextResponse } from "next/server";
import { listConnectionsDb } from "@/lib/db";
import type { Connection, IntegrationId } from "@/types/connections";

export const dynamic = "force-dynamic";

/**
 * GET /api/connections
 *
 * Returns the operator's currently linked connections. Backed by SQLite
 * (`data/revenue-os.db`) which is populated by the auth widget's
 * `onSuccess` callback hitting `/api/connections/persist`.
 */
export async function GET(): Promise<NextResponse> {
  const rows = listConnectionsDb();
  const connections: Connection[] = rows.map((r) => ({
    id: r.connectionId ?? r.platform,
    key: r.connectionKey,
    platform: r.platform as IntegrationId,
    active: r.active,
    title: r.displayName ?? r.platform,
  }));
  return NextResponse.json({ connections });
}
