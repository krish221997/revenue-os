import { NextResponse } from "next/server";
import { listRelaysDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const relays = listRelaysDb().map((r) => ({
    id: r.id,
    platform: r.platform,
    eventFilters: r.eventFilters,
    active: r.active,
    createdAt: r.createdAt,
  }));
  return NextResponse.json({ relays });
}
