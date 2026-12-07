// Centralized API client. VITE_* non-secret only. Auth token from Supabase session (no secrets in browser beyond anon key + user token).
import { supabase } from '../lib/supabase';

// Deployment-independent API base. Same-origin `/api/v1` on Vercel; Vite proxy in local dev. NO hardcoded localhost in production.
const rawApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
function resolveApiBase(): string {
  if (!rawApiBase) return '/api/v1';
  // In production, never call a local backend; use same-origin Vercel serverless.
  if (import.meta.env.PROD && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawApiBase)) return '/api/v1';
  return rawApiBase.replace(/\/+$/, '');
}
export const API_BASE = resolveApiBase();

export class ApiError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = { 'Content-Type': 'application/json', ...(await authHeader()), ...(init.headers ?? {}) };
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.ok === false) {
    const err = body?.error ?? { code: 'ERROR', message: `HTTP ${res.status}` };
    throw new ApiError(res.status, err.code ?? 'ERROR', err.message ?? `HTTP ${res.status}`);
  }
  return (body?.data ?? body) as T;
}

// no dummy production data; loading/error handled by callers (TanStack Query).

