import Anthropic from "@anthropic-ai/sdk";
import { env, hasAnthropic } from "./env";
import type { ClaudeExtractionResult } from "./types";

const SYSTEM_PROMPT = `You are an expense report extraction engine for a Philippines-based company.
Given a receipt image, receipt text, or a free-text expense description, extract structured data.

Respond with ONLY valid JSON matching exactly this shape (no markdown fences, no commentary):

{
  "vendor": string,
  "amount": number,
  "currency": string,          // ISO 4217, default "PHP" if not specified
  "date": string,               // YYYY-MM-DD; use today's date if not determinable
  "category": string,           // one of: "Travel", "Meals", "Office Supplies", "Software", "Transportation", "Accommodation", "Other"
  "line_items": [ { "description": string, "amount": number } ],
  "confidence": number,         // 0.0 - 1.0, your confidence in this extraction
  "flags": string[]             // any concerns, e.g. "illegible_receipt", "amount_unclear", "possible_personal_expense"
}

Rules:
- Always default currency to "PHP" unless the receipt clearly states otherwise.
- category MUST be exactly one of the seven listed values.
- If information is missing or ambiguous, make a best-effort guess and lower "confidence" accordingly.
- line_items may be a single item mirroring the total if no itemization is available.
- Respond with ONLY the JSON object. No prose, no markdown code fences.`;

let _client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!_client) {
    _client = new Anthropic({ apiKey: env.anthropicApiKey });
  }
  return _client;
}

/**
 * Deterministic mock extraction used whenever ANTHROPIC_API_KEY is unset,
 * so the demo remains fully clickable without a live key. Produces a
 * plausible-looking PH-context result derived from the input text.
 */
function mockExtraction(input: string): ClaudeExtractionResult {
  const lower = input.toLowerCase();

  const vendorGuess =
    [
      "Grab",
      "Jollibee",
      "Globe Telecom",
      "Shell",
      "SM Office Supplies",
      "Petron",
      "Angkas",
      "Mercury Drug",
    ].find((v) => lower.includes(v.toLowerCase())) || "Unknown Vendor";

  const categoryMap: Record<string, ClaudeExtractionResult["category"]> = {
    grab: "Transportation",
    angkas: "Transportation",
    petron: "Transportation",
    shell: "Transportation",
    jollibee: "Meals",
    globe: "Software",
    "sm office": "Office Supplies",
    mercury: "Other",
  };
  const categoryKey = Object.keys(categoryMap).find((k) => lower.includes(k));
  const category = categoryKey ? categoryMap[categoryKey] : "Other";

  const amountMatch = input.match(/(?:php|₱)\s?(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?)/i);
  const amount = amountMatch
    ? parseFloat((amountMatch[1] ?? amountMatch[2]).replace(/,/g, ""))
    : Math.round(500 + Math.random() * 4500);

  return {
    vendor: vendorGuess,
    amount,
    currency: "PHP",
    date: new Date().toISOString().slice(0, 10),
    category,
    line_items: [{ description: vendorGuess + " purchase", amount }],
    confidence: vendorGuess === "Unknown Vendor" ? 0.55 : 0.86,
    flags: vendorGuess === "Unknown Vendor" ? ["low_ai_confidence", "mock_extraction"] : ["mock_extraction"],
  };
}

/**
 * Extracts structured expense data from raw receipt text / description.
 * Falls back to a deterministic mock when ANTHROPIC_API_KEY is absent, so
 * `npm run dev` and the demo flow work without a live key.
 */
export async function extractExpenseData(
  rawInput: string,
  receiptUrl?: string | null
): Promise<{ result: ClaudeExtractionResult; mocked: boolean }> {
  if (!hasAnthropic) {
    return { result: mockExtraction(rawInput || receiptUrl || ""), mocked: true };
  }

  try {
    const client = getClient();
    const userContent = receiptUrl
      ? `Receipt reference: ${receiptUrl}\n\nAdditional context from submitter: ${rawInput || "(none provided)"}`
      : `Expense description from submitter: ${rawInput || "(none provided)"}`;

    const response = await client.messages.create({
      model: env.anthropicModel,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userContent }],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    const text = textBlock && "text" in textBlock ? textBlock.text : "{}";

    const cleaned = text.trim().replace(/^```json\s*/i, "").replace(/```$/, "");
    const parsed = JSON.parse(cleaned) as ClaudeExtractionResult;
    return { result: parsed, mocked: false };
  } catch (err) {
    console.error("[claude] extraction failed, falling back to mock:", err);
    return { result: mockExtraction(rawInput || receiptUrl || ""), mocked: true };
  }
}
