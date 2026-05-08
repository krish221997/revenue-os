/**
 * Axios instance + central query-key registry.
 *
 * EVERY axios call in this app routes through `api`. EVERY query key in
 * TanStack Query references `keys` in this file. This is the only place
 * that talks to the network — hooks/ wrap these endpoint functions; UI
 * components never import from here directly.
 *
 * Pattern mirrored from core-ui/endpoints/index.ts.
 */

import axios from "axios";

// ---------------------------------------------------------------------------
// Axios instance
// ---------------------------------------------------------------------------

/**
 * Internal axios instance pointed at our own Next.js API routes. The browser
 * always talks to `/api/*` and our server fans out to the One platform — that
 * keeps `ONE_SECRET_KEY` server-only.
 */
export const api = axios.create({
  baseURL: typeof window === "undefined" ? "" : "",
  headers: { "Content-Type": "application/json" },
  // Keep responses raw so endpoint functions can shape them.
  validateStatus: (status) => status >= 200 && status < 300,
});

// ---------------------------------------------------------------------------
// Query-key registry
// ---------------------------------------------------------------------------

/**
 * Stable identifiers used as the first segment of every TanStack Query key.
 * Hooks build composite keys like `[keys["get.mission"], missionId]` so we
 * can invalidate granularly while keeping a single source of truth here.
 */
export const keys = {
  // Connections — what the operator has linked through @withone/auth
  "list.connections": "connections.list",

  // Setup — initial wiring of the Stripe webhook relay
  "get.setup.status": "setup.status.get",

  // Missions — webhook-driven and voice-driven runs
  "list.missions": "missions.list",
  "get.mission": "mission.get",
  "stream.missions": "missions.stream",

  // Voice / agent state
  "transcribe.audio": "voice.transcribe",
  "synthesize.voice": "voice.synthesize",
  "submit.query": "voice.query",

  // Aggregate vital signs (MRR, today, pipeline)
  "get.vitals": "vitals.get",
} as const;

export type QueryKey = (typeof keys)[keyof typeof keys];
