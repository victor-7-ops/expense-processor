# PLAN.md — Path to fully deployed, client-ready

Checklist to take this from "portfolio demo in mock mode" to a live,
deployed, shareable case study. Ordered roughly by dependency.

## Done

- [x] Core app built: landing page, dashboard (filters + search), submit
      flow, detail page with approve/reject, audit log
- [x] Full mock-mode fallback for Supabase, Claude, Slack, Resend — app
      is 100% demoable with zero env vars
- [x] `supabase/schema.sql` written (tables, indexes, RLS policies, default
      budget rules) — not yet run against a real project
- [x] `scripts/seed.ts` written to seed a real Supabase project with the
      same 42 PH-context demo expenses
- [x] Deterministic mock Claude extractor + validation rules engine
      (budget caps, duplicate detection, confidence routing)
- [x] Slack + Resend integration code written (webhook POST / Resend
      API POST), no-op when env vars unset
- [x] `README.md` with problem/solution, architecture, setup instructions
- [x] Manual QA pass across all pages and flows (landing, dashboard,
      submit, detail, approve, reject, filters, 404 handling)
- [x] `npm run lint` clean (0 errors/warnings), `npm run build` clean
- [x] Pushed to GitHub: https://github.com/victor-7-ops/expense-processor
- [x] `CLAUDE.md` added for future session context

## Open — infra

- [ ] Create a real Supabase project at supabase.com
- [ ] Run `supabase/schema.sql` in the Supabase SQL editor
- [ ] Copy `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
      `SUPABASE_SERVICE_ROLE_KEY` into `.env.local` (and later, Vercel env vars)
- [ ] Run `npm run seed` against the real project to load demo data
- [ ] Get an `ANTHROPIC_API_KEY` (console.anthropic.com) and decide whether
      the live/deployed demo should use real Claude calls or stay mocked
      (cost/rate-limit tradeoff for a public demo — consider a request
      cap or a "regenerate" rate limit if going live)
- [ ] (Optional) Create a Slack incoming webhook + app for the interactive
      approve/reject buttons; set `SLACK_SIGNING_SECRET` and enforce
      signature verification in `app/api/slack/interactive/route.ts`
      before exposing it publicly (currently just logs a warning and
      skips verification when unset)
- [ ] (Optional) Get a Resend API key + verified sending domain for real
      decision emails

## Open — deployment

- [ ] Create a Vercel project, link this repo
- [ ] Set env vars in Vercel (whichever subset of the above you want live)
- [ ] Deploy, confirm production build works end-to-end against the real
      Supabase project (submit → process → approve/reject → audit log)
- [ ] Point a custom subdomain or use the Vercel-provided URL

## Open — content for the portfolio

- [ ] Record a short demo video (submit → AI extraction → flag → approve)
- [ ] Take screenshots: landing page, dashboard with filters, detail page
      with flags, approve/reject in action
- [ ] Fill in the "Case study" section of `README.md`:
  - Problem (1-2 sentences)
  - Why LLM extraction + deterministic validation split (not end-to-end
    LLM decisioning) — auditability, cost, predictable budget enforcement
  - Stack decisions (Next.js App Router, Supabase RLS, Claude model
    swap via env var)
  - What you'd do differently at scale (real OCR/vision receipt upload,
    queue-based async processing instead of synchronous extraction,
    per-tenant budget rules, enforced Slack signature verification)
  - Metrics if deployed with real usage (time-to-approval, % auto-approved,
    duplicates caught)
- [ ] Add the project (with screenshots/video + link) to the portfolio site

## Nice-to-haves (not blocking a client-ready state)

- [ ] Automated tests (at minimum: validation.ts rules engine unit tests —
      it's pure and easy to test; API route integration tests against
      mock-db)
- [ ] Real receipt image upload + Claude vision extraction instead of
      URL-only receipt references
- [ ] Pagination on the dashboard table (currently loads all expenses —
      fine at demo scale, not at real scale)
- [ ] Auth (currently there is no login — anyone with the URL can approve/
      reject; fine for a portfolio demo, not for a real deployment)
