import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const db = getDb();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");

  let query = db.from("expenses").select("*").order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  if (category) query = query.eq("ai_category", category);

  const { data, error } = await query;
  if (error) {
    console.error("[api/expenses] list failed:", error);
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }

  return NextResponse.json({ expenses: data ?? [] });
}
