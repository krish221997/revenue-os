import "server-only";

import { getDb } from "./client";
import type {
  ConnectionRow,
  ConnectionDbRow,
  UpsertConnectionInput,
} from "@/types/db";

function rowToConnection(r: ConnectionDbRow): ConnectionRow {
  return {
    platform: r.platform,
    connectionKey: r.connection_key,
    connectionId: r.connection_id,
    displayName: r.display_name,
    active: r.active === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function listConnectionsDb(): ConnectionRow[] {
  const rows = getDb()
    .prepare<[], ConnectionDbRow>(
      `SELECT * FROM connection WHERE active = 1 ORDER BY platform`,
    )
    .all();
  return rows.map(rowToConnection);
}

export function getConnectionByPlatform(
  platform: string,
): ConnectionRow | null {
  const row = getDb()
    .prepare<[string], ConnectionDbRow>(
      `SELECT * FROM connection WHERE platform = ?`,
    )
    .get(platform);
  return row ? rowToConnection(row) : null;
}

/**
 * Hard-delete a connection. Cascades to its relay row (FK ON DELETE
 * CASCADE), but we run the relay delete explicitly first so debugging
 * stays easy if cascade ever breaks.
 */
export function deleteConnectionDb(platform: string): boolean {
  const db = getDb();
  db.prepare(`DELETE FROM relay WHERE platform = ?`).run(platform);
  const result = db
    .prepare(`DELETE FROM connection WHERE platform = ?`)
    .run(platform);
  return result.changes > 0;
}

/** Insert or update a connection, keyed by platform. */
export function upsertConnectionDb(
  input: UpsertConnectionInput,
): ConnectionRow {
  const now = Math.floor(Date.now() / 1000);
  getDb()
    .prepare(
      `INSERT INTO connection (platform, connection_key, connection_id, display_name, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT(platform) DO UPDATE SET
         connection_key = excluded.connection_key,
         connection_id  = excluded.connection_id,
         display_name   = excluded.display_name,
         active         = 1,
         updated_at     = excluded.updated_at`,
    )
    .run(
      input.platform,
      input.connectionKey,
      input.connectionId ?? null,
      input.displayName ?? null,
      now,
      now,
    );
  return getConnectionByPlatform(input.platform)!;
}

/** Soft-disconnect — keep the row but mark inactive. */
export function disconnectPlatformDb(platform: string): void {
  getDb()
    .prepare(`UPDATE connection SET active = 0 WHERE platform = ?`)
    .run(platform);
}
