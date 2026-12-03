// Server-side Supabase Auth client for UAM. NEVER exposed to frontend. No secrets logged.
// UAM only (identity). VVFT is separate. service-role server-side only.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cached: SupabaseClient | null = null;

export function getSupabaseUam(): SupabaseClient {
  if (cached) return cached;
  const rawUrl = process.env.UAM_SUPABASE_URL;
  const serviceKey = process.env.UAM_SUPABASE_SERVICE_ROLE_KEY; // server-only
  if (!rawUrl || !serviceKey) throw new Error('UAM Supabase not configured (server-side only)');
  // Supabase Auth needs the PROJECT URL, not the REST endpoint. Strip any /rest/v1[/] suffix.
  const url = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  cached = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return cached;
}

// verify an access token without trusting client-supplied identity
export async function verifyAccessToken(token: string): Promise<{ userUuid: string; email: string | null } | null> {
  const supa = getSupabaseUam();
  const { data, error } = await supa.auth.getUser(token);
  if (error || !data.user) return null;
  return { userUuid: data.user.id, email: data.user.email ?? null };
}
