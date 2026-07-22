import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { submitter_name, submitter_email, receipt_url, raw_input } = body ?? {};

    if (!submitter_name || !submitter_email) {
      return NextResponse.json(
        { error: "submitter_name and submitter_email are required" },
        { status: 400 }
      );
    }
    if (!receipt_url && !raw_input) {
      return NextResponse.json(
        { error: "Provide either a receipt_url or raw_input description" },
        { status: 400 }
      );
    }

    const db = getDb();
    const { data: expense, error } = await db
      .from("expenses")
      .insert({
        submitter_name,
        submitter_email,
        receipt_url: receipt_url ?? null,
        raw_input: raw_input ?? null,
        status: "submitted",
        validation_flags: [],
      })
      .select()
      .single();

    if (error || !expense) {
      console.error("[api/expenses/submit] insert failed:", error);
      return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
    }

    await db.from("expense_audit_log").insert({
      expense_id: expense.id,
      action: "submitted",
      actor: submitter_email,
      details: { receipt_url: receipt_url ?? null },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    console.error("[api/expenses/submit] error:", err);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
