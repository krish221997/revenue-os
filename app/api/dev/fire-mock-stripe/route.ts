import { NextRequest, NextResponse } from "next/server";
import { orchestrateStripeEvent } from "@/lib/orchestrate-stripe-event";
import { pickRandomDemoContact } from "@/lib/demo-contacts";

export const dynamic = "force-dynamic";

/**
 * POST /api/dev/fire-mock-stripe?type=payment_intent.succeeded
 *
 * Dev-only entry point that bypasses One + HMAC and runs the same
 * orchestration the real `/api/webhook/stripe` runs. Useful for
 * exercising the dashboard mission flow when the public tunnel
 * is down or you want a fast loop.
 *
 * Customer is picked from HubSpot via passthrough on every call so
 * the codebase carries no hardcoded demo data. The orchestrator's
 * downstream HubSpot lookup will find the same contact and close
 * their deal on the kanban.
 *
 * Disabled in production.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Disabled in production" },
      { status: 404 },
    );
  }

  const eventType =
    req.nextUrl.searchParams.get("type") ?? "payment_intent.succeeded";
  const amountCents = sampleAmount();
  const contact = await pickRandomDemoContact();

  if (!contact) {
    return NextResponse.json(
      {
        error:
          "No HubSpot contacts at lead/opportunity stage to use for mock event. Connect HubSpot and seed contacts first.",
      },
      { status: 400 },
    );
  }

  const event = {
    id: `evt_${Date.now().toString(36)}`,
    type: eventType,
    data: {
      object: {
        amount_received: amountCents,
        amount: amountCents,
        billing_details: { name: contact.fullName, email: contact.email },
      },
    },
  };

  const { missionId } = await orchestrateStripeEvent(event);
  return NextResponse.json({
    ok: true,
    missionId,
    customer: { name: contact.fullName, email: contact.email },
    amountCents,
  });
}

/** Plausible SaaS-shaped one-time payment. */
function sampleAmount(): number {
  return Math.floor(Math.random() * 47 + 1) * 100_00 + 9_00;
}
