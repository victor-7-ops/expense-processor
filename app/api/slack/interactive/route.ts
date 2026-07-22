import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { env, hasSlack } from "@/lib/env";
import { notifySlackDecision } from "@/lib/slack";
import { sendDecisionEmail } from "@/lib/email";
import type { Expense } from "@/lib/types";

/**
 * Handles Slack "Approve" / "Reject" interactive button clicks.
 * Slack sends `application/x-www-form-urlencoded` with a `payload` field
 * containing JSON: { actions: [{ action_id, value }], user: { username } }.
 *
 * Without SLACK_SIGNING_SECRET configured, signature verification is
 * skipped and a warning is logged — fine for local demo use, but wire up
 * verification before exposing this endpoint publicly.
 */
export async function POST(req: NextRequest) {
  if (!hasSlack) {
    console.log("[slack:mock] interactive endpoint hit but Slack is not configured");
  }

  if (!env.slackSigningSecret) {
    console.warn(
      "[slack] SLACK_SIGNING_SECRET is not set — skipping request signature verification. " +
        "Do not expose this endpoint publicly without verification configured."
    );
  }

  let payload: {
    actions?: { action_id: string; value: string }[];
    user?: { username?: string };
  };

  try {
    const form = await req.formData();
    const raw = form.get("payload");
    payload = JSON.parse(typeof raw === "string" ? raw : "{}");
  } catch (err) {
    console.error("[slack/interactive] failed to parse payload:", err);
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const action = payload.actions?.[0];
  if (!action) {
    return NextResponse.json({ error: "No action provided" }, { status: 400 });
  }

  const [decision, expenseId] = action.action_id.split(":"); // e.g. "approve:uuid"
  const actor = payload.user?.username || "slack-user";
  const db = getDb();

  if (decision === "approve") {
    const { data: updated } = await db
      .from("expenses")
      .update({ status: "approved", approved_by: actor, approved_at: new Date().toISOString() })
      .eq("id", expenseId)
      .select()
      .single();

    if (updated) {
      await db.from("expense_audit_log").insert({
        expense_id: expenseId,
        action: "approved",
        actor,
        details: { source: "slack" },
      });
      await notifySlackDecision(updated as Expense, "approved");
      await sendDecisionEmail(updated as Expense, "approved");
    }
  } else if (decision === "reject") {
    const { data: updated } = await db
      .from("expenses")
      .update({ status: "rejected", rejection_reason: "Rejected via Slack" })
      .eq("id", expenseId)
      .select()
      .single();

    if (updated) {
      await db.from("expense_audit_log").insert({
        expense_id: expenseId,
        action: "rejected",
        actor,
        details: { source: "slack" },
      });
      await notifySlackDecision(updated as Expense, "rejected");
      await sendDecisionEmail(updated as Expense, "rejected");
    }
  }

  return NextResponse.json({ ok: true });
}
