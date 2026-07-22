import { getDb } from "./db";
import type { Expense } from "./types";

export interface Stats {
  totalSubmitted: number;
  totalAmount: number;
  pendingApproval: number;
  approved: number;
  rejected: number;
  flagged: number;
  autoApprovedRate: number;
  avgConfidence: number;
  byCategory: Record<string, { count: number; total: number }>;
  byStatus: Record<string, number>;
}

export async function computeStats(): Promise<Stats> {
  const db = getDb();
  const { data } = await db.from("expenses").select("*");
  const expenses = (data ?? []) as Expense[];

  const totalSubmitted = expenses.length;
  const totalAmount = expenses.reduce((sum, e) => sum + (e.ai_amount ?? 0), 0);
  const pendingApproval = expenses.filter((e) => e.status === "pending_approval").length;
  const approved = expenses.filter((e) => e.status === "approved" || e.status === "logged").length;
  const rejected = expenses.filter((e) => e.status === "rejected").length;
  const flagged = expenses.filter((e) => (e.validation_flags?.length ?? 0) > 0).length;
  const autoApprovedRate =
    totalSubmitted > 0
      ? expenses.filter((e) => e.requires_approval_level === "auto").length / totalSubmitted
      : 0;

  const byCategory: Record<string, { count: number; total: number }> = {};
  for (const e of expenses) {
    const cat = e.ai_category ?? "Uncategorized";
    byCategory[cat] ??= { count: 0, total: 0 };
    byCategory[cat].count += 1;
    byCategory[cat].total += e.ai_amount ?? 0;
  }

  const byStatus: Record<string, number> = {};
  for (const e of expenses) {
    byStatus[e.status] = (byStatus[e.status] ?? 0) + 1;
  }

  const withConfidence = expenses.filter((e) => e.ai_confidence_score !== null);
  const avgConfidence =
    withConfidence.length > 0
      ? withConfidence.reduce((sum, e) => sum + (e.ai_confidence_score ?? 0), 0) / withConfidence.length
      : 0;

  return {
    totalSubmitted,
    totalAmount,
    pendingApproval,
    approved,
    rejected,
    flagged,
    autoApprovedRate,
    avgConfidence,
    byCategory,
    byStatus,
  };
}
