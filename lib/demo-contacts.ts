import "server-only";

import { executeAction } from "@/lib/one-api";
import { getConnectionByPlatform } from "@/lib/db";
import { ONE_ACTIONS } from "@/lib/one-actions";

/**
 * Demo customer used by both the "Subscribe to Pro" Checkout flow and
 * the in-memory mock event button. Always sourced from HubSpot at
 * request time (no hardcoded names/emails) so:
 *
 *   • The codebase ships with zero PII baked in
 *   • Each demo run picks a different customer — re-records look fresh
 *   • The picked contact is guaranteed to exist in HubSpot, which means
 *     the orchestrator's lookup step succeeds, the deal closes on the
 *     kanban, and the loop is honest end-to-end
 */

export interface DemoContact {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
}

interface HubSpotContactRow {
  id: string;
  properties?: {
    email?: string;
    firstname?: string;
    lastname?: string;
    lifecyclestage?: string;
  };
}

/**
 * Pick a random HubSpot contact at lead/opportunity stage. Returns
 * `null` if HubSpot isn't connected, the search fails, or no
 * candidates exist — the caller decides whether to fall back.
 */
export async function pickRandomDemoContact(): Promise<DemoContact | null> {
  const hubspot = getConnectionByPlatform("hubspot");
  if (!hubspot) return null;

  let res: { results?: HubSpotContactRow[] };
  try {
    res = (await executeAction({
      actionId: ONE_ACTIONS.hubspot.searchContacts,
      connectionKey: hubspot.connectionKey,
      method: "POST",
      passthroughPath: "crm/v3/objects/contacts/search",
      body: {
        filterGroups: [
          {
            filters: [
              {
                propertyName: "lifecyclestage",
                operator: "IN",
                values: ["lead", "opportunity"],
              },
            ],
          },
        ],
        properties: ["email", "firstname", "lastname", "lifecyclestage"],
        limit: 50,
      },
    })) as { results?: HubSpotContactRow[] };
  } catch {
    return null;
  }

  const candidates = (res.results ?? []).filter((c) => !!c.properties?.email);
  if (candidates.length === 0) return null;

  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const p = pick.properties!;
  const fullName =
    [p.firstname, p.lastname].filter(Boolean).join(" ").trim() || p.email!;

  return {
    id: pick.id,
    email: p.email!,
    firstName: p.firstname,
    lastName: p.lastname,
    fullName,
  };
}
