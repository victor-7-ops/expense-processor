import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { extractExpenseData } from "@/lib/claude";
import { validateExpense } from "@/lib/validation";
import { notifySlackApprovalNeeded } from "@/lib/slack";
import type { Expense } from "@/lib/types";

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const db = getDb();
  const { id } = params;

  const { data: expense, error: fetchError } = await db
    .from("expenses")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !expense) {
    return NextResponse.json({ error: "Expense not found" }, { status: 404 });
  }

  // 1. Run Claude extraction (or mock fallback)
  const { result: extraction, mocked } = await extractExpenseData(
    expense.raw_input,
    expense.receipt_url
  );

  // 2. Run validation engine (budget caps, duplicates, confidence, routing)
  const validation = await validateExpense(db, {
    expenseId: id,
    submitterEmail: expense.submitter_email,
    extraction,
    hasReceipt: Boolean(expense.receipt_url),
  });

  const nextStatus =
    validation.requiresApprovalLevel === "auto" && validation.flags.length === 0
      ? "approved"
      : "pending_approval";

  const { data: updated, error: updateError } = await db
    .from("expenses")
    .update({
      ai_vendor: extraction.vendor,
      ai_amount: extraction.amount,
      ai_currency: extraction.currency || "PHP",
      ai_date: extraction.date,
      ai_category: extraction.category,
      ai_confidence_score: extraction.confidence,
      ai_raw_response: extraction,
      validation_flags: validation.flags,
      requires_approval_level: validation.requiresApprovalLevel,
      status: nextStatus,
      ...(nextStatus === "approved"
        ? { approved_by: "System (auto-approved)", approved_at: new Date().toISOString() }
        : {}),
    })
    .eq("id", id)
    .select()
    .single();

  if (updateError || !updated) {
    console.error("[api/expenses/process] update failed:", updateError);
    return NextResponse.json({ error: "Failed to process expense" }, { status: 500 });
  }

  await db.from("expense_audit_log").insert({
    expense_id: id,
    action: "ai_processed",
    actor: mocked ? "ai (mock)" : "ai (claude)",
    details: { extraction, validation, mocked },
  });

  if (nextStatus === "pending_approval") {
    await notifySlackApprovalNeeded(updated as Expense);
    await db.from("expense_audit_log").insert({
      expense_id: id,
      action: "routed_for_approval",
      actor: "system",
      details: { level: validation.requiresApprovalLevel, flags: validation.flags },
    });
  } else {
    await db.from("expense_audit_log").insert({
      expense_id: id,
      action: "auto_approved",
      actor: "system",
      details: {},
    });
  }

  return NextResponse.json({ expense: updated, mocked });
}
