import "server-only";

import { tool } from "ai";
import { z } from "zod";
import {
  appendMissionStepDb,
  listConnectionsDb,
  updateMissionStepDb,
} from "@/lib/db";
import {
  executeAction,
  getActionKnowledge,
  searchActions,
} from "@/lib/one-api";
import { humanizeStep } from "@/lib/humanize-step";

/**
 * Tools the agent has at its disposal.
 *
 * Each tool maps 1:1 onto the four One primitives we already verified:
 *   • list_connections   → which platforms is the operator linked to?
 *   • search_actions     → find action IDs for a platform/keyword
 *   • get_action_schema  → pull the full ioSchema for a specific action
 *   • execute_action     → fire a passthrough call
 *
 * Every tool call writes a `mission_step` row so the dashboard renders
 * the chain of work in real time. Steps move from `in_flight` → `success`
 * (or `error`) as the call completes — the timeline polls every 2s so
 * each step animates in as the agent works.
 *
 * `missionId` is bound at construction time via a closure so the agent
 * doesn't need to know it (and can't lie about it).
 */
export function buildAgentTools({ missionId }: { missionId: string }) {
  let nextOrd = 100; // start above webhook-handler steps which use ord 1..6

  // Internal recon (list_connections / search_actions / get_action_schema)
  // is HIDDEN from the user-visible mission timeline. The end user only
  // cares about the actual API calls that fire — `execute_action` rows.
  // Persisting every search/schema lookup turned the right rail into a wall
  // of "Agent Search Actions · 10 matches" rows. We still run the calls,
  // we just don't write mission_step rows for them.
  return {
    list_connections: tool({
      description:
        "List the platforms the operator has connected. Use this first when you need to know what tools are available.",
      inputSchema: z.object({}),
      execute: async () => {
        const rows = listConnectionsDb();
        const connections = rows.map((r) => ({
          platform: r.platform,
          connectionKey: r.connectionKey,
          displayName: r.displayName ?? r.platform,
        }));
        return { connections };
      },
    }),

    search_actions: tool({
      description:
        "Search the One catalog for a platform's actions. Returns up to 5 ranked results; the top hit is almost always correct. Use a short keyword like 'list charges', 'create draft', 'post message'. Don't search the same platform more than twice — pick a result and execute.",
      inputSchema: z.object({
        platform: z
          .string()
          .describe("Platform slug, lowercase (e.g. 'stripe')."),
        search: z
          .string()
          .describe(
            "Short keyword for the action you want — e.g. 'list charges'.",
          ),
        limit: z.number().int().min(1).max(10).optional(),
      }),
      execute: async ({ platform, search, limit }) => {
        const actions = await searchActions({
          platform,
          search,
          limit: limit ?? 5,
        });
        return {
          actions: actions.map((a) => ({
            actionId: a._id,
            title: a.title,
            method: a.method,
            path: a.path,
          })),
        };
      },
    }),

    get_action_schema: tool({
      description:
        "Pull the full ioSchema for a specific actionId. Use SPARINGLY — only when you need to know the exact body shape and search results don't have enough info.",
      inputSchema: z.object({
        actionId: z.string().describe("The conn_mod_def::... id."),
      }),
      execute: async ({ actionId }) => {
        const knowledge = await getActionKnowledge(actionId);
        if (!knowledge) return { error: "Action not found" };
        return {
          actionId: knowledge._id,
          title: knowledge.title,
          method: knowledge.method,
          path: knowledge.path,
          inputSchema: knowledge.ioSchema?.inputSchema,
          ioExample: knowledge.ioExample,
        };
      },
    }),

    execute_action: tool({
      description:
        "Execute an action against a connected platform via One passthrough. You MUST pass the actionId returned by search_actions, the connectionKey from list_connections, the HTTP method, the passthrough path (resolved with any URL params filled in), and optional body/query/headers.",
      inputSchema: z.object({
        actionId: z.string(),
        connectionKey: z.string(),
        method: z
          .enum(["GET", "POST", "PATCH", "PUT", "DELETE"])
          .describe("HTTP method for the action"),
        passthroughPath: z
          .string()
          .describe(
            "Path appended after /v1/passthrough/ — e.g. 'v1/charges' or 'crm/v3/objects/contacts/123'. URL params must already be resolved.",
          ),
        body: z.record(z.string(), z.unknown()).optional(),
        query: z.record(z.string(), z.string()).optional(),
        headers: z.record(z.string(), z.string()).optional(),
        platform: z
          .string()
          .optional()
          .describe(
            "Platform slug for UI integration-dot tracking (e.g. 'stripe').",
          ),
        humanLabel: z
          .string()
          .optional()
          .describe(
            "Optional human-readable label for the mission timeline (e.g. 'Looking up customer in HubSpot').",
          ),
      }),
      execute: async ({
        actionId,
        connectionKey,
        method,
        passthroughPath,
        body,
        query,
        headers,
        platform,
        humanLabel,
      }) => {
        // Custom step with a friendly label if the agent provides one,
        // otherwise fall back to the platform.action style.
        const id = crypto.randomUUID();
        const ord = nextOrd++;
        const tool = platform
          ? `${platform}.execute`
          : "agent.execute_action";
        appendMissionStepDb({
          id,
          missionId,
          ord,
          tool,
          label:
            humanLabel ??
            humanizeStep({
              tool,
              label: humanLabel,
            }),
          status: "in_flight",
          integrationId: platform,
        });

        try {
          const result = await executeAction({
            actionId,
            connectionKey,
            method,
            passthroughPath,
            body,
            query: query as Record<string, string | number> | undefined,
            headers,
          });
          // We pass the response back to the model as a TRUNCATED JSON
          // STRING (not the raw object). Two reasons:
          //   1. Vercel AI SDK structured-clones tool results; large
          //      Stripe responses with nested arrays would throw
          //      "Cannot clone object of unsupported type."
          //   2. Stops 100kb+ catalog responses from blowing the context
          //      window. The agent only needs key fields (ids, amounts,
          //      names) which fit comfortably in 8k.
          const json = JSON.stringify(result);
          const preview =
            json.length > 8_000 ? json.slice(0, 8_000) + "…" : json;
          updateMissionStepDb(id, {
            status: "success",
            result: summarizeResult(result),
          });
          return { ok: true, preview };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Unknown error";
          updateMissionStepDb(id, { status: "error", error: message });
          return { ok: false, error: message };
        }
      },
    }),
  };
}

/** Build a one-line "result" summary for the mission step — show the
 *  agent's tool call paid off without flooding the timeline. */
function summarizeResult(result: unknown): string {
  if (!result || typeof result !== "object") return "ok";
  const obj = result as Record<string, unknown>;
  const data = (obj.data as unknown) ?? obj;
  if (Array.isArray(data)) return `${data.length} items`;
  if (typeof data === "object" && data !== null) {
    const d = data as Record<string, unknown>;
    if (typeof d.id === "string") return d.id;
    if (typeof d.email === "string") return d.email;
    if (Array.isArray(d.results)) return `${d.results.length} results`;
    if (Array.isArray(d.data)) return `${(d.data as unknown[]).length} items`;
  }
  return "ok";
}
