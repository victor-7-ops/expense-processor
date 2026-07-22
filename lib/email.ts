import { env, hasResend } from "./env";
import type { Expense } from "./types";

/**
 * Sends a decision-notification email via Resend. No-ops (logs to console)
 * when RESEND_API_KEY is unset, so the demo runs without a live Resend key.
 */
export async function sendDecisionEmail(
  expense: Expense,
  decision: "approved" | "rejected"
): Promise<void> {
  const subject =
    decision === "approved"
      ? `Your expense (₱${(expense.ai_amount ?? 0).toLocaleString()}) was approved`
      : `Your expense (₱${(expense.ai_amount ?? 0).toLocaleString()}) was rejected`;

  const body =
    decision === "approved"
      ? `Hi ${expense.submitter_name},\n\nYour expense at ${expense.ai_vendor} for ₱${expense.ai_amount} has been approved by ${expense.approved_by}.\n\n— Expense Processor`
      : `Hi ${expense.submitter_name},\n\nYour expense at ${expense.ai_vendor} for ₱${expense.ai_amount} was rejected.\nReason: ${expense.rejection_reason ?? "Not specified"}\n\n— Expense Processor`;

  if (!hasResend) {
    console.log(
      `[email:mock] would send to ${expense.submitter_email}\nSubject: ${subject}\n\n${body}`
    );
    return;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: expense.submitter_email,
        subject,
        text: body,
      }),
    });
    if (!res.ok) {
      console.error("[email] Resend responded with", res.status, await res.text());
    }
  } catch (err) {
    console.error("[email] failed to send:", err);
  }
}
