/**
 * Seeds a real Supabase project with the same 42 realistic PH-context
 * demo expenses used by the in-memory mock DB. Requires
 * NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local, and
 * assumes supabase/schema.sql has already been run.
 *
 * Usage: npm run seed
 */
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { buildSeedExpenses, SEED_BUDGET_RULES } from "../lib/seed-data";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in your environment.\n" +
        "Copy .env.example to .env.local and fill in your Supabase credentials first."
    );
    process.exit(1);
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });

  console.log("Upserting budget rules...");
  const { error: rulesError } = await supabase
    .from("budget_rules")
    .upsert(SEED_BUDGET_RULES, { onConflict: "category" });
  if (rulesError) throw rulesError;

  console.log("Inserting seed expenses...");
  const expenses = buildSeedExpenses();

  // Insert in chunks to stay well under any request size limits.
  const CHUNK = 10;
  for (let i = 0; i < expenses.length; i += CHUNK) {
    const chunk = expenses.slice(i, i + CHUNK);
    const { error } = await supabase.from("expenses").insert(chunk);
    if (error) throw error;
    console.log(`  inserted ${Math.min(i + CHUNK, expenses.length)}/${expenses.length}`);
  }

  console.log("Inserting audit log entries...");
  const auditEntries = expenses.map((e) => ({
    expense_id: e.id,
    action: "submitted",
    actor: e.submitter_email,
    details: {},
    created_at: e.created_at,
  }));
  for (let i = 0; i < auditEntries.length; i += CHUNK) {
    const chunk = auditEntries.slice(i, i + CHUNK);
    const { error } = await supabase.from("expense_audit_log").insert(chunk);
    if (error) throw error;
  }

  console.log(`\nDone. Seeded ${expenses.length} expenses.`);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
