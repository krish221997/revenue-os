import { NextRequest, NextResponse } from "next/server";
import { getConnectionByPlatform } from "@/lib/db";
import { orchestrateStripeEvent } from "@/lib/orchestrate-stripe-event";
import { ONE_ACTIONS } from "@/lib/one-actions";

export const dynamic = "force-dynamic";

/**
 * POST /api/dev/fire-real-stripe-charge
 *
 * Creates a REAL test-mode charge against the operator's connected Stripe
 * account (test card: pm_card_visa). The transaction shows up in Stripe's
 * dashboard exactly as if a customer paid. After Stripe returns the
 * PaymentIntent, we synthesize a `payment_intent.succeeded` event from it
 * and feed it to the same orchestrator the relay-driven webhook uses —
 * so the mission card, HubSpot deal close, Gmail draft, and Slack post
 * all run on the real Stripe data.
 *
 * Why we don't just wait for Stripe's real webhook to arrive: the
 * relay needs a public tunnel endpoint, which dev environments don't
 * always have. Driving the orchestrator inline here is functionally
 * equivalent and keeps the demo robust offline.
 */


export async function POST(req: NextRequest): Promise<NextResponse> {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Disabled in production" },
      { status: 404 },
    );
  }

  const stripe = getConnectionByPlatform("stripe");
  if (!stripe) {
    return NextResponse.json(
      { error: "Stripe not connected" },
      { status: 400 },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    customerName?: string;
    email?: string;
    amountCents?: number;
    description?: string;
  } | null;

  const customerName = body?.customerName ?? "Test Customer";
  const email = body?.email ?? "test@example.com";
  const amountCents = body?.amountCents ?? 4800;
  const description =
    body?.description ?? `Test charge — ${customerName} · Pro plan`;

  // Stripe's API is form-urlencoded, not JSON. One's passthrough hands
  // the body through verbatim, so we form-encode here.
  //
  // We stuff customerName and email into metadata so the orchestrator
  // can recover them from the real Stripe webhook payload.
  // PaymentIntent webhooks don't carry billing_details on the object —
  // only the underlying charge does, and the charge isn't always
  // expanded. Metadata is the reliable side-channel.
  const form = new URLSearchParams();
  form.append("amount", String(amountCents));
  form.append("currency", "usd");
  form.append("payment_method", "pm_card_visa");
  form.append("confirm", "true");
  form.append("automatic_payment_methods[enabled]", "true");
  form.append("automatic_payment_methods[allow_redirects]", "never");
  form.append("receipt_email", email);
  form.append("description", description);
  form.append("metadata[customer_name]", customerName);
  form.append("metadata[customer_email]", email);

  const piRes = await fetch(
    `${process.env.NEXT_PUBLIC_ONE_API_URL ?? "https://api.withone.ai"}/v1/passthrough/payment_intents`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "x-one-secret": process.env.ONE_SECRET_KEY ?? "",
        "X-One-Action-Environment": process.env.ONE_ACTION_ENVIRONMENT ?? "live",
        "x-one-connection-key": stripe.connectionKey,
        "x-one-action-id": ONE_ACTIONS.stripe.createPaymentIntent,
      },
      body: form.toString(),
      cache: "no-store",
    },
  );

  const piText = await piRes.text();
  let pi: Record<string, unknown>;
  try {
    pi = JSON.parse(piText);
  } catch {
    return NextResponse.json(
      { error: "Stripe returned non-JSON", raw: piText.slice(0, 500) },
      { status: 502 },
    );
  }

  if (!piRes.ok || (pi as { error?: unknown }).error) {
    return NextResponse.json(
      { error: "Stripe rejected charge", stripe: pi },
      { status: 400 },
    );
  }

  // We do NOT call orchestrateStripeEvent here. The real flow is:
  //
  //   Stripe API (real charge created)
  //     ─► Stripe fires `payment_intent.succeeded` webhook
  //     ─► One's relay receives + signs it
  //     ─► One forwards to the relay's URL action (ngrok tunnel)
  //     ─► /api/webhook/stripe verifies signature + runs orchestrator
  //
  // Total round-trip is 3-8s. That's the demo we want.
  //
  // If you're running without a public tunnel, set
  // FIRE_REAL_INLINE=true to fall back to the in-process orchestrator
  // call so the demo still works offline.
  const inline = process.env.FIRE_REAL_INLINE === "true";
  let missionId: string | undefined;
  if (inline) {
    const event = {
      id: `evt_real_${Date.now().toString(36)}`,
      type: "payment_intent.succeeded",
      data: {
        object: { ...pi, billing_details: { name: customerName, email } },
      },
    };
    const r = await orchestrateStripeEvent(event);
    missionId = r.missionId;
  }

  return NextResponse.json({
    ok: true,
    missionId, // undefined when inline=false — webhook will create one
    waitingForWebhook: !inline,
    stripe: {
      paymentIntentId: pi.id,
      chargeId: pi.latest_charge,
      amount: pi.amount,
      status: pi.status,
      url: `https://dashboard.stripe.com/test/payments/${pi.id}`,
    },
  });
}
