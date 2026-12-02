import { z } from 'zod';
import dotenv from 'dotenv';

// Load local .env (gitignored). On Vercel, platform envs are already in process.env; harmless.
// Search cwd then repo root. No secrets printed. Server-side only.
dotenv.config();
dotenv.config({ path: '../.env' });

// Centralized, validated configuration. No secrets in frontend. Two independent Supabase projects (PRD §6).
// Optional fields accept undefined OR empty string (unfilled .env placeholders) as "not set".
const optionalString = z.preprocess((v) => (v === '' ? undefined : v), z.string().optional());

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.string().default('development'),

  // UAM Supabase project (vvft-uam)
  UAM_SUPABASE_URL: optionalString,
  UAM_SUPABASE_ANON_KEY: optionalString,
  UAM_SUPABASE_SERVICE_ROLE_KEY: optionalString, // server-side only
  UAM_DATABASE_URL: optionalString,              // pooled runtime
  UAM_DIRECT_URL: optionalString,                // migrations
  UAM_JWT_SECRET: optionalString,

  // VVFT Supabase project (vvft-family-tree)
  VVFT_SUPABASE_URL: optionalString,
  VVFT_SUPABASE_ANON_KEY: optionalString,
  VVFT_SUPABASE_SERVICE_ROLE_KEY: optionalString, // server-side only
  VVFT_DATABASE_URL: optionalString,
  VVFT_DIRECT_URL: optionalString,

  // Field encryption (server-side)
  ENCRYPTION_KEY: optionalString,
  SESSION_SECRET: optionalString,

  // Async jobs (PRD §24 / §33 #15)
  JOB_WORKER_SECRET: optionalString,
  VERCEL_CRON_SECRET: optionalString,
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    // Do not print secret values; only field names.
    const fields = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  return parsed.data;
}

export const env = loadEnv();
