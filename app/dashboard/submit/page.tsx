"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Sparkles, CheckCircle2 } from "lucide-react";
import { hasAnthropic } from "@/lib/env";

type Stage = "form" | "submitting" | "processing" | "done";

export default function SubmitExpensePage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("form");
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    submitter_name: "",
    submitter_email: "",
    receipt_url: "",
    raw_input: "",
  });
  const [resultId, setResultId] = useState<string | null>(null);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.submitter_name || !form.submitter_email) {
      setError("Name and email are required.");
      return;
    }
    if (!form.receipt_url && !form.raw_input) {
      setError("Provide a receipt URL or a description of the expense.");
      return;
    }

    try {
      setStage("submitting");
      const submitRes = await fetch("/api/expenses/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const submitJson = await submitRes.json();
      if (!submitRes.ok) throw new Error(submitJson.error || "Failed to submit expense");

      const expenseId = submitJson.expense.id as string;

      setStage("processing");
      const processRes = await fetch(`/api/expenses/${expenseId}/process`, { method: "POST" });
      const processJson = await processRes.json();
      if (!processRes.ok) throw new Error(processJson.error || "Failed to process expense");

      setResultId(expenseId);
      setStage("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStage("form");
    }
  }

  if (stage === "done" && resultId) {
    return (
      <div className="mx-auto max-w-lg">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
            <CheckCircle2 className="h-12 w-12 text-success" />
            <h2 className="text-xl font-semibold">Expense submitted &amp; processed</h2>
            <p className="text-sm text-muted-foreground">
              Claude extracted the details and the validation engine has routed this expense.
            </p>
            <div className="flex gap-2 pt-2">
              <Button onClick={() => router.push(`/dashboard/${resultId}`)}>View Details</Button>
              <Button
                variant="outline"
                onClick={() => {
                  setForm({ submitter_name: "", submitter_email: "", receipt_url: "", raw_input: "" });
                  setStage("form");
                  setResultId(null);
                }}
              >
                Submit Another
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Submit an Expense</h1>
        <p className="text-sm text-muted-foreground">
          Paste a receipt URL, describe the expense in plain text, or both — Claude will extract
          the structured details.
        </p>
      </div>

      {!hasAnthropic && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Demo mode:</strong> ANTHROPIC_API_KEY is not configured, so extraction uses a
          deterministic mock instead of a live Claude call. Add a key to{" "}
          <code className="rounded bg-amber-100 px-1">.env.local</code> for real extraction.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Expense details</CardTitle>
          <CardDescription>Fields marked * are required.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="submitter_name">Your name *</Label>
                <Input
                  id="submitter_name"
                  placeholder="Maria Santos"
                  value={form.submitter_name}
                  onChange={(e) => update("submitter_name", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="submitter_email">Your email *</Label>
                <Input
                  id="submitter_email"
                  type="email"
                  placeholder="maria.santos@company.ph"
                  value={form.submitter_email}
                  onChange={(e) => update("submitter_email", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="receipt_url">Receipt URL (optional)</Label>
              <Input
                id="receipt_url"
                placeholder="https://receipts.example.com/grab-0423.jpg"
                value={form.receipt_url}
                onChange={(e) => update("receipt_url", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="raw_input">Description</Label>
              <Textarea
                id="raw_input"
                rows={4}
                placeholder="Grab ride to client meeting at BGC, ₱450, June 12"
                value={form.raw_input}
                onChange={(e) => update("raw_input", e.target.value)}
              />
            </div>

            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={stage !== "form"}>
              {stage === "submitting" && (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Submitting...
                </>
              )}
              {stage === "processing" && (
                <>
                  <Sparkles className="h-4 w-4 animate-pulse" /> Running Claude extraction...
                </>
              )}
              {stage === "form" && "Submit Expense"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
