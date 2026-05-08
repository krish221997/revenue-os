/**
 * Server-side helper for calling the One platform API.
 *
 * This file is NEVER imported from a client component. It uses
 * `ONE_SECRET_KEY` directly and is the only place that signs outbound
 * passthrough/relay calls. Next.js route handlers are the consumers.
 *
 * The four primitives we expose match the public One surface:
 *   1. listConnections        — what platforms is this operator linked to?
 *   2. searchActions          — find action IDs for a platform/keyword
 *   3. getActionKnowledge     — pull full ioSchema for a specific action
 *   4. executeAction          — fire a passthrough call
 *
 * Plus relay setup helpers:
 *   - createRelay
 *   - activateRelay
 *   - listRelays
 */

import "server-only";

const BASE_URL =
  process.env.NEXT_PUBLIC_ONE_API_URL ?? "https://api.withone.ai";
const SECRET = process.env.ONE_SECRET_KEY;
const ENV = process.env.ONE_ACTION_ENVIRONMENT ?? "live";

if (!SECRET && process.env.NODE_ENV !== "test") {
  // Soft-fail on import so dev can boot without env yet, but fail loud at call-time.
  console.warn("[one-api] ONE_SECRET_KEY missing — calls will throw.");
}

function authHeaders(extra?: Record<string, string>): HeadersInit {
  if (!SECRET) throw new Error("ONE_SECRET_KEY is not set");
  return {
    "Content-Type": "application/json",
    "x-one-secret": SECRET,
    "X-One-Action-Environment": ENV,
    ...extra,
  };
}

async function oneFetch<T>(
  path: string,
  init?: RequestInit & { headers?: Record<string, string> },
): Promise<T> {
  const url = path.startsWith("http") ? path : `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: authHeaders(init?.headers),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`One API ${res.status} on ${path}: ${text}`);
  }
  const contentType = res.headers.get("content-type") ?? "";
  // One's passthrough often labels JSON responses as
  // `application/octet-stream` (e.g. HubSpot, Slack). We can't trust
  // the content-type. Sniff the body — if it looks like JSON, parse
  // it. Only callers that explicitly need a binary stream (TTS) ask
  // for the raw Response, and they read .body directly anyway.
  const isBinary =
    contentType.startsWith("audio/") ||
    contentType.startsWith("video/") ||
    contentType.startsWith("image/");
  if (isBinary) return res as unknown as T;
  const text = await res.text();
  const trimmed = text.trimStart();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return JSON.parse(text) as T;
  }
  return text as unknown as T;
}

// ── Primitive 1: list connections ───────────────────────────────────────────

export interface OneConnection {
  id: string;
  key: string;
  platform: string;
  active: boolean;
  environment: "live" | "test";
}

export async function listConnections(): Promise<OneConnection[]> {
  const res = await oneFetch<{ rows: OneConnection[] }>("/v1/connections");
  return res.rows ?? [];
}

/**
 * Delete a connection from the One vault.
 *
 * IMPORTANT: the vault delete endpoint takes the connection's **UUID**,
 * not the connection key. We resolve the UUID here by listing the live
 * vault contents and matching by key — that way callers can pass the
 * key (which we always have locally) and we handle the lookup.
 *
 * Docs: https://www.withone.ai/docs/api-reference/vault/delete_vault_connection
 *
 * Throws on non-2xx; callers decide whether to surface or shrug
 * (e.g. user already revoked OAuth on the upstream platform).
 */
export async function deleteVaultConnection(
  connectionKey: string,
): Promise<void> {
  const all = await listConnections();
  const match = all.find((c) => c.key === connectionKey);
  if (!match) {
    throw new Error(
      `Connection with key '${connectionKey}' not found in One vault — already removed?`,
    );
  }
  await oneFetch<void>(
    `/v1/vault/connections/${encodeURIComponent(match.id)}`,
    { method: "DELETE" },
  );
}

// ── Primitive 2: search actions in the knowledge base ──────────────────────

export interface OneAction {
  _id: string;
  title: string;
  method: string;
  path: string;
  baseUrl?: string;
  tags?: string[];
}

interface RawSearchAction {
  // The ranked search endpoint returns `systemId`, not `_id`. The
  // /v1/knowledge endpoint returns `_id`. We normalize to `_id`
  // downstream so callers + the agent see a single shape.
  _id?: string;
  systemId?: string;
  title: string;
  method: string;
  path: string;
  baseUrl?: string;
  tags?: string[];
}

export async function searchActions(args: {
  platform: string;
  search?: string;
  limit?: number;
}): Promise<OneAction[]> {
  // Use the ranked knowledge-agent search endpoint — same one the One MCP
  // and CLI use. /v1/knowledge?search=… is *not* a search; it just returns
  // the alphabetic catalog. /v1/available-actions/search/<platform> is the
  // BM25-style ranked endpoint that puts "list charges" → GET /charges.
  const params = new URLSearchParams({
    query: args.search ?? "",
    knowledgeAgent: "true",
    limit: String(args.limit ?? 5),
  });
  const res = await oneFetch<RawSearchAction[] | { rows: RawSearchAction[] }>(
    `/v1/available-actions/search/${encodeURIComponent(args.platform)}?${params.toString()}`,
  );
  const rows = Array.isArray(res) ? res : (res.rows ?? []);
  return rows
    .map<OneAction | null>((r) => {
      const id = r._id ?? r.systemId;
      if (!id) return null;
      return {
        _id: id,
        title: r.title,
        method: r.method,
        path: r.path,
        baseUrl: r.baseUrl,
        tags: r.tags,
      };
    })
    .filter((a): a is OneAction => a !== null);
}

// ── Primitive 3: get full knowledge for one action ─────────────────────────

export interface OneActionKnowledge extends OneAction {
  ioSchema: {
    inputSchema?: Record<string, unknown>;
    outputSchema?: Record<string, unknown>;
  };
  ioExample?: { input?: Record<string, unknown> };
}

export async function getActionKnowledge(
  actionId: string,
): Promise<OneActionKnowledge | null> {
  const res = await oneFetch<{ rows: OneActionKnowledge[] }>(
    `/v1/knowledge?_id=${encodeURIComponent(actionId)}`,
  );
  return res.rows?.[0] ?? null;
}

// ── Primitive 4: execute action via passthrough ─────────────────────────────

export interface ExecuteActionArgs {
  actionId: string;
  connectionKey: string;
  /** HTTP method override — defaults to POST */
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** path appended after /v1/passthrough/ — usually maps to the action's path */
  passthroughPath: string;
  body?: unknown;
  query?: Record<string, string | number>;
  headers?: Record<string, string>;
}

export async function executeAction<T = unknown>(
  args: ExecuteActionArgs,
): Promise<T> {
  const params = args.query
    ? "?" +
      new URLSearchParams(
        Object.fromEntries(
          Object.entries(args.query).map(([k, v]) => [k, String(v)]),
        ),
      ).toString()
    : "";
  const path = `/v1/passthrough/${args.passthroughPath.replace(/^\//, "")}${params}`;
  return oneFetch<T>(path, {
    method: args.method ?? "POST",
    headers: {
      "x-one-connection-key": args.connectionKey,
      "x-one-action-id": args.actionId,
      ...(args.headers ?? {}),
    },
    body: args.body ? JSON.stringify(args.body) : undefined,
  });
}

// ── Relay lifecycle ─────────────────────────────────────────────────────────

export interface RelayUrlAction {
  type: "url";
  url: string;
  secret?: string;
  eventFilters?: string[];
}

export interface RelayPassthroughAction {
  type: "passthrough";
  connectionKey: string;
  actionId: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
  eventFilters?: string[];
}

export type RelayAction = RelayUrlAction | RelayPassthroughAction;

export interface RelayEndpoint {
  id: string;
  url: string | null;
  connectionId: string;
  actions: RelayAction[];
  active: boolean;
  webhookPayload?: Record<string, unknown>;
}

export async function createRelay(args: {
  connectionKey: string;
  description: string;
  metadata?: Record<string, unknown>;
  /**
   * When true, One's composer also creates the corresponding webhook on the
   * upstream platform (e.g. POSTs to Stripe `/v1/webhook_endpoints`). The
   * generated webhook secret is returned in `webhookPayload`.
   */
  createWebhook?: boolean;
  eventFilters?: string[];
}): Promise<RelayEndpoint> {
  return oneFetch<RelayEndpoint>("/v1/webhooks/relay", {
    method: "POST",
    body: JSON.stringify({
      connectionKey: args.connectionKey,
      description: args.description,
      metadata: args.metadata,
      eventFilters: args.eventFilters,
      ...(args.createWebhook ? { createWebhook: true } : {}),
    }),
  });
}

export async function activateRelay(args: {
  relayId: string;
  webhookSecret?: string;
  actions: RelayAction[];
}): Promise<RelayEndpoint> {
  return oneFetch<RelayEndpoint>(
    `/v1/webhooks/relay/${args.relayId}/activate`,
    {
      method: "POST",
      body: JSON.stringify({
        ...(args.webhookSecret ? { webhookSecret: args.webhookSecret } : {}),
        actions: args.actions,
      }),
    },
  );
}

export async function listRelays(): Promise<RelayEndpoint[]> {
  const res = await oneFetch<{ rows: RelayEndpoint[] }>("/v1/webhooks/relay");
  return res.rows ?? [];
}

/**
 * Delete a relay from the One vault. Use to cascade-clean orphaned
 * relays when their underlying connection is disconnected.
 */
export async function deleteRelay(relayId: string): Promise<void> {
  await oneFetch<void>(`/v1/webhooks/relay/${encodeURIComponent(relayId)}`, {
    method: "DELETE",
  });
}
