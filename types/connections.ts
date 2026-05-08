/**
 * Connection metadata the dashboard cares about. The full One connection
 * shape has more fields; we only project what the UI needs.
 */

export type IntegrationId =
  | "stripe"
  | "hubspot"
  | "gmail"
  | "slack"
  | "elevenlabs"
  | "one";

export interface Connection {
  id: string;
  /** One connection key — `live::{platform}::default::xxxx`. */
  key: string;
  platform: IntegrationId;
  active: boolean;
  /** Display name used in tooltips / widget pre-selection. */
  title: string;
}

/** Lightweight liveness status used by the integrations heat row. */
export type IntegrationDotState = "idle" | "active" | "success" | "error";

/**
 * The static set of platforms the dashboard wants the operator to connect.
 * `displayName` MUST match the `title` of the One connector — the auth
 * widget's `selectedConnection` prop pre-selects by display name.
 */
export interface IntegrationCatalogEntry {
  platform: IntegrationId;
  displayName: string;
  /** Short blurb shown beneath the row when not yet connected. */
  blurb: string;
}

export const INTEGRATION_CATALOG: readonly IntegrationCatalogEntry[] = [
  {
    platform: "stripe",
    displayName: "Stripe",
    blurb: "Receive payment events",
  },
  {
    platform: "hubspot",
    displayName: "HubSpot",
    blurb: "Move customers through lifecycle",
  },
  {
    platform: "gmail",
    displayName: "Gmail",
    blurb: "Draft onboarding emails",
  },
  {
    platform: "slack",
    displayName: "Slack",
    blurb: "Notify the team",
  },
  {
    platform: "elevenlabs",
    displayName: "ElevenLabs",
    /* Scribe handles transcription, the TTS endpoints handle synthesis —
     * single vendor for the whole voice loop, no Deepgram needed. */
    blurb: "Voice in & out",
  },
];
