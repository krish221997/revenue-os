import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Token endpoint for the @withone/auth widget.
 *
 * Per the One Auth setup docs (`withone.ai/docs/auth/setup`), the widget
 * runs in an iframe on a different origin and POSTs here to mint a session
 * token. We forward the call to One's `/v1/authkit/token` with our secret.
 *
 *  request:  POST /api/one-auth?page=1&limit=100
 *            headers: x-user-id (the operator's identity)
 *  response: { rows: [...], total, pages, page, requestId }
 *
 * CORS is permissive because the widget origin (auth.withone.ai) differs
 * from our app origin and we cannot pre-list it for every dev URL.
 */

const ONE_API_URL =
  process.env.NEXT_PUBLIC_ONE_API_URL ?? "https://api.withone.ai";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-user-id",
};

export async function OPTIONS(): Promise<NextResponse> {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.ONE_SECRET_KEY;
  if (!secret) {
    return NextResponse.json(
      { error: "ONE_SECRET_KEY is not set on the server" },
      { status: 500, headers: corsHeaders },
    );
  }

  // Identity — for the v1 single-tenant demo we use a stable string;
  // multi-tenant deployments would forward the real user id.
  const userId = req.headers.get("x-user-id") ?? "revenue-os-operator";

  // Pagination params come from the widget itself
  const page = req.nextUrl.searchParams.get("page") ?? "1";
  const limit = req.nextUrl.searchParams.get("limit") ?? "100";

  try {
    const response = await fetch(
      `${ONE_API_URL}/v1/authkit/token?page=${page}&limit=${limit}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-One-Secret": secret,
        },
        body: JSON.stringify({
          identity: userId,
          identityType: "user",
        }),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return NextResponse.json(
        { error: "Failed to generate token", detail: text },
        { status: response.status, headers: corsHeaders },
      );
    }

    const token = await response.json();
    return NextResponse.json(token, { headers: corsHeaders });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Token request failed", detail: message },
      { status: 500, headers: corsHeaders },
    );
  }
}
