/**
 * In-memory seed data used by mock API routes during the v1 build.
 * Once the real backend orchestration lands these routes get rewired to
 * `lib/one-api.ts`; the mock layer disappears with no UI changes.
 */

import type { Mission, MissionStep } from "@/types/missions";
import type { Connection } from "@/types/connections";
import type { VitalSigns } from "@/types/vitals";

const now = Date.now();

function step(
  id: string,
  tool: string,
  label: string,
  status: MissionStep["status"],
  integrationId?: string,
  result?: string,
): MissionStep {
  return {
    id,
    tool,
    label,
    status,
    integrationId,
    result,
    startedAt: now - 60_000,
    endedAt: status === "in_flight" ? undefined : now - 30_000,
  };
}

export const MOCK_MISSIONS: Mission[] = [
  {
    id: "m_3",
    trigger: "webhook",
    triggerLabel: "stripe · payment_intent.succeeded",
    title: "Acme Corp · $2,400",
    customerName: "Acme Corp",
    amountUsdCents: 240_000,
    steps: [
      step("s31", "received", "Received webhook event", "success", "stripe"),
      step("s32", "hubspot.search", "Looking up customer in HubSpot", "success", "hubspot",
        "found contact: hello@acme.com"),
      step("s33", "hubspot.update", "Updating customer to Paid stage", "success", "hubspot"),
      step("s34", "gmail.draft", "Drafting onboarding email", "success", "gmail",
        "draft id: d_2K4JnE"),
      step("s35", "slack.post", "Notifying team in Slack", "success", "slack"),
      step("s36", "elevenlabs.tts", "Synthesizing voice reply", "success", "elevenlabs"),
    ],
    finalText:
      "Acme just upgraded for $2,400. I moved them to paid in HubSpot, drafted an onboarding email, and notified the team. Want me to send the email?",
    audioUrl: "/api/voice?text=mock",
    createdAt: now - 12_000,
    inFlight: false,
  },
  {
    id: "m_2",
    trigger: "voice",
    triggerLabel: "you · voice",
    title: "What's our revenue this week?",
    steps: [
      step("s21", "stripe.list_charges", "Pulling Stripe activity", "success", "stripe",
        "47 charges, $24,300"),
      step("s22", "elevenlabs.tts", "Synthesizing voice reply", "success", "elevenlabs"),
    ],
    finalText:
      "This week: $24,300 across 47 payments. Top customer: Acme Corp at $4,200.",
    createdAt: now - 90_000,
    inFlight: false,
  },
  {
    id: "m_1",
    trigger: "webhook",
    triggerLabel: "stripe · invoice.paid",
    title: "Beta Inc · $980",
    customerName: "Beta Inc",
    amountUsdCents: 98_000,
    steps: [
      step("s11", "received", "Received webhook event", "success", "stripe"),
      step("s12", "hubspot.search", "Looking up customer in HubSpot", "success", "hubspot"),
      step("s13", "hubspot.update", "Updating customer to Paid stage", "success", "hubspot"),
      step("s14", "slack.post", "Notifying team in Slack", "success", "slack"),
    ],
    createdAt: now - 4_000,
    inFlight: false,
  },
];

export const MOCK_CONNECTIONS: Connection[] = [
  { id: "c1", key: "live::stripe::default::xxx", platform: "stripe", active: true, title: "Stripe" },
  { id: "c2", key: "live::hubspot::default::xxx", platform: "hubspot", active: true, title: "HubSpot" },
  { id: "c3", key: "live::gmail::default::xxx", platform: "gmail", active: true, title: "Gmail" },
  { id: "c4", key: "live::slack::default::xxx", platform: "slack", active: true, title: "Slack" },
  { id: "c5", key: "live::elevenlabs::default::xxx", platform: "elevenlabs", active: true, title: "ElevenLabs" },
];

export const MOCK_VITALS: VitalSigns = {
  mrrCents: 4_820_000,
  mrrWowDelta: 0.124,
  mrrSparkline: Array.from({ length: 60 }, (_, i) => 32 + Math.sin(i / 4) * 6 + Math.random() * 8 + i * 0.18),
  todayPaymentsCount: 4,
  todayCollectedCents: 930_000,
  pipeline: { leads: 142, trial: 38, customers: 86, paidToday: 3 },
};
