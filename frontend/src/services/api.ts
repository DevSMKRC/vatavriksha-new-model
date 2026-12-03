// Centralized API client. VITE_* non-secret only. Auth token from Supabase session (no secrets in browser beyond anon key + user token).
import { supabase } from '../lib/supabase';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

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
