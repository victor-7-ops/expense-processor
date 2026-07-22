import { SupabaseClient } from "@supabase/supabase-js";
import type {
  ApprovalLevel,
  BudgetRule,
  ClaudeExtractionResult,
  ValidationFlag,
} from "./types";

export interface ValidationResult {
  flags: ValidationFlag[];
  requiresApprovalLevel: ApprovalLevel;
}

const DEFAULT_RULE: Pick<
  BudgetRule,
  "monthly_cap" | "auto_approve_threshold" | "manager_approval_threshold"
> = {
  monthly_cap: 30000,
  auto_approve_threshold: 3000,
  manager_approval_threshold: 15000,
};

/**
 * Validation rules engine.
 *
 * - over_budget: category's spend this month (including this expense)
 *   would exceed its monthly_cap.
 * - duplicate_suspected: same vendor + amount + date (+/- 7 days) already
 *   exists for this submitter.
 * - low_ai_confidence: AI extraction confidence < 0.7 (forces manager review).
 * - missing_receipt: no receipt_url and no raw_input provided.
 *
 * Approval routing:
 *   amount > manager_approval_threshold  -> director
 *   amount > auto_approve_threshold      -> manager
 *   else                                  -> auto
 *   (low confidence always forces at least "manager")
 */
export async function validateExpense(
  supabase: SupabaseClient,
  params: {
    expenseId: string;
    submitterEmail: string;
    extraction: ClaudeExtractionResult;
    hasReceipt: boolean;
  }
): Promise<ValidationResult> {
  const { expenseId, submitterEmail, extraction, hasReceipt } = params;
  const flags: ValidationFlag[] = [];

  // ── budget rule lookup ──────────────────────────────────────────────
  const { data: rule } = await supabase
    .from("budget_rules")
    .select("*")
    .eq("category", extraction.category)
    .maybeSingle();

  const effectiveRule = (rule as BudgetRule | null) ?? DEFAULT_RULE;

  // ── over_budget: sum this category's spend for the current month ───
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const { data: monthExpenses } = await supabase
    .from("expenses")
    .select("ai_amount")
    .eq("ai_category", extraction.category)
    .neq("id", expenseId)
    .neq("status", "rejected")
    .gte("created_at", monthStart);

  const monthTotal =
    (monthExpenses ?? []).reduce(
      (sum: number, e: { ai_amount: number | null }) => sum + (e.ai_amount ?? 0),
      0
    ) + extraction.amount;

  if (monthTotal > effectiveRule.monthly_cap) {
    flags.push("over_budget");
  }

  // ── duplicate_suspected: same vendor+amount+date within 7 days ─────
  const expenseDate = new Date(extraction.date);
  const windowStart = new Date(expenseDate);
  windowStart.setDate(windowStart.getDate() - 7);
  const windowEnd = new Date(expenseDate);
  windowEnd.setDate(windowEnd.getDate() + 7);

  const { data: possibleDupes } = await supabase
    .from("expenses")
    .select("id, ai_date")
    .eq("submitter_email", submitterEmail)
    .eq("ai_vendor", extraction.vendor)
    .eq("ai_amount", extraction.amount)
    .neq("id", expenseId)
    .neq("status", "rejected");

  const hasDuplicate = (possibleDupes ?? []).some((d: { ai_date: string | null }) => {
    if (!d.ai_date) return false;
    const dDate = new Date(d.ai_date);
    return dDate >= windowStart && dDate <= windowEnd;
  });

  if (hasDuplicate) {
    flags.push("duplicate_suspected");
  }

  // ── low_ai_confidence ────────────────────────────────────────────────
  const lowConfidence = extraction.confidence < 0.7;
  if (lowConfidence) {
    flags.push("low_ai_confidence");
  }

  // ── missing_receipt ──────────────────────────────────────────────────
  if (!hasReceipt) {
    flags.push("missing_receipt");
  }

  // ── approval routing ─────────────────────────────────────────────────
  let requiresApprovalLevel: ApprovalLevel;
  if (extraction.amount > effectiveRule.manager_approval_threshold) {
    requiresApprovalLevel = "director";
  } else if (extraction.amount > effectiveRule.auto_approve_threshold) {
    requiresApprovalLevel = "manager";
  } else {
    requiresApprovalLevel = "auto";
  }

  if (lowConfidence && requiresApprovalLevel === "auto") {
    requiresApprovalLevel = "manager";
  }

  return { flags, requiresApprovalLevel };
}
