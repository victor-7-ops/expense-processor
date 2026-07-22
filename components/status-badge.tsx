import { Badge } from "@/components/ui/badge";
import type { ExpenseStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_CONFIG: Record<ExpenseStatus, { label: string; className: string }> = {
  submitted: { label: "Submitted", className: "bg-slate-200 text-slate-800" },
  ai_processed: { label: "AI Processed", className: "bg-blue-100 text-blue-800" },
  pending_approval: { label: "Pending Approval", className: "bg-amber-100 text-amber-800" },
  approved: { label: "Approved", className: "bg-emerald-100 text-emerald-800" },
  rejected: { label: "Rejected", className: "bg-red-100 text-red-800" },
  logged: { label: "Logged", className: "bg-violet-100 text-violet-800" },
};

export function StatusBadge({ status }: { status: ExpenseStatus }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.submitted;
  return (
    <Badge variant="outline" className={cn("border-transparent font-medium", config.className)}>
      {config.label}
    </Badge>
  );
}

const FLAG_LABELS: Record<string, string> = {
  over_budget: "Over Budget",
  duplicate_suspected: "Possible Duplicate",
  low_ai_confidence: "Low AI Confidence",
  missing_receipt: "Missing Receipt",
};

export function FlagBadge({ flag }: { flag: string }) {
  return (
    <Badge variant="outline" className="border-transparent bg-red-50 text-red-700">
      {FLAG_LABELS[flag] ?? flag}
    </Badge>
  );
}
