import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { notifySlackDecision } from "@/lib/slack";
import { sendDecisionEmail } from "@/lib/email";
import type { Expense } from "@/lib/types";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const db = getDb();
  const body = await req.json().catch(() => ({}));
  const approvedBy: string = body?.approved_by || "Approver";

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
      status: "approved",
      approved_by: approvedBy,
      approved_at: new Date().toISOString(),
      rejection_reason: null,
    })
    .eq("id", params.id)
    .select()
    .single();

  if (error || !updated) {
    console.error("[api/expenses/approve] update failed:", error);
    return NextResponse.json({ error: "Failed to approve expense" }, { status: 500 });
  }

  await db.from("expense_audit_log").insert({
    expense_id: params.id,
    action: "approved",
    actor: approvedBy,
    details: {},
  });

  // "Log" the expense to the ledger immediately upon approval for this demo.
  await db.from("logged_expenses").insert({
    expense_id: params.id,
    logged_amount: updated.ai_amount ?? 0,
    logged_category: updated.ai_category ?? "Other",
  });
  const { data: logged } = await db
    .from("expenses")
    .update({ status: "logged" })
    .eq("id", params.id)
    .select()
    .single();

  await db.from("expense_audit_log").insert({
    expense_id: params.id,
    action: "logged",
    actor: "system",
    details: {},
  });

  const finalExpense = (logged ?? updated) as Expense;
  await notifySlackDecision(finalExpense, "approved");
  await sendDecisionEmail(finalExpense, "approved");

  return NextResponse.json({ expense: finalExpense });
}
