import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/setup/status — reports which env vars are populated.
 *
 * Used by the dashboard to flash a setup banner. Cheap server-only read.
 */
export async function GET(): Promise<NextResponse> {
  const required = {
    secret: !process.env.ONE_SECRET_KEY,
    relay: !process.env.APP_WEBHOOK_HMAC_SECRET,
    voiceId: !process.env.ELEVENLABS_VOICE_ID,
    connections: [
      "ONE_STRIPE_CONNECTION_KEY",
      "ONE_HUBSPOT_CONNECTION_KEY",
      "ONE_GMAIL_CONNECTION_KEY",
      "ONE_SLACK_CONNECTION_KEY",
      "ONE_ELEVENLABS_CONNECTION_KEY",
    ].filter((k) => !process.env[k]),
  };
  return NextResponse.json({
    ready: !required.secret && required.connections.length === 0,
    missing: required,
  });
}
