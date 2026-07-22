# AI Expense Report Processor

A portfolio demo of an AI-powered expense report pipeline: submit a receipt or a
one-line description, Claude extracts structured data, a deterministic rules
engine validates it against budgets/duplicates/confidence, and expenses route
to the right approval level — with one-click approve/reject from a dashboard
(and, when wired up, from Slack).

## Problem / Solution

**Problem.** Manual expense processing doesn't scale: finance teams re-type
receipt data by hand, budget checks are inconsistent, duplicate reimbursements
slip through, and employees wait days for a decision on a ₱300 Grab ride.

**Solution.** An end-to-end pipeline with three explicit stages:

1. **Extraction** — Claude reads the receipt/description and returns
   structured JSON (vendor, amount, category, line items, confidence).
2. **Validation** — a deterministic rules engine (not an LLM) checks the
   extraction against category budget caps, recent duplicate submissions, and
   AI confidence, and computes an approval-level flag.
3. **Routing** — low-risk expenses under the auto-approve threshold are
   approved automatically; everything else is routed to a manager or
   director, with a Slack notification and a one-click approve/reject UI.

## Honest note on integrations

This is a **portfolio demo**. It ships with real integration code for
Claude, Slack, and Resend — but **no live credentials**. Each integration is
wrapped so that when its env var is missing, it **no-ops or returns a
deterministic mock** instead of crashing:

| Integration | Env var(s) | Behavior when unset |
|---|---|---|
| Claude extraction | `ANTHROPIC_API_KEY` | Falls back to a deterministic mock extractor (`lib/claude.ts`) so submission → processing still works end-to-end. |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Falls back to an in-memory store pre-seeded with 42 demo expenses (`lib/mock-db.ts`). Resets on server restart. |
| Slack | `SLACK_WEBHOOK_URL` | Logs the would-be message to the server console instead of posting. |
| Resend (email) | `RESEND_API_KEY` | Logs the would-be email to the server console instead of sending. |

**Run `npm run dev` with zero env vars configured and the whole app works** —
dashboard, submission, AI extraction (mocked), approvals, and notifications
(logged, not sent). Supply real keys in `.env.local` to flip any one of these
to "live" independently; the demo-runner supplies whichever keys they want to
exercise.

## Stack

- Next.js 14 (App Router, TypeScript)
- Supabase (`@supabase/supabase-js`) — Postgres + RLS
- Tailwind CSS + shadcn/ui-style components (Radix primitives)
- Claude API (`@anthropic-ai/sdk`) — model configurable via `ANTHROPIC_MODEL`

## Setup

```bash
npm install
cp .env.example .env.local
# fill in whichever keys you want live — all are optional for a mock-mode demo
npm run dev
```

Open http://localhost:3000.

### Wiring up Supabase (optional, for persistence)

1. Create a project at [supabase.com](https://supabase.com).
2. Run `supabase/schema.sql` in the SQL editor (creates tables, indexes,
   RLS policies, and default budget rules).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
   `SUPABASE_SERVICE_ROLE_KEY` to `.env.local`.
4. Seed realistic demo data: `npm run seed` (inserts the same 42 PH-context
   expenses the in-memory mock uses, via `scripts/seed.ts`).

### Wiring up Claude (optional, for real extraction)

Add `ANTHROPIC_API_KEY` to `.env.local`. Model defaults to `claude-opus-4-8`;
override with `ANTHROPIC_MODEL` if needed.

### Wiring up Slack (optional)

Create an [incoming webhook](https://api.slack.com/messaging/webhooks) and
set `SLACK_WEBHOOK_URL`. For the interactive approve/reject buttons
(`POST /api/slack/interactive`), also set `SLACK_SIGNING_SECRET` and point a
Slack app's Interactivity request URL at that endpoint.

### Wiring up Resend (optional)

Add `RESEND_API_KEY` and `EMAIL_FROM` (a verified sender) to `.env.local`.

## Architecture

```
app/
  page.tsx                          Landing page — stat cards, integration status
  dashboard/page.tsx                Expense table with status/category filters
  dashboard/[id]/page.tsx           Expense detail — extracted data, approve/reject, audit log
  dashboard/submit/page.tsx         Submission form (receipt URL and/or free text)
  api/
    expenses/submit                 POST — create an expense (status: submitted)
    expenses/[id]/process           POST — run Claude extraction + validation engine, route
    expenses/                       GET  — list expenses (filterable by status/category)
    expenses/[id]                   GET  — expense detail + audit log
    expenses/[id]/approve           POST — approve (and auto-log to ledger)
    expenses/[id]/reject            POST — reject with a reason
    stats                           GET  — aggregate stats for the landing page
    slack/interactive               POST — Slack button click handler (approve/reject)

lib/
  claude.ts        Claude extraction call + system prompt + mock fallback
  validation.ts     Rules engine: budget caps, duplicate detection, approval routing
  db.ts / supabase.ts / mock-db.ts   Supabase client, in-memory fallback, unified getDb()
  seed-data.ts      Shared PH-context seed generator (used by mock-db and scripts/seed.ts)
  slack.ts / email.ts   Notification wrappers with no-op fallback
  stats.ts          Aggregate stats computation (shared by landing page and /api/stats)

supabase/schema.sql  Full DB schema: expenses, expense_audit_log, budget_rules, logged_expenses
scripts/seed.ts       Seeds a real Supabase project with the same demo data
```

### Validation rules (`lib/validation.ts`)

- **`over_budget`** — this category's spend so far this month (including the
  current expense) exceeds its `monthly_cap`.
- **`duplicate_suspected`** — same submitter + vendor + amount within a
  ±7-day window of an existing non-rejected expense.
- **`low_ai_confidence`** — Claude's extraction confidence is below 0.7;
  forces at least manager-level review regardless of amount.
- **`missing_receipt`** — no receipt URL was provided.
- **Approval routing** — `amount > manager_approval_threshold` → director;
  `amount > auto_approve_threshold` → manager; else → auto-approved
  immediately (unless another flag is present).

## Case study (fill in after using this in a portfolio)

> **Problem:** _[1-2 sentences on the business problem this solves]_
>
> **Approach:** _[Why an LLM extraction + deterministic validation split,
> rather than an end-to-end LLM decision — e.g. auditability, cost, and
> predictable budget-rule enforcement]_
>
> **Stack decisions:** _[Why Next.js App Router / Supabase / Claude — e.g.
> server-rendered stats page, RLS-backed read access, model swap via env var]_
>
> **What I'd do differently at scale:** _[e.g. real OCR/vision receipt
> upload instead of URL references, queue-based processing instead of
> synchronous extraction, per-tenant budget rules, Slack signature
> verification enforced in production]_
>
> **Metrics (if deployed):** _[e.g. average time-to-approval before/after,
> % auto-approved, duplicate expenses caught]_

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | Lint |
| `npm run seed` | Seed a real Supabase project with demo data (requires env vars) |
