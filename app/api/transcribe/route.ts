import { NextResponse } from "next/server";
import { getConnectionByPlatform } from "@/lib/db";
import { ONE_ACTIONS } from "@/lib/one-actions";

export const dynamic = "force-dynamic";

/**
 * POST /api/transcribe — accept an audio blob, return text.
 *
 * Backed by ElevenLabs Scribe via One passthrough. Forwards the
 * incoming multipart body straight through.
 *
 * Action ID is read from the central registry (lib/one-actions.ts).
 */

const ONE_API_URL =
  process.env.NEXT_PUBLIC_ONE_API_URL ?? "https://api.withone.ai";

export async function POST(req: Request): Promise<NextResponse> {
  const secret = process.env.ONE_SECRET_KEY;
  if (!secret) {
    return NextResponse.json(
      { error: "ONE_SECRET_KEY not set" },
      { status: 500 },
    );
  }

  const elevenLabs = getConnectionByPlatform("elevenlabs");
  if (!elevenLabs) {
    return NextResponse.json(
      { error: "Connect ElevenLabs first to enable voice input" },
      { status: 400 },
    );
  }

  const incoming = await req.formData().catch(() => null);
  const audio = incoming?.get("audio");
  if (!(audio instanceof Blob)) {
    return NextResponse.json(
      { error: "audio blob is required" },
      { status: 400 },
    );
  }

  // Forward the audio + the model_id Scribe expects.
  const out = new FormData();
  out.append("file", audio, "input.webm");
  out.append("model_id", "scribe_v1");

  const passthroughUrl = `${ONE_API_URL}/v1/passthrough/v1/speech-to-text`;
  const res = await fetch(passthroughUrl, {
    method: "POST",
    headers: {
      "x-one-secret": secret,
      "x-one-connection-key": elevenLabs.connectionKey,
      "x-one-action-id": ONE_ACTIONS.elevenlabs.transcribe,
      "X-One-Action-Environment":
        process.env.ONE_ACTION_ENVIRONMENT ?? "live",
    },
    body: out,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return NextResponse.json(
      { error: "Transcription failed", detail: text },
      { status: res.status },
    );
  }

  // ElevenLabs Scribe returns either { text } or { transcript } depending
  // on the variant; normalize.
  const body = await res.json().catch(() => ({}));
  const text =
    typeof body?.text === "string"
      ? body.text
      : typeof body?.transcript === "string"
        ? body.transcript
        : "";
  return NextResponse.json({ text });
}
