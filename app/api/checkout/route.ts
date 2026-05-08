import { NextRequest, NextResponse } from "next/server";
import { getConnectionByPlatform } from "@/lib/db";
import { ONE_ACTIONS, getStripeDemoPrices } from "@/lib/one-actions";
import { pickRandomDemoContact } from "@/lib/demo-contacts";

export const dynamic = "force-dynamic";

/**
 * POST /api/checkout — open a Stripe Checkout session.
 *
 * Body: { plan?: "pro" | "starter" }   (defaults to "pro")
 *
 * Closes the demo loop tightly:
 *   1. Fetch a HubSpot contact at `lead` or `opportunity` stage
 *      via One passthrough — these are the customers waiting to
 *      convert
 *   2. Random-pick one — different name each run, plus the picked
 *      contact has a deal in the open pipeline so the kanban will
 *      visibly move on closedwon
 *   3. Create a Stripe Checkout Session via passthrough, prefilling
 *      `customer_email` with the picked contact's email + stuffing
 *      `customer_name`/`customer_email` into metadata so the
 *      orchestrator can reconstruct the identity from the webhook
 *      payload (PaymentIntent webhooks don't carry billing_details
 *      reliably — metadata is the side-channel we trust)
 *   4. Return the hosted URL so the dashboard can same-tab redirect
 */

const ONE_API_URL =
  process.env.NEXT_PUBLIC_ONE_API_URL ?? "https://api.withone.ai";

interface CheckoutBody {
  plan?: "pro" | "starter";
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Disabled in production" },
      { status: 404 },
    );
  }
  const secret = process.env.ONE_SECRET_KEY;
  if (!secret) {
    return NextResponse.json(
      { error: "ONE_SECRET_KEY not set" },
      { status: 500 },
    );
  }

  const stripe = getConnectionByPlatform("stripe");
  if (!stripe) {
    return NextResponse.json(
      { error: "Stripe not connected" },
      { status: 400 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as CheckoutBody;
  const plan: "pro" | "starter" = body.plan ?? "pro";
  const priceId = getStripeDemoPrices()[plan];
  if (!priceId) {
    return NextResponse.json(
      {
        error: `${plan === "pro" ? "STRIPE_PRICE_PRO" : "STRIPE_PRICE_STARTER"} env var not set`,
      },
      { status: 500 },
    );
  }

  // 1. Pick a HubSpot lead/opportunity contact via passthrough.
  //    Optional — if HubSpot isn't connected or the search fails,
  //    Stripe will collect the email on the hosted page instead.
  const contact = await pickRandomDemoContact();
  const customerEmail = contact?.email;
  const customerName = contact?.fullName;

  // 2. Build the Stripe Checkout Session form-encoded body. Stripe's
  //    API is form-urlencoded; bracket notation expresses nested
  //    fields and arrays (e.g. line_items[0][price]).
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_BASE_URL?.trim() ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  const form = new URLSearchParams();
  form.append("mode", "subscription");
  form.append("line_items[0][price]", priceId);
  form.append("line_items[0][quantity]", "1");
  if (customerEmail) form.append("customer_email", customerEmail);
  if (customerName) form.append("metadata[customer_name]", customerName);
  if (customerEmail) form.append("metadata[customer_email]", customerEmail);
  form.append("metadata[plan]", plan);
  form.append(
    "success_url",
    `${baseUrl}/?stripe=success&session_id={CHECKOUT_SESSION_ID}`,
  );
  form.append("cancel_url", `${baseUrl}/?stripe=cancelled`);
  // Mirror metadata onto the subscription so it survives onto the
  // customer.subscription.* events the orchestrator listens for.
  // (Stripe rejects payment_intent_data in subscription mode — the
  // PI events surface the customer's email via `receipt_email` instead,
  // which the orchestrator already inspects.)
  if (customerName) {
    form.append("subscription_data[metadata][customer_name]", customerName);
  }
  if (customerEmail) {
    form.append("subscription_data[metadata][customer_email]", customerEmail);
  }

  const res = await fetch(
    `${ONE_API_URL}/v1/passthrough/checkout/sessions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "x-one-secret": secret,
        "X-One-Action-Environment":
          process.env.ONE_ACTION_ENVIRONMENT ?? "live",
        "x-one-connection-key": stripe.connectionKey,
        "x-one-action-id": ONE_ACTIONS.stripe.createCheckoutSession,
      },
      body: form.toString(),
    },
  );

  const session = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!res.ok || session.error) {
    return NextResponse.json(
      {
        error: "Stripe rejected checkout session",
        detail: session.error?.message ?? `HTTP ${res.status}`,
      },
      { status: 400 },
    );
  }

  return NextResponse.json({
    sessionId: session.id,
    url: session.url,
    customer: {
      name: customerName,
      email: customerEmail,
    },
    plan,
  });
}

