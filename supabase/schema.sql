-- ============================================================================
-- AI Expense Report Processor — Database Schema
-- Run this in the Supabase SQL editor (or `supabase db push`) on a fresh
-- project. Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE throughout.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ── expenses ────────────────────────────────────────────────────────────
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),

  -- submission
  submitter_name  text not null,
  submitter_email text not null,
  receipt_url     text,
  raw_input       text, -- freeform text description submitted alongside/instead of a receipt image

  -- AI extraction results (populated by /api/expenses/[id]/process)
  ai_vendor            text,
  ai_amount            decimal(10, 2),
  ai_currency          text default 'PHP',
  ai_date              date,
  ai_category          text,
  ai_confidence_score  decimal(3, 2), -- 0.00 - 1.00
  ai_raw_response      jsonb,

  -- validation engine output
  validation_flags        jsonb default '[]'::jsonb, -- e.g. ["over_budget", "duplicate_suspected"]
  requires_approval_level text, -- 'auto' | 'manager' | 'director'

  -- workflow state
  status text not null default 'submitted'
    check (status in (
      'submitted', 'ai_processed', 'pending_approval',
      'approved', 'rejected', 'logged'
    )),

  approved_by      text,
  approved_at      timestamptz,
  rejection_reason text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expenses_status on expenses (status);
create index if not exists idx_expenses_submitter_email on expenses (submitter_email);
create index if not exists idx_expenses_ai_category on expenses (ai_category);
create index if not exists idx_expenses_created_at on expenses (created_at desc);
-- speeds up the duplicate-detection window scan (same vendor+amount within 7 days)
create index if not exists idx_expenses_dupe_lookup on expenses (ai_vendor, ai_amount, ai_date);

-- keep updated_at current
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_expenses_updated_at on expenses;
create trigger trg_expenses_updated_at
  before update on expenses
  for each row execute function set_updated_at();

-- ── expense_audit_log ───────────────────────────────────────────────────
create table if not exists expense_audit_log (
  id          uuid primary key default gen_random_uuid(),
  expense_id  uuid not null references expenses(id) on delete cascade,
  action      text not null, -- e.g. 'submitted' | 'ai_processed' | 'approved' | 'rejected' | 'logged'
  actor       text not null, -- email or 'system' / 'ai'
  details     jsonb default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_audit_log_expense_id on expense_audit_log (expense_id);
create index if not exists idx_audit_log_created_at on expense_audit_log (created_at desc);

-- ── budget_rules ────────────────────────────────────────────────────────
create table if not exists budget_rules (
  id                          uuid primary key default gen_random_uuid(),
  category                    text not null unique,
  monthly_cap                 decimal(10, 2) not null,
  auto_approve_threshold      decimal(10, 2) not null default 5000,
  manager_approval_threshold  decimal(10, 2) not null default 20000,
  created_at                  timestamptz not null default now()
);

-- ── logged_expenses ─────────────────────────────────────────────────────
-- Final ledger entries created once an approved expense is "logged" to the
-- books (i.e. exported to the accounting system).
create table if not exists logged_expenses (
  id              uuid primary key default gen_random_uuid(),
  expense_id      uuid not null references expenses(id) on delete cascade,
  logged_amount   decimal(10, 2) not null,
  logged_category text not null,
  logged_at       timestamptz not null default now()
);

create index if not exists idx_logged_expenses_expense_id on logged_expenses (expense_id);

-- ── seed default budget rules (PH-context categories) ──────────────────
insert into budget_rules (category, monthly_cap, auto_approve_threshold, manager_approval_threshold)
values
  ('Travel',            150000, 5000, 20000),
  ('Meals',              60000, 3000, 15000),
  ('Office Supplies',    40000, 5000, 20000),
  ('Software',           80000, 5000, 25000),
  ('Transportation',     50000, 2000, 10000),
  ('Accommodation',     120000, 5000, 30000),
  ('Other',              30000, 3000, 15000)
on conflict (category) do nothing;

-- ── row level security ──────────────────────────────────────────────────
-- This demo uses the service-role key server-side for all writes, and the
-- anon key client-side for read-only dashboard queries. Adjust policies
-- before wiring real auth/multi-tenant access control.
alter table expenses enable row level security;
alter table expense_audit_log enable row level security;
alter table budget_rules enable row level security;
alter table logged_expenses enable row level security;

drop policy if exists "public read expenses" on expenses;
create policy "public read expenses" on expenses for select using (true);

drop policy if exists "public read audit log" on expense_audit_log;
create policy "public read audit log" on expense_audit_log for select using (true);

drop policy if exists "public read budget rules" on budget_rules;
create policy "public read budget rules" on budget_rules for select using (true);

drop policy if exists "public read logged expenses" on logged_expenses;
create policy "public read logged expenses" on logged_expenses for select using (true);

-- Writes are performed via the service-role key from API routes, which
-- bypasses RLS by design — no insert/update/delete policies are defined
-- for the anon role.
