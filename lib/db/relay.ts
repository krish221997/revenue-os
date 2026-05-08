import "server-only";

import { getDb } from "./client";
import type { RelayRow, RelayDbRow, UpsertRelayInput } from "@/types/db";

function rowToRelay(r: RelayDbRow): RelayRow {
  return {
    id: r.id,
    platform: r.platform,
    connectionKey: r.connection_key,
    webhookSecret: r.webhook_secret,
    deliverySecret: r.delivery_secret,
    eventFilters: r.event_filters ? JSON.parse(r.event_filters) : [],
    active: r.active === 1,
    createdAt: r.created_at,
  };
}

export function listRelaysDb(): RelayRow[] {
  const rows = getDb()
    .prepare<[], RelayDbRow>(
      `SELECT * FROM relay WHERE active = 1 ORDER BY created_at DESC`,
    )
    .all();
  return rows.map(rowToRelay);
}

export function getRelayByPlatform(platform: string): RelayRow | null {
  const row = getDb()
    .prepare<[string], RelayDbRow>(
      `SELECT * FROM relay WHERE platform = ? AND active = 1 LIMIT 1`,
    )
    .get(platform);
  return row ? rowToRelay(row) : null;
}

export function upsertRelayDb(input: UpsertRelayInput): RelayRow {
  getDb()
    .prepare(
      `INSERT INTO relay (id, platform, connection_key, webhook_secret, delivery_secret, event_filters, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT(id) DO UPDATE SET
         webhook_secret  = COALESCE(excluded.webhook_secret, webhook_secret),
         delivery_secret = COALESCE(excluded.delivery_secret, delivery_secret),
         event_filters   = excluded.event_filters,
         active          = 1`,
    )
    .run(
      input.id,
      input.platform,
      input.connectionKey,
      input.webhookSecret ?? null,
      input.deliverySecret ?? null,
      JSON.stringify(input.eventFilters),
    );
  const row = getDb()
    .prepare<[string], RelayDbRow>(`SELECT * FROM relay WHERE id = ?`)
    .get(input.id);
  return rowToRelay(row!);
}

export function deactivateRelayDb(id: string): void {
  getDb().prepare(`UPDATE relay SET active = 0 WHERE id = ?`).run(id);
}
