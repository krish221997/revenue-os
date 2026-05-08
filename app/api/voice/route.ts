import { NextRequest } from "next/server";
import { getConnectionByPlatform } from "@/lib/db";
import { ONE_ACTIONS } from "@/lib/one-actions";

export const dynamic = "force-dynamic";

/**
 * GET /api/voice?text=...&voiceId=...
 *
 * Streams text-to-speech audio from ElevenLabs via One passthrough.
 * Used by the dashboard's `<audio>` element to play the agent's reply.
 *
 * The audio MP3 is streamed as bytes — first byte arrives in ~300ms so
 * playback starts before the full reply is rendered.
 */

const ONE_API_URL =
  process.env.NEXT_PUBLIC_ONE_API_URL ?? "https://api.withone.ai";
const FALLBACK_VOICE_ID = "21m00Tcm4TlvDq8ikWAM"; // Rachel — bundled by ElevenLabs

export async function GET(req: NextRequest): Promise<Response> {
  const text = req.nextUrl.searchParams.get("text")?.trim();
  if (!text) {
    return new Response("Missing text", { status: 400 });
  }
  const voiceId =
    req.nextUrl.searchParams.get("voiceId") ??
    process.env.ELEVENLABS_VOICE_ID ??
    FALLBACK_VOICE_ID;

  return synthesize(text, voiceId);
}

/** Allow POST too — useful when text is too long for a query string. */
export async function POST(req: NextRequest): Promise<Response> {
  const body = (await req.json().catch(() => null)) as {
    text?: string;
    voiceId?: string;
  } | null;
  const text = body?.text?.trim();
  if (!text) return new Response("Missing text", { status: 400 });
  const voiceId =
    body?.voiceId ?? process.env.ELEVENLABS_VOICE_ID ?? FALLBACK_VOICE_ID;
  return synthesize(text, voiceId);
}

async function synthesize(text: string, voiceId: string): Promise<Response> {
  const secret = process.env.ONE_SECRET_KEY;
  if (!secret) {
    return new Response("ONE_SECRET_KEY not set", { status: 500 });
  }

  const elevenLabs = getConnectionByPlatform("elevenlabs");
  if (!elevenLabs) {
    return new Response("Connect ElevenLabs first", { status: 400 });
  }

  const passthroughUrl = `${ONE_API_URL}/v1/passthrough/text-to-speech/${encodeURIComponent(voiceId)}/stream`;
  const upstream = await fetch(passthroughUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
      "x-one-secret": secret,
      "x-one-connection-key": elevenLabs.connectionKey,
      "x-one-action-id": ONE_ACTIONS.elevenlabs.ttsStream,
      "X-One-Action-Environment":
        process.env.ONE_ACTION_ENVIRONMENT ?? "live",
    },
    body: JSON.stringify({
      text,
      // `eleven_turbo_v2_5` is the lowest-latency model that still
      // sounds production-grade; ~300ms first-byte for short clips.
      model_id: "eleven_turbo_v2_5",
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0,
      },
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    return new Response(
      JSON.stringify({ error: "TTS upstream failed", detail: errText }),
      {
        status: upstream.status || 502,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  // Pipe upstream body straight through — same encoding, no buffering.
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "audio/mpeg",
      "Cache-Control": "no-store",
    },
  });
}
