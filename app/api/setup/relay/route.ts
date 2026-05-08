import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { createRelay, activateRelay } from "@/lib/one-api";
import { upsertRelayDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * POST /api/setup/relay
 *
 * Creates + activates a webhook relay against the operator's connection,
 * pointing it at this app's `/api/webhook/{platform}` endpoint. Stores the
 * resulting relay record in SQLite so we can deduplicate on retries and
 * later show the active subscription in the dashboard.
 *
 * Body:
 *   { platform, connectionKey, eventFilters: string[] }
 *
 * Response:
 *   { relayId, url, eventFilters }
 */

interface SubscribeBody {
  platform: string;
  connectionKey: string;
  eventFilters: string[];
}

function getPublicTunnelUrl(req: NextRequest): string {
  // One's relay delivers webhooks from the public internet, so this
  // MUST be a publicly reachable URL — the ngrok tunnel in dev, or
  // the real deployed origin in prod. Distinct from
  // NEXT_PUBLIC_APP_BASE_URL (the browser-facing URL Stripe Checkout
  // redirects users back to), which is localhost in dev.
  const tunnel = process.env.NEXT_PUBLIC_PUBLIC_TUNNEL_URL;
  if (tunnel) return tunnel.replace(/\/$/, "");
  // Last-resort fallback: the request origin. Only useful if the
  // dashboard itself was opened via the public tunnel.
  return new URL(req.url).origin;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json().catch(() => null)) as SubscribeBody | null;
  if (
    !body?.platform ||
    !body?.connectionKey ||
    !Array.isArray(body.eventFilters)
  ) {
    return NextResponse.json(
      { error: "platform, connectionKey, and eventFilters[] are required" },
      { status: 400 },
    );
  }

  const baseUrl = getPublicTunnelUrl(req);
  const deliveryUrl = `${baseUrl}/api/webhook/${body.platform}`;
  const deliverySecret = randomBytes(32).toString("hex");

  try {
    // Step 1: create the relay endpoint. `createWebhook: true` makes
    // composer also create the webhook on the upstream platform side
    // (e.g. POST to Stripe /v1/webhook_endpoints) and store its secret.
    const relay = await createRelay({
      connectionKey: body.connectionKey,
      description: `Revenue OS · ${body.platform} subscription`,
      eventFilters: body.eventFilters,
      createWebhook: true,
    });

    // Step 2: activate it with our delivery URL + HMAC secret. From here
    // on, One verifies each Stripe-side delivery, dedups via
    // `X-Relay-Event-Id`, and POSTs to our handler signed with our secret.
    await activateRelay({
      relayId: relay.id,
      // The Stripe-side webhook secret returned by composer's
      // createWebhook step is consumed internally by One — composer
      // already stored it. We pass undefined here because our delivery
      // url action only needs OUR secret.
      actions: [
        {
          type: "url",
          url: deliveryUrl,
          secret: deliverySecret,
          eventFilters: body.eventFilters,
        },
      ],
    });

    upsertRelayDb({
      id: relay.id,
      platform: body.platform,
      connectionKey: body.connectionKey,
      webhookSecret:
        typeof (relay.webhookPayload as { secret?: unknown })?.secret ===
        "string"
          ? ((relay.webhookPayload as { secret: string }).secret)
          : undefined,
      deliverySecret,
      eventFilters: body.eventFilters,
    });

    return NextResponse.json({
      relayId: relay.id,
      url: deliveryUrl,
      eventFilters: body.eventFilters,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to create relay", detail: message },
      { status: 500 },
    );
  }
}
