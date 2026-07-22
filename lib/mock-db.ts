/**
 * In-memory fallback "database" used whenever Supabase env vars are absent
 * (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY unset). Implements
 * just enough of the supabase-js query-builder surface for this app's API
 * routes to run unmodified, so `npm run dev` is fully demoable with zero
 * external services configured.
 *
 * Data resets on server restart — this is a demo convenience, not a
 * persistence layer.
 */
import { randomUUID } from "crypto";
import type {
  Expense,
  ExpenseAuditLogEntry,
  BudgetRule,
  LoggedExpense,
} from "./types";
import { buildSeedExpenses, SEED_BUDGET_RULES } from "./seed-data";

interface Tables {
  expenses: Expense[];
  expense_audit_log: ExpenseAuditLogEntry[];
  budget_rules: BudgetRule[];
  logged_expenses: LoggedExpense[];
}

// Next.js dev mode compiles each API route into its own webpack bundle, so
// a plain module-scope variable does NOT reliably stay shared across
// routes (submit / process / approve would each see their own copy).
// globalThis IS shared across all bundles within the same Node process, so
// we park the store there — the same pattern used for singleton DB clients
// in Next.js apps (e.g. the common Prisma-client-on-globalThis trick).
const GLOBAL_KEY = "__expenseProcessorMockDb__";

type GlobalWithStore = typeof globalThis & { [GLOBAL_KEY]?: { store: Tables; seeded: boolean } };

const g = globalThis as GlobalWithStore;
if (!g[GLOBAL_KEY]) {
  g[GLOBAL_KEY] = {
    store: { expenses: [], expense_audit_log: [], budget_rules: [], logged_expenses: [] },
    seeded: false,
  };
}
const state = g[GLOBAL_KEY]!;
const store: Tables = state.store;

function ensureSeeded() {
  if (state.seeded) return;
  state.seeded = true;
  store.budget_rules = SEED_BUDGET_RULES.map((r) => ({
    id: randomUUID(),
    created_at: new Date().toISOString(),
    ...r,
  }));
  store.expenses = buildSeedExpenses();
  store.expense_audit_log = store.expenses.map((e) => ({
    id: randomUUID(),
    expense_id: e.id,
    action: "submitted",
    actor: e.submitter_email,
    details: {},
    created_at: e.created_at,
  }));
}

type Row = Record<string, unknown>;

type Filter = { col: string; op: "eq" | "neq" | "gte" | "lte"; val: unknown };

class QueryBuilder<T> {
  private filters: Filter[] = [];
  private orderCol: string | null = null;
  private orderAsc = true;
  private limitN: number | null = null;

  constructor(private table: keyof Tables) {
    ensureSeeded();
  }

  private rows(): T[] {
    return store[this.table] as unknown as T[];
  }

  eq(col: string, val: unknown) {
    this.filters.push({ col, op: "eq", val });
    return this;
  }
  neq(col: string, val: unknown) {
    this.filters.push({ col, op: "neq", val });
    return this;
  }
  gte(col: string, val: unknown) {
    this.filters.push({ col, op: "gte", val });
    return this;
  }
  lte(col: string, val: unknown) {
    this.filters.push({ col, op: "lte", val });
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderCol = col;
    this.orderAsc = opts?.ascending ?? true;
    return this;
  }
  limit(n: number) {
    this.limitN = n;
    return this;
  }

  select(_cols?: string) {
    return this;
  }

  private applyFilters(rows: T[]): T[] {
    return rows.filter((row) =>
      this.filters.every((f) => {
        const rowVal = (row as Row)[f.col];
        switch (f.op) {
          case "eq":
            return rowVal === f.val;
          case "neq":
            return rowVal !== f.val;
          case "gte":
            return String(rowVal ?? "") >= String(f.val ?? "");
          case "lte":
            return String(rowVal ?? "") <= String(f.val ?? "");
          default:
            return true;
        }
      })
    );
  }

  private materialize(): T[] {
    let rows = this.applyFilters(this.rows());
    if (this.orderCol) {
      const col = this.orderCol;
      rows = [...rows].sort((a, b) => {
        const av = String((a as Row)[col] ?? "");
        const bv = String((b as Row)[col] ?? "");
        return this.orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    if (this.limitN !== null) rows = rows.slice(0, this.limitN);
    return rows;
  }

  // Thenable so `await builder` works like the real supabase-js builder.
  then<TResult1 = { data: T[]; error: null }, TResult2 = never>(
    onfulfilled?: ((value: { data: T[]; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve({ data: this.materialize(), error: null }).then(onfulfilled, onrejected);
  }

  async maybeSingle(): Promise<{ data: T | null; error: null }> {
    const rows = this.materialize();
    return { data: rows[0] ?? null, error: null };
  }

  async single(): Promise<{ data: T | null; error: T extends never ? null : null }> {
    const rows = this.materialize();
    return { data: rows[0] ?? null, error: null } as { data: T | null; error: null };
  }

  insert(values: Partial<T> | Partial<T>[]) {
    const list = Array.isArray(values) ? values : [values];
    const inserted: T[] = list.map((v) => {
      const row = {
        id: randomUUID(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...v,
      } as unknown as T;
      (this.rows() as T[]).push(row);
      return row;
    });
    return {
      select: () => ({
        single: async () => ({ data: inserted[0] ?? null, error: null }),
        maybeSingle: async () => ({ data: inserted[0] ?? null, error: null }),
        then: (resolve: (v: { data: T[]; error: null }) => unknown) =>
          Promise.resolve(resolve({ data: inserted, error: null })),
      }),
    };
  }

  update(values: Partial<T>) {
    const applyUpdate = () => {
      const rows = this.applyFilters(this.rows());
      rows.forEach((row) => Object.assign(row as Row, values, { updated_at: new Date().toISOString() }));
      return rows;
    };
    return {
      eq: (col: string, val: unknown) => {
        this.filters.push({ col, op: "eq", val });
        return {
          select: () => ({
            single: async () => {
              const rows = applyUpdate();
              return { data: rows[0] ?? null, error: null };
            },
            maybeSingle: async () => {
              const rows = applyUpdate();
              return { data: rows[0] ?? null, error: null };
            },
          }),
          then: (resolve: (v: { data: T[]; error: null }) => unknown) =>
            Promise.resolve(resolve({ data: applyUpdate(), error: null })),
        };
      },
    };
  }
}

export const mockSupabase = {
  from<K extends keyof Tables>(table: K) {
    return new QueryBuilder<Tables[K][number]>(table);
  },
};

export function getMockCounts() {
  ensureSeeded();
  return {
    expenses: store.expenses.length,
    audit: store.expense_audit_log.length,
  };
}
