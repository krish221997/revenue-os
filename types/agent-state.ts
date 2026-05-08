/**
 * Agent state describes what the orchestrator is doing _right now_. Drives
 * the orb palette + the state line subtitle. Intentionally narrow — the
 * dashboard derives this from the mission stream rather than tracking
 * a separate channel.
 */

export type AgentLifecycleState =
  | "idle"        // nothing in flight
  | "listening"   // user is recording voice
  | "thinking"    // orchestrator is working through steps
  | "speaking";   // TTS is playing back

export interface AgentState {
  state: AgentLifecycleState;
  /** Optional subtitle ("thinking · drafting your email"). */
  detail?: string;
  /** ID of the mission whose progress drives the current state, if any. */
  activeMissionId?: string;
}
