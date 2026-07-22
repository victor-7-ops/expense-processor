import Link from "next/link";
import { computeStats } from "@/lib/stats";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { hasAnthropic, hasSlack, hasResend, hasSupabase } from "@/lib/env";
import {
  ArrowRight,
  ReceiptText,
  ShieldCheck,
  Clock3,
  BadgePercent,
  Sparkles,
  Bot,
  MessageSquareText,
  Mail,
  Database,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const stats = await computeStats();

  const statCards = [
    {
      label: "Total Submitted",
      value: stats.totalSubmitted.toLocaleString(),
      icon: ReceiptText,
      tint: "text-blue-600 bg-blue-50",
    },
    {
      label: "Total Amount",
      value: formatCurrency(stats.totalAmount),
      icon: BadgePercent,
      tint: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Pending Approval",
      value: stats.pendingApproval.toLocaleString(),
      icon: Clock3,
      tint: "text-amber-600 bg-amber-50",
    },
    {
      label: "Flagged for Review",
      value: stats.flagged.toLocaleString(),
      icon: ShieldCheck,
      tint: "text-red-600 bg-red-50",
    },
    {
      label: "Auto-Approval Rate",
      value: `${Math.round(stats.autoApprovedRate * 100)}%`,
      icon: Sparkles,
      tint: "text-violet-600 bg-violet-50",
    },
    {
      label: "Avg. AI Confidence",
      value: `${Math.round(stats.avgConfidence * 100)}%`,
      icon: Bot,
      tint: "text-cyan-600 bg-cyan-50",
    },
  ];

  const integrations = [
    { name: "Supabase", active: hasSupabase, icon: Database },
    { name: "Claude API", active: hasAnthropic, icon: Bot },
    { name: "Slack", active: hasSlack, icon: MessageSquareText },
    { name: "Resend Email", active: hasResend, icon: Mail },
  ];

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" /> Portfolio demo — AI-powered finance ops
        </div>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          AI Expense Report Processor
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Submit a receipt or a one-line description. Claude extracts vendor, amount, and
          category; a rules engine flags budget overruns, duplicates, and low-confidence
          extractions; and expenses route automatically to the right approval level.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button asChild size="lg">
            <Link href="/dashboard/submit">
              Submit an Expense <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/dashboard">View Dashboard</Link>
          </Button>
        </div>
      </section>

      {/* Stat cards */}
      <section>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {statCards.map((s) => (
            <Card key={s.label}>
              <CardContent className="flex items-center justify-between p-6">
                <div>
                  <p className="text-sm text-muted-foreground">{s.label}</p>
                  <p className="mt-1 text-3xl font-bold tracking-tight">{s.value}</p>
                </div>
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${s.tint}`}>
                  <s.icon className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Problem / Solution + Integration status */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>The problem</CardTitle>
            <CardDescription>Manual expense processing doesn't scale.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Finance teams spend hours re-typing receipt data, cross-checking budgets by hand,
              and chasing approvers over Slack and email. Mistakes and duplicate reimbursements
              slip through, and employees wait days for a decision on a ₱300 Grab ride.
            </p>
            <p>
              This demo shows an end-to-end pipeline: <strong>extraction</strong> (Claude reads
              the receipt), <strong>validation</strong> (a deterministic rules engine checks
              budget caps, duplicates, and AI confidence), and <strong>routing</strong>
              (auto-approve, or notify the right approval level with one-click decisions from
              the dashboard or Slack).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Integration status</CardTitle>
            <CardDescription>Live vs. mock, at a glance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {integrations.map((i) => (
              <div key={i.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <i.icon className="h-4 w-4 text-muted-foreground" />
                  {i.name}
                </span>
                <span
                  className={
                    i.active
                      ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700"
                      : "rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                  }
                >
                  {i.active ? "Live" : "Mock"}
                </span>
              </div>
            ))}
            <p className="pt-2 text-xs text-muted-foreground">
              Fill in <code className="rounded bg-muted px-1 py-0.5">.env.local</code> to switch
              any of these to Live — everything else keeps working in the meantime.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
