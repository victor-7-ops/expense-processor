import { randomUUID } from "crypto";
import type { ApprovalLevel, Expense, ExpenseCategory, ExpenseStatus, ValidationFlag } from "./types";

export const SEED_BUDGET_RULES: {
  category: ExpenseCategory;
  monthly_cap: number;
  auto_approve_threshold: number;
  manager_approval_threshold: number;
}[] = [
  { category: "Travel", monthly_cap: 150000, auto_approve_threshold: 5000, manager_approval_threshold: 20000 },
  { category: "Meals", monthly_cap: 60000, auto_approve_threshold: 3000, manager_approval_threshold: 15000 },
  { category: "Office Supplies", monthly_cap: 40000, auto_approve_threshold: 5000, manager_approval_threshold: 20000 },
  { category: "Software", monthly_cap: 80000, auto_approve_threshold: 5000, manager_approval_threshold: 25000 },
  { category: "Transportation", monthly_cap: 50000, auto_approve_threshold: 2000, manager_approval_threshold: 10000 },
  { category: "Accommodation", monthly_cap: 120000, auto_approve_threshold: 5000, manager_approval_threshold: 30000 },
  { category: "Other", monthly_cap: 30000, auto_approve_threshold: 3000, manager_approval_threshold: 15000 },
];

const SUBMITTERS = [
  { name: "Maria Santos", email: "maria.santos@company.ph" },
  { name: "Juan Dela Cruz", email: "juan.delacruz@company.ph" },
  { name: "Angela Reyes", email: "angela.reyes@company.ph" },
  { name: "Miguel Torres", email: "miguel.torres@company.ph" },
  { name: "Carla Villanueva", email: "carla.villanueva@company.ph" },
  { name: "Paolo Mendoza", email: "paolo.mendoza@company.ph" },
  { name: "Bea Fernandez", email: "bea.fernandez@company.ph" },
];

interface SeedTemplate {
  vendor: string;
  category: ExpenseCategory;
  minAmount: number;
  maxAmount: number;
  description: string;
}

const TEMPLATES: SeedTemplate[] = [
  { vendor: "Grab", category: "Transportation", minAmount: 150, maxAmount: 850, description: "Grab ride to client meeting" },
  { vendor: "Angkas", category: "Transportation", minAmount: 80, maxAmount: 300, description: "Angkas motorcycle ride" },
  { vendor: "Shell", category: "Transportation", minAmount: 1500, maxAmount: 4000, description: "Fuel for company vehicle" },
  { vendor: "Petron", category: "Transportation", minAmount: 1200, maxAmount: 3500, description: "Fuel top-up" },
  { vendor: "Jollibee", category: "Meals", minAmount: 250, maxAmount: 1200, description: "Team lunch meeting" },
  { vendor: "Starbucks", category: "Meals", minAmount: 150, maxAmount: 900, description: "Client coffee meeting" },
  { vendor: "Max's Restaurant", category: "Meals", minAmount: 1500, maxAmount: 6000, description: "Client dinner" },
  { vendor: "Globe Telecom", category: "Software", minAmount: 1499, maxAmount: 4999, description: "Monthly postpaid + data plan" },
  { vendor: "PLDT Home", category: "Software", minAmount: 2000, maxAmount: 3500, description: "Home office internet" },
  { vendor: "Adobe", category: "Software", minAmount: 1200, maxAmount: 3000, description: "Creative Cloud subscription" },
  { vendor: "Microsoft 365", category: "Software", minAmount: 1500, maxAmount: 3200, description: "Office 365 business license" },
  { vendor: "SM Office Supplies", category: "Office Supplies", minAmount: 500, maxAmount: 5500, description: "Printer paper, ink, folders" },
  { vendor: "National Bookstore", category: "Office Supplies", minAmount: 300, maxAmount: 2500, description: "Office stationery" },
  { vendor: "Cebu Pacific", category: "Travel", minAmount: 3500, maxAmount: 12000, description: "Domestic flight for client visit" },
  { vendor: "Philippine Airlines", category: "Travel", minAmount: 5000, maxAmount: 18000, description: "Flight for conference" },
  { vendor: "Grab (Airport Transfer)", category: "Travel", minAmount: 800, maxAmount: 2000, description: "Airport transfer" },
  { vendor: "Marriott Hotel Manila", category: "Accommodation", minAmount: 6000, maxAmount: 15000, description: "Hotel stay for business trip" },
  { vendor: "Seda Hotels", category: "Accommodation", minAmount: 4500, maxAmount: 11000, description: "Conference accommodation" },
  { vendor: "Red Planet Hotel", category: "Accommodation", minAmount: 2500, maxAmount: 5500, description: "Overnight stay, site visit" },
  { vendor: "Mercury Drug", category: "Other", minAmount: 200, maxAmount: 1500, description: "First aid / office supplies" },
  { vendor: "Meralco", category: "Other", minAmount: 3000, maxAmount: 8000, description: "Co-working space utility share" },
];

function pick<T>(arr: T[], seedIdx: number): T {
  return arr[seedIdx % arr.length];
}

function amountFor(t: SeedTemplate, seedIdx: number): number {
  const span = t.maxAmount - t.minAmount;
  // deterministic pseudo-random spread across the seed set
  const frac = ((seedIdx * 37) % 100) / 100;
  return Math.round((t.minAmount + span * frac) / 5) * 5;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function dateOnlyDaysAgo(n: number): string {
  return daysAgo(n).slice(0, 10);
}

/**
 * Builds ~42 realistic, PH-context seed expenses spanning every status,
 * with a few intentionally flagged (over_budget / duplicate_suspected) for
 * demo purposes.
 */
export function buildSeedExpenses(): Expense[] {
  const expenses: Expense[] = [];
  const now = new Date().toISOString();

  const count = 42;
  for (let i = 0; i < count; i++) {
    const template = pick(TEMPLATES, i);
    const submitter = pick(SUBMITTERS, i + 2);
    const amount = amountFor(template, i);
    const ageDays = 1 + (i % 28);
    const confidence = 0.72 + ((i * 13) % 28) / 100; // 0.72–0.99

    let status: ExpenseStatus;
    let approvalLevel: ApprovalLevel;
    const flags: ValidationFlag[] = [];

    if (amount > 25000) approvalLevel = "director";
    else if (amount > 5000) approvalLevel = "manager";
    else approvalLevel = "auto";

    // distribute statuses across the seed set
    const bucket = i % 10;
    if (bucket <= 3) status = "approved";
    else if (bucket <= 5) status = "logged";
    else if (bucket <= 7) status = "pending_approval";
    else if (bucket === 8) status = "ai_processed";
    else status = "rejected";

    // sprinkle in flags for demo purposes (2-3 flagged records)
    if (i === 7) {
      flags.push("over_budget");
      status = "pending_approval";
      approvalLevel = "manager";
    }
    if (i === 15) {
      flags.push("duplicate_suspected");
      status = "pending_approval";
      approvalLevel = "manager";
    }
    if (i === 23) {
      flags.push("over_budget", "low_ai_confidence");
      status = "pending_approval";
      approvalLevel = "director";
    }
    if (confidence < 0.75) flags.push("low_ai_confidence");

    const id = randomUUID();
    const createdAt = daysAgo(ageDays);
    const isApproved = status === "approved" || status === "logged";
    const isRejected = status === "rejected";

    expenses.push({
      id,
      submitter_name: submitter.name,
      submitter_email: submitter.email,
      receipt_url: i % 6 === 0 ? null : `https://receipts.example.com/${id}.jpg`,
      raw_input: `${template.description} — ${template.vendor}`,

      ai_vendor: template.vendor,
      ai_amount: amount,
      ai_currency: "PHP",
      ai_date: dateOnlyDaysAgo(ageDays),
      ai_category: template.category,
      ai_confidence_score: Math.round(confidence * 100) / 100,
      ai_raw_response: {
        vendor: template.vendor,
        amount,
        currency: "PHP",
        date: dateOnlyDaysAgo(ageDays),
        category: template.category,
        line_items: [{ description: template.description, amount }],
        confidence: Math.round(confidence * 100) / 100,
        flags: [],
      },

      validation_flags: flags,
      requires_approval_level: approvalLevel,

      status,
      approved_by: isApproved ? "Angela Reyes (Manager)" : null,
      approved_at: isApproved ? daysAgo(Math.max(0, ageDays - 1)) : null,
      rejection_reason: isRejected ? "Missing itemized receipt; please resubmit with full breakdown." : null,

      created_at: createdAt,
      updated_at: createdAt,
    });
  }

  return expenses;
}
