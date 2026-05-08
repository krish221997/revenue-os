/**
 * Request/response shapes for voice transcription, synthesis, and
 * orchestration entry points.
 */

export interface TranscribeResult {
  /** What the user said, in plain text. */
  text: string;
  /** Seconds of audio that were transcribed (informational). */
  durationSeconds?: number;
}

export interface VoiceSynthRequest {
  text: string;
  /** Override the default voice — falls back to env-configured clone. */
  voiceId?: string;
}

export interface VoiceQueryRequest {
  text: string;
}

export interface VoiceQueryResponse {
  /** ID of the mission created to handle this query. */
  missionId: string;
}
