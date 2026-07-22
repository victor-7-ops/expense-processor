import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { notifySlackDecision } from "@/lib/slack";
import { sendDecisionEmail } from "@/lib/email";
import type { Expense } from "@/lib/types";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const db = getDb();
  const body = await req.json().catch(() => ({}));
  const rejectedBy: string = body?.rejected_by || "Approver";
  const reason: string = body?.reason || "No reason provided";

  const { data: expense, error: fetchError } = await db
    .from("expenses")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (fetchError || !expense) {
    return NextResponse.json({ error: "Expense not found" }, { status: 404 });
  }

  const { data: updated, error } = await db
    .from("expenses")
    .update({
      status: "rejected",
      rejection_reason: reason,
      approved_by: null,
      approved_at: null,
    })
    .eq("id", params.id)
    .select()
    .single();

  if (error || !updated) {
    console.error("[api/expenses/reject] update failed:", error);
    return NextResponse.json({ error: "Failed to reject expense" }, { status: 500 });
  }

  await db.from("expense_audit_log").insert({
    expense_id: params.id,
    action: "rejected",
    actor: rejectedBy,
    details: { reason },
  });

  await notifySlackDecision(updated as Expense, "rejected");
  await sendDecisionEmail(updated as Expense, "rejected");

  return NextResponse.json({ expense: updated });
}
