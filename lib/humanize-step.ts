/**
 * Map raw tool identifiers (`hubspot.search`, `gmail.draft`, …) to the
 * humanized labels the mission timeline displays.
 *
 * If the orchestrator already pre-humanized a label upstream, prefer that.
 * This module is the single source of truth so adding a new platform only
 * requires one edit.
 */

const TOOL_TO_LABEL: Record<string, string> = {
  "stripe.list_charges": "Pulling Stripe activity",
  "stripe.retrieve_customer": "Looking up Stripe customer",
  "hubspot.search": "Looking up customer in HubSpot",
  "hubspot.update": "Updating customer to Paid stage",
  "hubspot.create": "Creating contact in HubSpot",
  "gmail.draft": "Drafting onboarding email",
  "gmail.send": "Sending email",
  "slack.post": "Notifying team in Slack",
  "elevenlabs.tts": "Synthesizing voice reply",
  "elevenlabs.stt": "Transcribing voice input",
  "received": "Received webhook event",
  "complete": "Mission complete",
};

export function humanizeStep(args: {
  tool: string;
  /** Pre-humanized label coming from the server. */
  label?: string;
}): string {
  if (args.label && args.label.trim()) return args.label;
  return TOOL_TO_LABEL[args.tool] ?? toTitleCase(args.tool.replace(/[._]/g, " "));
}

function toTitleCase(s: string): string {
  return s.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1));
}
