import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/webhooks/event-types?platform=stripe&connectionKey=...
 *
 * Proxies to One's `/v1/webhooks/relay/event-types` and returns the
 * catalog of webhook events the connected platform supports. Keeps the
 * `ONE_SECRET_KEY` server-side.
 */

const ONE_API_URL =
  process.env.NEXT_PUBLIC_ONE_API_URL ?? "https://api.withone.ai";

interface EventType {
  /** Stripe-style dotted event name, e.g. payment_intent.succeeded */
  eventType: string;
  /** Optional category One groups events under (Payments, Invoices, ...). */
  category?: string;
  /** One-line description if One provides it. */
  description?: string;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.ONE_SECRET_KEY;
  if (!secret) {
    return NextResponse.json(
      { error: "ONE_SECRET_KEY not set" },
      { status: 500 },
    );
  }

  const platform = req.nextUrl.searchParams.get("platform");
  const connectionKey = req.nextUrl.searchParams.get("connectionKey");
  if (!platform) {
    return NextResponse.json({ error: "platform is required" }, { status: 400 });
  }

  // One's event-types endpoint is platform-scoped; pass the connection
  // when present so we get the right per-account event catalog.
  const params = new URLSearchParams({ platform });
  if (connectionKey) params.set("connectionKey", connectionKey);

  const res = await fetch(
    `${ONE_API_URL}/v1/webhooks/relay/event-types?${params.toString()}`,
    {
      headers: {
        "x-one-secret": secret,
        "X-One-Action-Environment":
          process.env.ONE_ACTION_ENVIRONMENT ?? "live",
      },
      cache: "no-store",
    },
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return NextResponse.json(
      { error: "One event-types fetch failed", detail: text },
      { status: res.status },
    );
  }

  const raw = await res.json().catch(() => ({}));
  const eventTypes: EventType[] = normalize(raw);
  return NextResponse.json({ eventTypes });
}

/**
 * One returns a few different shapes depending on the route version —
 * `{ rows: [...] }`, `{ eventTypes: [...] }`, or a flat array. Normalize
 * to the shape our UI consumes.
 */
function normalize(raw: unknown): EventType[] {
  const arr = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { rows?: unknown[] })?.rows)
      ? (raw as { rows: unknown[] }).rows
      : Array.isArray((raw as { eventTypes?: unknown[] })?.eventTypes)
        ? (raw as { eventTypes: unknown[] }).eventTypes
        : [];

  return arr
    .map((item: unknown): EventType | null => {
      if (typeof item === "string") return { eventType: item };
      if (item && typeof item === "object") {
        const o = item as Record<string, unknown>;
        const name = o.eventType ?? o.name ?? o.event ?? o.type;
        if (typeof name !== "string") return null;
        return {
          eventType: name,
          category:
            typeof o.category === "string" ? o.category : undefined,
          description:
            typeof o.description === "string" ? o.description : undefined,
        };
      }
      return null;
    })
    .filter((x): x is EventType => x !== null);
}
