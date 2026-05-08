import { api } from ".";
import type {
  TranscribeResult,
  VoiceQueryRequest,
  VoiceQueryResponse,
  VoiceSynthRequest,
} from "@/types/voice";

/**
 * POST /api/transcribe — upload audio blob, get text back.
 *
 * The backend pipes this to ElevenLabs Scribe via passthrough.
 */
export const transcribeAudioApi = async (
  blob: Blob,
): Promise<TranscribeResult> => {
  const form = new FormData();
  form.append("audio", blob, "input.webm");
  const { data } = await api.post<TranscribeResult>("/api/transcribe", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

/**
 * POST /api/voice — synthesize text into a streaming MP3 URL.
 *
 * Returns a URL the dashboard can hand to an `<audio>` element. The route
 * handler streams ElevenLabs bytes back; the URL is to that streaming
 * endpoint rather than a stored file.
 */
export const synthesizeVoiceApi = async (
  req: VoiceSynthRequest,
): Promise<{ audioUrl: string }> => {
  // We return the URL the audio element should hit rather than the bytes,
  // so the browser does the streaming download directly without buffering
  // through axios.
  const params = new URLSearchParams({ text: req.text });
  if (req.voiceId) params.set("voiceId", req.voiceId);
  const audioUrl = `/api/voice?${params.toString()}`;
  return { audioUrl };
};

/**
 * POST /api/query — submit a voice/text query. Spawns a mission.
 */
export const submitQueryApi = async (
  req: VoiceQueryRequest,
): Promise<VoiceQueryResponse> => {
  const { data } = await api.post<VoiceQueryResponse>("/api/query", req);
  return data;
};
