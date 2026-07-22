"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge, FlagBadge } from "@/components/status-badge";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import type { Expense, ExpenseAuditLogEntry, ExpenseStatus } from "@/lib/types";
import { ArrowLeft, Check, X, Loader2, ReceiptText } from "lucide-react";

export default function ExpenseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [expense, setExpense] = useState<Expense | null>(null);
  const [auditLog, setAuditLog] = useState<ExpenseAuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/expenses/${params.id}`);
    if (res.ok) {
      const json = await res.json();
      setExpense(json.expense);
      setAuditLog(json.auditLog ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (params.id) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handleApprove() {
    setActionLoading(true);
    await fetch(`/api/expenses/${params.id}/approve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approved_by: "Demo Approver" }),
    });
    await load();
    setActionLoading(false);
  }

  async function handleReject() {
    setActionLoading(true);
    await fetch(`/api/expenses/${params.id}/reject`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rejected_by: "Demo Approver", reason: rejectReason || "No reason provided" }),
    });
    await load();
    setActionLoading(false);
    setShowReject(false);
    setRejectReason("");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 p-24 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading expense...
      </div>
    );
  }

  if (!expense) {
    return <div className="p-12 text-center text-muted-foreground">Expense not found.</div>;
  }

  const canDecide = expense.status === "pending_approval";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard")}>
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {expense.ai_vendor ?? "Processing..."}
          </h1>
          <p className="text-sm text-muted-foreground">
            Submitted by {expense.submitter_name} ({expense.submitter_email})
          </p>
        </div>
        <StatusBadge status={expense.status as ExpenseStatus} />
      </div>

      {(expense.validation_flags?.length ?? 0) > 0 && (
        <div className="flex flex-wrap gap-2">
          {expense.validation_flags.map((f) => (
            <FlagBadge key={f} flag={f} />
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Extracted details</CardTitle>
          <CardDescription>
            {expense.ai_confidence_score !== null
              ? `AI confidence: ${Math.round(expense.ai_confidence_score * 100)}%`
              : "Not yet processed"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">Amount</dt>
              <dd className="font-medium">{formatCurrency(expense.ai_amount, expense.ai_currency ?? "PHP")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Category</dt>
              <dd className="font-medium">{expense.ai_category ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Date</dt>
              <dd className="font-medium">{formatDate(expense.ai_date)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Approval level</dt>
              <dd className="font-medium capitalize">{expense.requires_approval_level ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Receipt</dt>
              <dd className="font-medium">
                {expense.receipt_url ? (
                  <a
                    href={expense.receipt_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    <ReceiptText className="h-3.5 w-3.5" /> View receipt
                  </a>
                ) : (
                  "Not provided"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd className="font-medium">{formatDateTime(expense.created_at)}</dd>
            </div>
          </dl>

          {expense.raw_input && (
            <div className="mt-4 rounded-md border bg-muted/30 p-3 text-sm">
              <span className="font-medium">Submitter note: </span>
              {expense.raw_input}
            </div>
          )}

          {expense.ai_raw_response?.line_items?.length ? (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium">Line items</p>
              <ul className="space-y-1 text-sm">
                {expense.ai_raw_response.line_items.map((li, i) => (
                  <li key={i} className="flex justify-between border-b py-1 last:border-0">
                    <span className="text-muted-foreground">{li.description}</span>
                    <span>{formatCurrency(li.amount, expense.ai_currency ?? "PHP")}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {expense.status === "rejected" && expense.rejection_reason && (
        <Card className="border-red-200">
          <CardContent className="p-4 text-sm text-red-700">
            <strong>Rejection reason:</strong> {expense.rejection_reason}
          </CardContent>
        </Card>
      )}

      {expense.status === "approved" || expense.status === "logged" ? (
        <Card className="border-emerald-200">
          <CardContent className="p-4 text-sm text-emerald-700">
            Approved by {expense.approved_by} on {formatDateTime(expense.approved_at)}
          </CardContent>
        </Card>
      ) : null}

      {canDecide && (
        <Card>
          <CardHeader>
            <CardTitle>Approval decision</CardTitle>
            <CardDescription>Requires {expense.requires_approval_level} approval</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {showReject ? (
              <div className="space-y-3">
                <Textarea
                  placeholder="Reason for rejection..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button variant="destructive" onClick={handleReject} disabled={actionLoading}>
                    {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                    Confirm Rejection
                  </Button>
                  <Button variant="outline" onClick={() => setShowReject(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button variant="success" onClick={handleApprove} disabled={actionLoading}>
                  {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Approve
                </Button>
                <Button variant="destructive" onClick={() => setShowReject(true)} disabled={actionLoading}>
                  <X className="h-4 w-4" /> Reject
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Audit log</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3 text-sm">
            {auditLog.map((entry) => (
              <li key={entry.id} className="flex justify-between border-b pb-2 last:border-0">
                <div>
                  <span className="font-medium capitalize">{entry.action.replace(/_/g, " ")}</span>
                  <span className="text-muted-foreground"> by {entry.actor}</span>
                </div>
                <span className="text-muted-foreground">{formatDateTime(entry.created_at)}</span>
              </li>
            ))}
            {auditLog.length === 0 && (
              <li className="text-muted-foreground">No audit entries yet.</li>
            )}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
