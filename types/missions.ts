/**
 * Backend-shaped types describing missions — the unit of activity the
 * dashboard renders.
 *
 * A mission is one end-to-end task: either a Stripe webhook event the
 * backend orchestrated, or a user voice/text query routed through the
 * orchestration layer. The dashboard treats both uniformly.
 */

/** What kicked off the mission. */
export type MissionTrigger = "webhook" | "voice" | "text";

/** Lifecycle state of a single step inside a mission. */
export type StepStatus = "in_flight" | "success" | "error";

/** A single step within a mission — typically one passthrough call. */
export interface MissionStep {
  id: string;
  /** Already humanized for UI ("Looking up customer in HubSpot"). */
  label: string;
  /** Short result summary ("found contact: acme@example.com"). Optional. */
  result?: string;
  /** Identifier of the tool this step represents — e.g. `hubspot.search`. */
  tool: string;
  status: StepStatus;
  /** Optional integration the step touches — used to flash heat dots. */
  integrationId?: string;
  startedAt: number;
  endedAt?: number;
  /** Server-side error message for `status === "error"` steps. */
  error?: string;
}

/** Word-level timestamp from ElevenLabs `with-timestamps` TTS variant. */
export interface TranscriptWord {
  word: string;
  startMs: number;
  endMs: number;
}

export interface Mission {
  id: string;
  trigger: MissionTrigger;
  /** Human-friendly trigger label ("stripe · payment_intent.succeeded"). */
  triggerLabel: string;
  /** One-line title for the card (customer name + amount, or query text). */
  title: string;
  /** Cents — only set for webhook missions tied to a payment event. */
  amountUsdCents?: number;
  /** Customer name when extractable. */
  customerName?: string;
  steps: MissionStep[];
  /** Final natural-language reply from the orchestrator. */
  finalText?: string;
  /** URL to the streamed MP3 reply. */
  audioUrl?: string;
  /** Word-level timestamps for TranscriptViewer playback. */
  transcriptWords?: TranscriptWord[];
  createdAt: number;
  /** True until the orchestrator flips it. */
  inFlight: boolean;
}
