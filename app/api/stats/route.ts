import { NextResponse } from "next/server";
import { computeStats } from "@/lib/stats";

export async function GET() {
  try {
    const stats = await computeStats();
    return NextResponse.json(stats);
  } catch (err) {
    console.error("[api/stats] failed:", err);
    return NextResponse.json({ error: "Failed to compute stats" }, { status: 500 });
  }
}
