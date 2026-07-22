# CLAUDE.md — AI Expense Report Processor

Orientation doc for a Claude Code session picking this project back up cold.
Read this before touching anything, especially before "fixing" mock behavior
that is actually intentional.

## What this is

A portfolio-demo Next.js app: submit a receipt/expense description → Claude
extracts structured data (vendor, amount, category) → a deterministic rules
engine validates it (budget caps, duplicates, confidence) → the expense is
auto-approved or routed to a manager/director with one-click approve/reject
from a dashboard (and, if wired up, Slack).

**Core design decision:** every external integration (Supabase, Claude,
Slack, Resend) is wrapped so that when its env var is absent, the app
degrades to a deterministic mock/no-op instead of crashing. This means
`npm install && npm run dev` with **zero configuration** gives a fully
clickable end-to-end demo. That is the point of the project — do not "fix"
this into requiring real keys.

## Stack

- Next.js 14 (App Router, TypeScript, `next dev`/`next build` — no separate
  backend)
- Tailwind CSS + shadcn/ui-style components on Radix primitives
  (`components/ui/*`)
- `@supabase/supabase-js` — real client when configured, in-memory mock
  otherwise
- `@anthropic-ai/sdk` — real Claude call when `ANTHROPIC_API_KEY` set, mock
  extractor otherwise
- No test runner is configured (no Jest/Vitest/Playwright in package.json)

## Folder structure

```
app/
  page.tsx                      Landing page — stat cards, integration status (Live/Mock)
  layout.tsx                    Root layout, renders <Nav />
  dashboard/page.tsx            Expense table, client-side, filters by status/category/search
  dashboard/[id]/page.tsx       Expense detail: extracted fields, approve/reject, audit log
  dashboard/submit/page.tsx     Submission form → POST submit, then POST process
  api/
    expenses/route.ts                    GET  list (filterable by status/category)
    expenses/submit/route.ts             POST create expense (status: submitted)
    expenses/[id]/route.ts               GET  detail + audit log
    expenses/[id]/process/route.ts       POST run extraction + validation, route/auto-approve
    expenses/[id]/approve/route.ts       POST approve → also logs to ledger, notifies
    expenses/[id]/reject/route.ts        POST reject with reason, notifies
    slack/interactive/route.ts           POST Slack button click handler (approve/reject)
    stats/route.ts                       GET  aggregate stats for landing page

components/
  nav.tsx, status-badge.tsx     App-specific
  ui/*                          shadcn-style primitives (button, card, input, select, etc.)

lib/
  env.ts           Single source of truth for env vars + has* flags (hasSupabase,
                    hasAnthropic, hasSlack, hasResend). NOTHING here throws.
  db.ts            getDb() → real Supabase admin client if hasSupabase, else mockSupabase.
                    ALL API routes use this — never import supabase.ts or mock-db.ts directly.
  supabase.ts      Real supabase-js admin client factory (service role key).
  mock-db.ts       In-memory store implementing enough of the supabase-js query-builder
                    surface (eq/neq/gte/lte/order/limit/select/insert/update/single/
                    maybeSingle) that API routes run unmodified against it. Lives on
                    globalThis (see comment in file — needed because Next dev bundles
                    each route separately). Resets on server restart. Auto-seeds 42
                    PH-context demo expenses on first access via ensureSeeded().
  seed-data.ts     Shared generator for the 42 demo expenses + 7 budget rules. Used by
                    both mock-db.ts (in-memory) and scripts/seed.ts (real Supabase).
  claude.ts        extractExpenseData() — real Claude call if hasAnthropic, else
                    mockExtraction() (keyword-matches a short vendor list from PH
                    companies: Grab, Jollibee, Globe Telecom, Shell, SM Office Supplies,
                    Petron, Angkas, Mercury Drug — anything else becomes "Unknown Vendor"
                    with low confidence). This is intentionally simple, not a bug.
  validation.ts    validateExpense() — deterministic rules engine: over_budget,
                    duplicate_suspected, low_ai_confidence, missing_receipt flags;
                    computes requiresApprovalLevel (auto/manager/director).
  slack.ts         notifySlackApprovalNeeded/notifySlackDecision — real webhook POST if
                    hasSlack, else console.log.
  email.ts         sendDecisionEmail — real Resend POST if hasResend, else console.log.
  stats.ts         computeStats() — shared by landing page (server component) and
                    /api/stats.
  types.ts         All shared types (Expense, ExpenseStatus, ApprovalLevel,
                    ValidationFlag, ClaudeExtractionResult, BudgetRule, etc.)
  utils.ts         cn(), formatCurrency(), formatDate(), formatDateTime()

supabase/schema.sql  Full real-DB schema: expenses, expense_audit_log, budget_rules,
                      logged_expenses, indexes, RLS policies, default budget rules.
                      NOT yet run against any real Supabase project (see PLAN.md).

scripts/seed.ts       Seeds a REAL Supabase project with the same 42 demo expenses
                      (via seed-data.ts). Requires real env vars; a no-op without them.
```

## Where mock-vs-real logic lives (do not accidentally "fix" this)

Everything branches on the four `has*` flags in `lib/env.ts`:

| Flag | True when | False (mock) behavior |
|---|---|---|
| `hasSupabase` | `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` set | `lib/db.ts` returns `mockSupabase` (in-memory, `lib/mock-db.ts`) instead of a real client |
| `hasAnthropic` | `ANTHROPIC_API_KEY` set | `lib/claude.ts` returns `mockExtraction()` instead of calling the API |
| `hasSlack` | `SLACK_WEBHOOK_URL` set | `lib/slack.ts` logs to console instead of POSTing |
| `hasResend` | `RESEND_API_KEY` set | `lib/email.ts` logs to console instead of POSTing |

All four are independent — you can wire up Supabase alone, or Claude alone,
etc. `app/page.tsx` reads these flags directly to render the "Live"/"Mock"
integration-status card.

**If asked to "make X real" or "fix X so it actually sends":** that almost
always means "add the env var to `.env.local`", not "remove the mock
branch." The mock branches are the reason this repo is clonable and
demoable with zero setup — that's a deliberate portfolio-demo requirement,
not tech debt.

## How to run

```bash
npm install
npm run dev            # http://localhost:3000, zero config needed
```

Full demo flow with zero env vars: visit `/`, click "Submit an Expense",
fill name/email + a description (e.g. "Grab ride to BGC, 450 pesos"),
submit → it auto-runs extraction + validation → land on `/dashboard/[id]`
→ approve or reject (if pending_approval) → audit log updates.

## How to seed / reset data

- **Mock mode (default):** data is seeded automatically in-memory on first
  request (`ensureSeeded()` in `lib/mock-db.ts`). To reset, just restart
  `npm run dev` — the store lives in `globalThis` for the process lifetime
  only, nothing persists to disk.
- **Real Supabase:** run `supabase/schema.sql` in the SQL editor once, then
  `npm run seed` (`scripts/seed.ts`) to insert the same 42 PH-context demo
  expenses + budget rules into the real DB.

## How to test / verify

No automated test suite exists yet. Verification is manual + build-level:

```bash
npm run lint            # next lint — should be 0 errors/0 warnings
npm run build            # next build — should compile clean, generate all routes
npm run dev               # click through: landing → dashboard → submit → detail → approve/reject
```

Manual QA checklist (all confirmed working as of the last polish pass):
- Landing page stat cards + integration status render with mock data
- Dashboard table loads, status/category filters and search work
- Submit form validates required fields, runs submit → process, redirects to detail
- Detail page shows extracted fields, line items, audit log
- Approve → status becomes `logged` (auto-logs to ledger), audit log grows
- Reject → status becomes `rejected` with reason shown
- 404s correctly for unknown API ids; unknown dashboard detail ids render
  "Expense not found" client-side (200, not a crash)

Known non-bug quirk: seed data assigns some expenses `requires_approval_level:
"auto"` while leaving their status at `pending_approval` (seed data is
inserted directly, not run through the process/validate pipeline that would
normally reconcile these). Cosmetic only — approve/reject still work
correctly on those rows.

## What's NOT done yet

See `PLAN.md` for the full checklist. Short version:
- No real Supabase project created / schema not run anywhere real
- No real API keys configured anywhere (Anthropic, Slack, Resend) — by
  design, but needed for a "live" client demo
- Not deployed (no Vercel project yet)
- No screenshots or demo video
- README's "Case study" section is still a fill-in-the-blank template
- No automated tests (unit/integration/e2e) — everything so far has been
  verified manually via lint/build/manual click-through/curl
- Not yet added to victor's portfolio site
