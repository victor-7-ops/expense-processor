import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const db = getDb();
  const { data: expense, error } = await db
    .from("expenses")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (error || !expense) {
    return NextResponse.json({ error: "Expense not found" }, { status: 404 });
  }

  const { data: auditLog } = await db
    .from("expense_audit_log")
    .select("*")
    .eq("expense_id", params.id)
    .order("created_at", { ascending: true });

  return NextResponse.json({ expense, auditLog: auditLog ?? [] });
}
