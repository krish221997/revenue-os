import { NextResponse } from "next/server";
import {
  deleteConnectionDb,
  getConnectionByPlatform,
} from "@/lib/db";
import {
  deleteRelay,
  deleteVaultConnection,
  listConnections,
  listRelays,
} from "@/lib/one-api";
import { invalidateVitalsCache } from "@/lib/vitals-pull";

export const dynamic = "force-dynamic";

/**
 * DELETE /api/connections/[platform]
 *
 * Disconnects the platform completely:
 *   1. Delete the connection in the One vault (revokes the stored key)
 *   2. Delete the row from our local SQLite
 *
 * Step 1 is best-effort — if the vault call fails (e.g. the user already
 * revoked access on the upstream platform's side), we still drop the
 * local row so the UI can recover. The caller sees `vaultDeleted: false`
 * in the response in that case.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ platform: string }> },
): Promise<NextResponse> {
  const { platform } = await params;
  const conn = getConnectionByPlatform(platform);
  if (!conn) {
    return NextResponse.json(
      { error: "Not connected" },
      { status: 404 },
    );
  }

  // 1. Cascade-delete any relays bound to this connection in One's
  //    vault. Without this, the relay survives in the One vault with a stale
  //    connectionId — the next reconnect produces a new connection
  //    UUID and the relay can't route to it. Result: webhooks never
  //    deliver after a disconnect+reconnect cycle.
  //
  //    We resolve the connection's UUID dynamically from One's vault
  //    (matching by key) so this works even if the local row never
  //    captured the connectionId at persist time.
  const relayCleanup: { id: string; deleted: boolean; error?: string }[] = [];
  try {
    const [allConnections, allRelays] = await Promise.all([
      listConnections(),
      listRelays(),
    ]);
    const liveConnectionId = allConnections.find(
      (c) => c.key === conn.connectionKey,
    )?.id;
    if (liveConnectionId) {
      const orphans = allRelays.filter(
        (r) => r.connectionId === liveConnectionId,
      );
      for (const r of orphans) {
        try {
          await deleteRelay(r.id);
          relayCleanup.push({ id: r.id, deleted: true });
        } catch (err) {
          relayCleanup.push({
            id: r.id,
            deleted: false,
            error: err instanceof Error ? err.message : "Unknown",
          });
        }
      }
    }
  } catch {
    // Listing failed — non-fatal, proceed with connection delete.
    // Worst case: an orphan relay survives in One's vault. The next
    // reconnect's Subscribe flow will create a fresh one alongside
    // it; user can clean up via the One dashboard if needed.
  }

  // 2. Delete the connection itself from the vault.
  let vaultDeleted = false;
  let vaultError: string | undefined;
  try {
    await deleteVaultConnection(conn.connectionKey);
    vaultDeleted = true;
  } catch (err) {
    vaultError = err instanceof Error ? err.message : "Unknown vault error";
  }

  // 3. Drop the local row + cascade-deleted relay row.
  const localDeleted = deleteConnectionDb(platform);
  // Cached vitals may include data sourced from this platform —
  // bust the cache so leaving Lead/Trial/Customer counts stop
  // referencing a connection that's no longer there.
  invalidateVitalsCache();

  return NextResponse.json({
    ok: true,
    platform,
    vaultDeleted,
    vaultError,
    localDeleted,
    relayCleanup,
  });
}
