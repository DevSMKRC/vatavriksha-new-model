import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface AuthState { session: Session | null; loading: boolean; roles: string[]; signOut: () => Promise<void>; }
const Ctx = createContext<AuthState>({ session: null, loading: true, roles: [], signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setRoles([]); return; }
    // roles from backend /me (server-side RBAC); not trusting client
    fetch(`${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'}/me`, { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then((r) => r.json()).then((b) => setRoles(b?.data?.roles ?? [])).catch(() => setRoles([]));
  }, [session]);

  async function signOut() { await supabase.auth.signOut(); setSession(null); setRoles([]); }
  return <Ctx.Provider value={{ session, loading, roles, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth() { return useContext(Ctx); }
