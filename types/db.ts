/**
 * SQLite-shaped types for Revenue OS.
 *
 * Two flavors per entity:
 *   • *Row             — camelCase shape returned to JavaScript callers
 *   • *DbRow           — snake_case shape that mirrors the SQLite columns
 *
 * The lib/db/ modules convert between the two; nothing outside lib/db/
 * should ever see a `*DbRow` shape.
 */

// ── Connection ────────────────────────────────────────────────────────────

export interface ConnectionRow {
  platform: string;
  connectionKey: string;
  connectionId: string | null;
  displayName: string | null;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ConnectionDbRow {
  platform: string;
  connection_key: string;
  connection_id: string | null;
  display_name: string | null;
  active: number;
  created_at: number;
  updated_at: number;
}

export interface UpsertConnectionInput {
  platform: string;
  connectionKey: string;
  connectionId?: string;
  displayName?: string;
}

// ── Relay ──────────────────────────────────────────────────────────────────

export interface RelayRow {
  id: string;
  platform: string;
  connectionKey: string;
  /** Stripe-side secret returned by composer's createWebhook=true call. */
  webhookSecret: string | null;
  /** Our own HMAC secret used to verify deliveries to /api/webhook/stripe. */
  deliverySecret: string | null;
  eventFilters: string[];
  active: boolean;
  createdAt: number;
}

export interface RelayDbRow {
  id: string;
  platform: string;
  connection_key: string;
  webhook_secret: string | null;
  delivery_secret: string | null;
  event_filters: string | null;
  active: number;
  created_at: number;
}

export interface UpsertRelayInput {
  id: string;
  platform: string;
  connectionKey: string;
  webhookSecret?: string;
  deliverySecret?: string;
  eventFilters: string[];
}

// ── Mission ────────────────────────────────────────────────────────────────

export interface MissionStepRow {
  id: string;
  ord: number;
  tool: string;
  label: string;
  result: string | null;
  error: string | null;
  status: "in_flight" | "success" | "error";
  integrationId: string | null;
  startedAt: number;
  endedAt: number | null;
}

export interface MissionRow {
  id: string;
  trigger: "webhook" | "voice" | "text";
  triggerLabel: string;
  title: string;
  customerName: string | null;
  amountCents: number | null;
  finalText: string | null;
  audioUrl: string | null;
  inFlight: boolean;
  createdAt: number;
  steps: MissionStepRow[];
}

export interface MissionDbRow {
  id: string;
  trigger: string;
  trigger_label: string;
  title: string;
  customer_name: string | null;
  amount_cents: number | null;
  final_text: string | null;
  audio_url: string | null;
  in_flight: number;
  created_at: number;
  payload: string | null;
}

export interface MissionStepDbRow {
  id: string;
  mission_id: string;
  ord: number;
  tool: string;
  label: string;
  result: string | null;
  error: string | null;
  status: string;
  integration_id: string | null;
  started_at: number;
  ended_at: number | null;
}

export interface CreateMissionInput {
  id: string;
  trigger: MissionRow["trigger"];
  triggerLabel: string;
  title: string;
  customerName?: string;
  amountCents?: number;
  payload?: unknown;
}

export interface AppendStepInput {
  id: string;
  missionId: string;
  ord: number;
  tool: string;
  label: string;
  status: MissionStepRow["status"];
  integrationId?: string;
  result?: string;
  error?: string;
  startedAt?: number;
  endedAt?: number;
}
