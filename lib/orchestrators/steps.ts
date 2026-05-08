import "server-only";

import { executeAction, type OneAction } from "@/lib/one-api";
import { ONE_ACTIONS } from "@/lib/one-actions";
import {
  buildRawEmail,
  composeOnboardingEmail,
  composeSlackMessage,
} from "./messages";

/**
 * Per-platform step runners for the Stripe webhook orchestrator.
 *
 * Every runner records its own mission_step rows via the supplied
 * `startStep` / `endStep` helpers so the orchestrator stays free of
 * per-platform DB plumbing. Each runner is independent and idempotent
 * — failure surfaces as a status="error" row, never throws upward.
 */

export interface StepRecorders {
  startStep: (
    missionId: string,
    ord: number,
    tool: string,
    label: string,
    integrationId?: string,
  ) => string;
  endStep: (
    id: string,
    status: "success" | "error",
    result?: string,
    error?: string,
  ) => void;
  pace: () => Promise<void>;
  findAction: (platform: string, search: string) => Promise<OneAction | null>;
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : "Unknown error";
}

export async function runHubSpotContactLookup(args: {
  missionId: string;
  email: string;
  connectionKey: string;
  recorders: StepRecorders;
}): Promise<string | null> {
  const { startStep, endStep, pace, findAction } = args.recorders;
  const stepId = startStep(
    args.missionId,
    2,
    "hubspot.search",
    "Looking up customer in HubSpot",
    "hubspot",
  );
  await pace();
  try {
    const action = await findAction("hubspot", "search contacts");
    if (!action) throw new Error("HubSpot search action not found");
    const res = (await executeAction({
      actionId: action._id,
      connectionKey: args.connectionKey,
      method: "POST",
      passthroughPath: "crm/v3/objects/contacts/search",
      body: {
        filterGroups: [
          {
            filters: [
              { propertyName: "email", operator: "EQ", value: args.email },
            ],
          },
        ],
        properties: ["email", "firstname", "lastname", "lifecyclestage"],
        limit: 1,
      },
    })) as { results?: Array<{ id: string }> };

    const found = res.results?.[0];
    if (found?.id) {
      endStep(stepId, "success", `found contact: ${args.email}`);
      return found.id;
    }
    endStep(stepId, "success", "no contact found — skipping update");
    return null;
  } catch (err) {
    endStep(stepId, "error", undefined, errMsg(err));
    return null;
  }
}

export async function runHubSpotLifecycleUpdate(args: {
  missionId: string;
  contactId: string;
  connectionKey: string;
  recorders: StepRecorders;
}): Promise<void> {
  const { startStep, endStep, pace, findAction } = args.recorders;
  const stepId = startStep(
    args.missionId,
    3,
    "hubspot.update",
    "Updating customer to Paid stage",
    "hubspot",
  );
  await pace();
  try {
    const action = await findAction("hubspot", "update a contact");
    if (!action) throw new Error("HubSpot update action not found");
    await executeAction({
      actionId: action._id,
      connectionKey: args.connectionKey,
      method: "PATCH",
      passthroughPath: `crm/v3/objects/contacts/${args.contactId}`,
      body: {
        properties: {
          // `customer` is the canonical paid lifecyclestage in HubSpot.
          // hs_lead_status is intentionally omitted — its enum doesn't
          // include a "paid"/"closed-won" option for contacts.
          lifecyclestage: "customer",
        },
      },
    });
    endStep(stepId, "success", "lifecyclestage → customer");
  } catch (err) {
    endStep(stepId, "error", undefined, errMsg(err));
  }
}

export async function runHubSpotDealClose(args: {
  missionId: string;
  contactId: string;
  customerName?: string;
  amountCents?: number;
  connectionKey: string;
  recorders: StepRecorders;
}): Promise<void> {
  const { startStep, endStep, pace } = args.recorders;
  const stepId = startStep(
    args.missionId,
    4,
    "hubspot.deal",
    "Closing deal in HubSpot",
    "hubspot",
  );
  await pace();
  try {
    const search = (await executeAction({
      actionId: ONE_ACTIONS.hubspot.searchObjects,
      connectionKey: args.connectionKey,
      method: "POST",
      passthroughPath: "crm/objects/2026-03/deals/search",
      body: {
        filterGroups: [
          {
            filters: [
              {
                propertyName: "associations.contact",
                operator: "EQ",
                value: args.contactId,
              },
            ],
          },
        ],
        properties: ["dealname", "dealstage"],
        limit: 1,
      },
    })) as { results?: Array<{ id: string }> };

    const existing = search.results?.[0];
    if (existing?.id) {
      // Update existing deal → closedwon
      await executeAction({
        actionId: ONE_ACTIONS.hubspot.updateObject,
        connectionKey: args.connectionKey,
        method: "PATCH",
        passthroughPath: `crm/objects/2026-03/deals/${existing.id}`,
        body: { properties: { dealstage: "closedwon" } },
      });
      endStep(stepId, "success", "dealstage → closedwon");
    } else {
      // No existing deal — create one at closedwon, linked to contact
      await executeAction({
        actionId: ONE_ACTIONS.hubspot.createObject,
        connectionKey: args.connectionKey,
        method: "POST",
        passthroughPath: "crm/objects/2026-03/deals",
        body: {
          properties: {
            dealname: `${args.customerName ?? "Customer"} · payment`,
            dealstage: "closedwon",
            amount: args.amountCents
              ? String(Math.round(args.amountCents / 100))
              : undefined,
            pipeline: "default",
          },
          associations: [
            {
              to: { id: args.contactId },
              types: [
                {
                  associationCategory: "HUBSPOT_DEFINED",
                  // 3 = deal_to_contact in HubSpot's defined types
                  associationTypeId: 3,
                },
              ],
            },
          ],
        },
      });
      endStep(stepId, "success", "new deal created at closedwon");
    }
  } catch (err) {
    endStep(stepId, "error", undefined, errMsg(err));
  }
}

export async function runGmailDraft(args: {
  missionId: string;
  email?: string;
  customerName?: string;
  amountCents?: number;
  connectionKey: string;
  recorders: StepRecorders;
}): Promise<void> {
  const { startStep, endStep, pace, findAction } = args.recorders;
  const stepId = startStep(
    args.missionId,
    5,
    "gmail.draft",
    "Drafting onboarding email",
    "gmail",
  );
  await pace();
  try {
    const action = await findAction("gmail", "create draft");
    if (!action) throw new Error("Gmail draft action not found");
    const subject = `You're now on the Pro plan`;
    const bodyHtml = composeOnboardingEmail({
      customerName: args.customerName,
      email: args.email,
      amountCents: args.amountCents,
    });
    const rawMime = buildRawEmail({
      to: args.email ?? "",
      subject,
      body: bodyHtml,
      html: true,
    });
    const draft = (await executeAction({
      actionId: action._id,
      connectionKey: args.connectionKey,
      method: "POST",
      passthroughPath: "gmail/v1/users/me/drafts",
      body: { message: { raw: rawMime } },
    })) as { id?: string };
    endStep(
      stepId,
      "success",
      draft.id ? `draft id: ${draft.id}` : "draft saved",
    );
  } catch (err) {
    endStep(stepId, "error", undefined, errMsg(err));
  }
}

export async function runSlackPost(args: {
  missionId: string;
  eventType: string;
  customerName?: string;
  amountCents?: number;
  email?: string;
  contactUpdated: boolean;
  gmailDrafted: boolean;
  connectionKey: string;
  recorders: StepRecorders;
}): Promise<void> {
  const { startStep, endStep, pace, findAction } = args.recorders;
  const stepId = startStep(
    args.missionId,
    6,
    "slack.post",
    "Notifying team in Slack",
    "slack",
  );
  await pace();
  try {
    // "post message" matches `chat.meMessage` (Post a Me Message…) first,
    // which requires channel membership. "send a message to a channel"
    // hits chat.postMessage directly.
    const action = await findAction("slack", "send a message to a channel");
    if (!action) throw new Error("Slack post action not found");
    const channel = process.env.SLACK_DEFAULT_CHANNEL ?? "#general";
    const message = composeSlackMessage({
      eventType: args.eventType,
      customerName: args.customerName,
      amountCents: args.amountCents,
      email: args.email,
      contactUpdated: args.contactUpdated,
      gmailDrafted: args.gmailDrafted,
    });
    const slackRes = (await executeAction({
      actionId: action._id,
      connectionKey: args.connectionKey,
      method: "POST",
      passthroughPath: "api/chat.postMessage",
      body: { channel, ...message },
    })) as { ok?: boolean; error?: string };

    // Slack returns HTTP 200 even on logical failures (channel_not_found,
    // not_in_channel, etc.) — surface those as real errors.
    if (slackRes && slackRes.ok === false) {
      throw new Error(
        `Slack rejected post: ${slackRes.error ?? "unknown reason"}`,
      );
    }
    endStep(stepId, "success", `posted to ${channel}`);
  } catch (err) {
    endStep(stepId, "error", undefined, errMsg(err));
  }
}
