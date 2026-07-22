export type ExpenseStatus =
  | "submitted"
  | "ai_processed"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "logged";

export type ApprovalLevel = "auto" | "manager" | "director";

export type ValidationFlag =
  | "over_budget"
  | "duplicate_suspected"
  | "low_ai_confidence"
  | "missing_receipt";

export type ExpenseCategory =
  | "Travel"
  | "Meals"
  | "Office Supplies"
  | "Software"
  | "Transportation"
  | "Accommodation"
  | "Other";

export interface LineItem {
  description: string;
  amount: number;
}

export interface ClaudeExtractionResult {
  vendor: string;
  amount: number;
  currency: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  line_items: LineItem[];
  confidence: number; // 0-1
  flags: string[];
}

export interface Expense {
  id: string;
  submitter_name: string;
  submitter_email: string;
  receipt_url: string | null;
  raw_input: string | null;

  ai_vendor: string | null;
  ai_amount: number | null;
  ai_currency: string | null;
  ai_date: string | null;
  ai_category: ExpenseCategory | null;
  ai_confidence_score: number | null;
  ai_raw_response: ClaudeExtractionResult | null;

  validation_flags: ValidationFlag[];
  requires_approval_level: ApprovalLevel | null;

  status: ExpenseStatus;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;

  created_at: string;
  updated_at: string;
}

export interface ExpenseAuditLogEntry {
  id: string;
  expense_id: string;
  action: string;
  actor: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface BudgetRule {
  id: string;
  category: ExpenseCategory;
  monthly_cap: number;
  auto_approve_threshold: number;
  manager_approval_threshold: number;
  created_at: string;
}

export interface LoggedExpense {
  id: string;
  expense_id: string;
  logged_amount: number;
  logged_category: string;
  logged_at: string;
}
