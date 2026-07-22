import { env, hasSlack } from "./env";
import type { Expense } from "./types";

/**
 * Sends an approval-request notification to Slack via an incoming webhook.
 * No-ops (logs to console) when SLACK_WEBHOOK_URL is unset, so the demo
 * runs without a live Slack workspace.
 */
export async function notifySlackApprovalNeeded(expense: Expense): Promise<void> {
  const text = `:receipt: *New expense needs ${expense.requires_approval_level} approval*\n` +
    `*${expense.ai_vendor ?? "Unknown vendor"}* — ₱${(expense.ai_amount ?? 0).toLocaleString()} (${expense.ai_category ?? "Uncategorized"})\n` +
    `Submitted by ${expense.submitter_name} <${expense.submitter_email}>\n` +
    `<${env.appUrl}/dashboard/${expense.id}|Review in dashboard>`;

  if (!hasSlack) {
    console.log("[slack:mock] would send approval notification:\n" + text);
    return;
  }

  try {
    const res = await fetch(env.slackWebhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      console.error("[slack] webhook responded with", res.status, await res.text());
    }
  } catch (err) {
    console.error("[slack] failed to send notification:", err);
  }
}

export async function notifySlackDecision(
  expense: Expense,
  decision: "approved" | "rejected"
): Promise<void> {
  const emoji = decision === "approved" ? ":white_check_mark:" : ":x:";
  const text = `${emoji} Expense from *${expense.submitter_name}* (₱${(expense.ai_amount ?? 0).toLocaleString()}) was *${decision}*` +
    (expense.rejection_reason ? `\nReason: ${expense.rejection_reason}` : "");

  if (!hasSlack) {
    console.log("[slack:mock] would send decision notification:\n" + text);
    return;
  }

  try {
    const res = await fetch(env.slackWebhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      console.error("[slack] webhook responded with", res.status, await res.text());
    }
  } catch (err) {
    console.error("[slack] failed to send decision notification:", err);
  }
}
