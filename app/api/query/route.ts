import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { generateText, stepCountIs } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import {
  appendMissionStepDb,
  createMissionDb,
  finishMissionDb,
  listConnectionsDb,
  updateMissionStepDb,
} from "@/lib/db";
import { buildAgentTools } from "@/lib/agent-tools";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/query — agent route.
 *
 * Pipeline:
 *   1. Receive { text } from the dashboard's voice/text bar.
 *   2. Spawn a mission row in SQLite — UI immediately shows "in flight".
 *   3. Run Anthropic Claude via Vercel AI SDK with our 4 tools registered:
 *        list_connections / search_actions / get_action_schema / execute_action
 *      Each tool call appends a mission_step row that the dashboard polls.
 *   4. The model returns its final reply text.
 *   5. We finish the mission with `finalText` and an `audioUrl` pointing at
 *      `/api/voice` (which streams ElevenLabs TTS bytes when the dashboard
 *      auto-plays the mission card's audio).
 *
 * Returns { missionId } so the client can highlight the new mission card.
 */

const SYSTEM_PROMPT = `You are Revenue OS, an autonomous financial-operations
agent. The operator runs a SaaS company and has connected Stripe,
HubSpot, Gmail, Slack, and ElevenLabs through One (a unified API
platform). You answer questions about revenue and take actions on those
platforms by calling the four tools at your disposal.

Your operating rules:

1. Always start with \`list_connections\` to see what platforms are
   linked. Use ONLY the platforms that are returned — never guess
   action IDs or connection keys.

2. To do anything on a platform, use \`search_actions\` with a short
   keyword (e.g. "list charges", "search contacts", "post message").
   Look at the results, pick the right actionId.

3. **DO NOT re-search the same platform more than twice.** If the first
   search returns plausible matches, COMMIT to one and call
   \`execute_action\`. Search results show \`title\`, \`method\`, and
   \`path\` — that is enough information to pick. Picking a slightly
   wrong action and learning from the error is faster than searching
   forever. Tool budget is tight: ~3 searches max per task.

4. If you're unsure about parameter shape, call \`get_action_schema\`
   ONCE on your top candidate. Don't schema-shop multiple actions.

5. Use \`execute_action\` to fire the API call. Pass the actionId,
   connectionKey (from list_connections), HTTP method, and the path
   with URL params already resolved. Always include \`platform\` for
   UI tracking and a short \`humanLabel\` for the mission timeline
   (e.g. "Looking up customer in HubSpot").

6. For READ queries (revenue, customers, status), execute the
   actions, aggregate the results, and reply concisely with the
   numbers.

7. For WRITE queries (update lifecycle, send Slack, draft email),
   confirm the operation in your response. NEVER send Gmail messages
   directly — only create drafts.

8. Reply in 1–2 short sentences. The reply will be spoken aloud via
   text-to-speech, so favour conversational rhythm. Read amounts as
   "twenty-four hundred dollars" rather than "$2,400".

9. If a tool errors, explain what went wrong in one sentence. Don't
   retry endlessly — bail after the second failure.

10. **Always use the \`path\` value from the search result verbatim as
    your \`passthroughPath\`.** Don't prepend \`v1/\` or guess. If search
    returns \`{path: "/charges"}\` then call
    \`execute_action({passthroughPath: "/charges", ...})\`. If it has
    a URL param like \`/customers/{{customer}}\`, replace the
    \`{{customer}}\` placeholder with the real ID before calling.

11. Use \`actionId\` from the search result verbatim — it's already a
    valid \`conn_mod_def::...::...\` id. Never fabricate or modify it.

Examples of good behaviour:

User: "What's our revenue this week?"
You: list_connections → search_actions(stripe, "list charges") →
     get_action_schema(...) → execute_action(...) → reply with total.

User: "Move Acme Corp to paid in HubSpot."
You: list_connections → search_actions(hubspot, "search contacts") →
     execute_action(search by name) → search_actions(hubspot, "update
     contact") → execute_action(PATCH lifecyclestage) → reply
     confirming.

User: "Tell the team about the latest payment."
You: list_connections → search_actions(stripe, "list charges") →
     execute_action(get latest) → search_actions(slack, "post
     message") → execute_action(post to #revenue) → reply confirming.`;

interface QueryBody {
  text?: string;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not set" },
      { status: 500 },
    );
  }

  const body = (await req.json().catch(() => null)) as QueryBody | null;
  const text = body?.text?.trim();
  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  // 1. Spawn the mission row up front. The dashboard's poll picks it
  //    up immediately as in-flight, so the UI starts animating before
  //    the model even responds.
  const missionId = randomUUID();
  createMissionDb({
    id: missionId,
    trigger: "voice",
    triggerLabel: "you · voice",
    title: text,
  });

  // Step 1 — opening reasoning step. Stays in_flight while the model
  // thinks + searches the catalog (those tool calls are hidden from
  // the timeline) so the card never looks frozen with an empty body.
  // Resolved to success once generateText returns; flipped to error
  // if the model throws.
  const reasoningStepId = randomUUID();
  appendMissionStepDb({
    id: reasoningStepId,
    missionId,
    ord: 0,
    tool: "agent.thinking",
    label: "Reasoning over the request",
    status: "in_flight",
  });

  const tools = buildAgentTools({ missionId });

  // Surface only the *names* of connected platforms in system context.
  // The full connection keys must come from the list_connections tool
  // — sticking truncated keys here led the model to hallucinate
  // half-keys and fail the first call with a 401.
  const connectionsContext = listConnectionsDb()
    .map((c) => `  • ${c.platform}`)
    .join("\n");

  let finalText = "I couldn't process that — try again.";

  try {
    const result = await generateText({
      model: anthropic("claude-sonnet-4-5"),
      system:
        SYSTEM_PROMPT +
        (connectionsContext
          ? `\n\nCurrently connected:\n${connectionsContext}`
          : "\n\n(No platforms connected yet — tell the operator to connect Stripe and HubSpot via the dashboard's left rail.)"),
      messages: [{ role: "user", content: text }],
      tools,
      // 20 steps gives breathing room: list_connections + 2-3 searches
      // + 1 schema + 2-3 executes + final reply. Cheap to allow more —
      // expensive to come up dry.
      stopWhen: stepCountIs(20),
    });

    finalText = result.text || finalText;
    updateMissionStepDb(reasoningStepId, {
      status: "success",
      result: `${result.steps?.length ?? 0} model steps`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    updateMissionStepDb(reasoningStepId, {
      status: "error",
      error: message,
    });
    finalText = `Sorry, the agent hit an error: ${message}`;
  }

  finishMissionDb({
    missionId,
    finalText,
    audioUrl: `/api/voice?text=${encodeURIComponent(finalText)}`,
  });

  return NextResponse.json({ missionId, text: finalText });
}
