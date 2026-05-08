import "server-only";

/**
 * Composers for the user-facing messages the orchestrator produces:
 *   • Onboarding email (HTML body + base64url MIME wrapping for Gmail)
 *   • Slack Block Kit notification
 *   • Plain-text mission summary (used as TTS source)
 *
 * Pulled out of the main orchestrator so the orchestration logic stays
 * focused on flow control, not copy. None of these touch the network.
 */

// ── Onboarding email ──────────────────────────────────────────────────────

interface OnboardingEmailArgs {
  customerName?: string;
  email?: string;
  amountCents?: number;
}

/**
 * Premium HTML onboarding email. Uses inline styles only (email-client
 * CSS support is a minefield) and a table-based layout so it renders
 * consistently in Gmail, Outlook, and Apple Mail.
 *
 * The colors are intentionally hardcoded hex (not CSS variables) — email
 * clients don't honour `var()` and can't read our globals.css tokens.
 */
export function composeOnboardingEmail(args: OnboardingEmailArgs): string {
  const firstName = args.customerName?.split(/\s+/)[0] ?? "there";
  const amount = args.amountCents
    ? `$${(args.amountCents / 100).toLocaleString()}`
    : "";
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f5f5f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1a1a;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="padding:40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
          <tr><td style="height:4px;background:linear-gradient(90deg,#F3C747 0%,#62A9F1 100%);"></td></tr>
          <tr>
            <td style="padding:36px 40px 8px 40px;">
              <div style="font-size:11px;letter-spacing:0.14em;color:#888;text-transform:uppercase;font-weight:600;">Revenue OS</div>
              <h1 style="margin:14px 0 0 0;font-size:28px;line-height:1.18;letter-spacing:-0.02em;font-weight:600;color:#0a0a0a;">
                You're on the Pro plan, ${firstName}.
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 40px 0 40px;font-size:15.5px;line-height:1.55;color:#3a3a3a;">
              Thanks for the upgrade${amount ? ` (<strong>${amount}</strong> just landed)` : ""}. Your account is live and your CRM record is already moved over &mdash; nothing for you to set up.
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 8px 40px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                ${[
                  ["Unified passthrough", "300+ integrations behind one API surface."],
                  ["Webhook relay", "Real-time events, signed and replayable."],
                  ["Voice agents", "Talk across your whole stack — Stripe, HubSpot, Gmail, Slack."],
                  ["Auto CRM sync", "Lifecyclestage flips the moment the payment clears."],
                ]
                  .map(
                    ([title, desc]) => `
                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid #efefee;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="top" style="width:28px;padding-top:2px;">
                          <div style="width:18px;height:18px;border-radius:50%;background:#1a1a1a;color:#F3C747;font-size:11px;line-height:18px;text-align:center;font-weight:700;">✓</div>
                        </td>
                        <td style="padding-left:6px;">
                          <div style="font-size:14.5px;font-weight:600;color:#0a0a0a;letter-spacing:-0.005em;">${title}</div>
                          <div style="font-size:13.5px;color:#666;margin-top:2px;line-height:1.5;">${desc}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`,
                  )
                  .join("")}
              </table>
            </td>
          </tr>
          <tr>
            <td align="left" style="padding:28px 40px 8px 40px;">
              <a href="https://withone.ai" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;padding:11px 20px;border-radius:8px;font-size:13.5px;font-weight:600;letter-spacing:-0.005em;">
                Open dashboard &nbsp;→
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 36px 40px;border-top:1px solid #efefee;margin-top:20px;">
              <div style="font-size:12.5px;color:#888;line-height:1.55;">
                This account is connected to Stripe, HubSpot, Gmail, Slack, and ElevenLabs through One. Reply to this email and a real human will respond within a day.
              </div>
            </td>
          </tr>
        </table>
        <div style="margin-top:14px;font-size:11px;color:#aaa;letter-spacing:0.04em;">
          Sent by Revenue OS &middot; Powered by One
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

interface BuildRawEmailArgs {
  to: string;
  subject: string;
  body: string;
  /** When true, sends as text/html. Defaults to text/plain. */
  html?: boolean;
}

/**
 * Wrap a body string in an RFC 2822 message and base64url-encode it
 * the way Gmail's `users.drafts` endpoint expects.
 */
export function buildRawEmail(args: BuildRawEmailArgs): string {
  const contentType = args.html
    ? "text/html; charset=UTF-8"
    : "text/plain; charset=UTF-8";
  const lines = [
    `To: ${args.to}`,
    `Subject: ${args.subject}`,
    "MIME-Version: 1.0",
    `Content-Type: ${contentType}`,
    "",
    args.body,
  ];
  const mime = lines.join("\r\n");
  return Buffer.from(mime, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// ── Slack Block Kit ───────────────────────────────────────────────────────

interface SlackMessageArgs {
  eventType: string;
  customerName?: string;
  amountCents?: number;
  email?: string;
  contactUpdated: boolean;
  gmailDrafted: boolean;
}

/**
 * Slack chat.postMessage payload — `text` is the notification preview;
 * `blocks` is what actually renders inside the channel.
 */
export function composeSlackMessage(
  args: SlackMessageArgs,
): { text: string; blocks: Record<string, unknown>[] } {
  const who = args.customerName ?? "a customer";
  const amount = args.amountCents
    ? `$${(args.amountCents / 100).toLocaleString()}`
    : "—";

  const headline =
    args.eventType.includes("payment_intent.succeeded") ||
    args.eventType.includes("invoice.paid")
      ? `${who} just paid ${amount}`
      : args.eventType.includes("subscription.created")
        ? `${who} subscribed`
        : args.eventType.includes("subscription.deleted")
          ? `${who} cancelled`
          : args.eventType.includes("payment_failed")
            ? `${who} — payment failed`
            : `Stripe · ${args.eventType}`;

  const isCancellation = args.eventType.includes("subscription.deleted");
  const isFailure = args.eventType.includes("payment_failed");
  const accent = isCancellation || isFailure ? "🔴" : "🟢";

  const fields: { type: string; text: string }[] = [
    { type: "mrkdwn", text: `*Customer*\n${who}` },
    { type: "mrkdwn", text: `*Amount*\n${amount}` },
  ];
  if (args.email) {
    fields.push({ type: "mrkdwn", text: `*Email*\n${args.email}` });
  }
  fields.push({ type: "mrkdwn", text: `*Event*\n\`${args.eventType}\`` });

  const actionLines: string[] = [];
  if (args.contactUpdated) {
    actionLines.push("HubSpot lifecyclestage → *customer*");
  }
  if (args.gmailDrafted) {
    actionLines.push("Onboarding email drafted in Gmail");
  }

  const blocks: Record<string, unknown>[] = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `${accent}  ${headline}`,
        emoji: true,
      },
    },
    { type: "section", fields },
  ];

  if (actionLines.length > 0) {
    blocks.push({ type: "divider" });
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text:
          "*Already done by Revenue OS*\n" +
          actionLines.map((l) => `• ${l}`).join("\n"),
      },
    });
  }

  blocks.push({
    type: "context",
    elements: [
      {
        type: "mrkdwn",
        text: `:zap: triggered by Stripe webhook · _processed in <1s_`,
      },
    ],
  });

  return { text: headline, blocks };
}

// ── Mission summary (used as TTS source) ──────────────────────────────────

interface SummaryArgs {
  eventType: string;
  customerName?: string;
  amountCents?: number;
  contactUpdated: boolean;
  gmail: boolean;
  slack: boolean;
}

export function composeSummary(args: SummaryArgs): string {
  const who = args.customerName ?? "A customer";
  const amount = args.amountCents
    ? `$${(args.amountCents / 100).toFixed(0)}`
    : "";

  if (
    args.eventType.includes("payment_intent.succeeded") ||
    args.eventType.includes("invoice.paid") ||
    args.eventType.includes("subscription.created")
  ) {
    const parts: string[] = [
      `${who} just upgraded${amount ? ` for ${amount}` : ""}.`,
    ];
    if (args.contactUpdated) parts.push("Customer moved to Paid in HubSpot.");
    if (args.gmail) parts.push("Onboarding email drafted in Gmail.");
    if (args.slack) parts.push("Team notified in Slack.");
    return parts.join(" ");
  }
  if (args.eventType.includes("subscription.deleted")) {
    return `${who} just cancelled${amount ? ` (was ${amount})` : ""}. Team notified in Slack.`;
  }
  if (args.eventType.includes("payment_failed")) {
    return `${who}'s payment of ${amount} failed. Team notified in Slack.`;
  }
  return `Stripe event ${args.eventType} processed for ${who}.`;
}
