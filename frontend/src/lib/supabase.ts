// Frontend Supabase client for UAM Auth. NON-SECRET anon key only; no service-role; no DB url; no secrets.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_UAM_SUPABASE_URL || 'https://placeholder.invalid'; // no-throw; NOT fake auth; real provider needed at runtime
const anonKey = import.meta.env.VITE_UAM_SUPABASE_ANON_KEY || 'placeholder-anon';

export const supabase = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
// NOT a second auth system; uses UAM Supabase Auth. Real provider config (SMTP/verification) is external. No fake auth.
