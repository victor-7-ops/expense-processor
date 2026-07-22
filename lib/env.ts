/**
 * Central place to read env vars and know which integrations are "live"
 * vs. running in mock/no-op mode. Nothing here throws — every consumer
 * checks the corresponding `has*` flag and degrades gracefully.
 */

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",

  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL || "claude-opus-4-8",

  slackWebhookUrl: process.env.SLACK_WEBHOOK_URL ?? "",
  slackSigningSecret: process.env.SLACK_SIGNING_SECRET ?? "",

  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM || "expenses@yourcompany.com",

  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
};

export const hasSupabase = Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
export const hasAnthropic = Boolean(env.anthropicApiKey);
export const hasSlack = Boolean(env.slackWebhookUrl);
export const hasResend = Boolean(env.resendApiKey);
