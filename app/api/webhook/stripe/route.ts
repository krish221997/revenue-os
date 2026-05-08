import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { getRelayByPlatform } from "@/lib/db";
import { orchestrateStripeEvent } from "@/lib/orchestrate-stripe-event";

export const dynamic = "force-dynamic";

/**
 * POST /api/webhook/stripe
 *
 * One's `url`-action relay forwards Stripe events here. Each delivery
 * carries an HMAC signature in `X-Pica-Signature` (or the platform's
 * native header — One accepts both shapes). We verify with the
 * `delivery_secret` we stored at relay-activation time.
 *
 * After verifying, we hand the event to `orchestrateStripeEvent` which
 * persists a mission row with step-by-step progress that the dashboard
 * polls via `useMissions`.
 *
 * IMPORTANT: respond 200 quickly. One's relay has a short HTTP timeout
 * and will retry on non-2xx. We acknowledge BEFORE running the
 * orchestration so retries don't fan out duplicate missions; the
 * orchestration runs in the background.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  // Read raw body for HMAC verification — order matters, can't `req.json()` first.
  const rawBody = await req.text();

  const relay = getRelayByPlatform("stripe");
  if (!relay) {
    return NextResponse.json(
      { error: "No active Stripe relay configured" },
      { status: 400 },
    );
  }

  // One signs the body with our delivery_secret. The exact header it
  // uses can vary; check a few candidates so we're forward-compatible.
  const signature =
    req.headers.get("x-pica-signature") ??
    req.headers.get("x-relay-signature") ??
    req.headers.get("x-webhook-signature") ??
    "";

  if (process.env.NODE_ENV === "production" && !verifyHmac(rawBody, signature, relay.deliverySecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let envelope: Record<string, unknown>;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // One's relay wraps the Stripe event in its own envelope:
  //   { relayEventId, platform, eventType, payload: <stripe event>, timestamp }
  // We need to feed the orchestrator the *Stripe-shaped* event:
  //   { type, data: { object } }
  // If the body already looks like a raw Stripe event (no envelope),
  // we pass it through unchanged.
  const looksLikeEnvelope =
    typeof envelope.eventType === "string" && "payload" in envelope;
  const event = looksLikeEnvelope
    ? {
        id: envelope.relayEventId as string | undefined,
        type: envelope.eventType as string,
        data: (envelope.payload as { data?: unknown })?.data,
      }
    : envelope;

  // Acknowledge IMMEDIATELY — One will mark the delivery successful and
  // not retry. Orchestration runs in the background; missions appear
  // on the dashboard's next poll.
  void orchestrateStripeEvent(event as Parameters<typeof orchestrateStripeEvent>[0]).catch(
    (err) => {
      console.error("[stripe webhook] orchestration failed", err);
    },
  );

  return NextResponse.json({ ok: true });
}

/** Constant-time HMAC-SHA256 check. Tolerant of `sha256=` prefix. */
function verifyHmac(
  body: string,
  signatureHeader: string,
  secret: string | null,
): boolean {
  if (!secret) return false;
  const sigHex = signatureHeader.startsWith("sha256=")
    ? signatureHeader.slice(7)
    : signatureHeader;
  if (!sigHex) return false;

  const expected = createHmac("sha256", secret).update(body).digest("hex");
  if (expected.length !== sigHex.length) return false;
  try {
    return timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(sigHex, "hex"),
    );
  } catch {
    return false;
  }
}

