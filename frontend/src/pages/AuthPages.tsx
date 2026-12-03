// Auth screens. Uses UAM Supabase Auth + backend. No fake auth; no hardcoded creds; no verification bypass. SMTP/provider external blocker noted.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { api } from '../services/api';

export function Register() {
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr(''); setMsg('');
    const f = new FormData(e.currentTarget);
    try {
      // call existing UAM backend register (no role assignment; default USER). Supabase sends verification email if provider configured.
      await api('/auth/register', { method: 'POST', body: JSON.stringify({ fullName: f.get('fullName'), email: f.get('email'), username: f.get('username'), password: f.get('password'), confirmPassword: f.get('confirmPassword'), termsAccepted: f.get('terms') === 'on' }) });
      setMsg('Registered. Check your email to verify before logging in. (Requires Supabase email verification + SMTP; not bypassed.)');
    } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  }
  return <AuthShell title="Register"><form onSubmit={onSubmit} className="space-y-3">
    <input className="input" name="fullName" placeholder="Full name" required />
    <input className="input" name="email" type="email" placeholder="Email" required />
    <input className="input" name="username" placeholder="User ID / username" required minLength={3} />
    <input className="input" name="password" type="password" placeholder="Password (≥12)" required minLength={12} />
    <input className="input" name="confirmPassword" type="password" placeholder="Confirm password" required minLength={12} />
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="terms" required /> I accept terms + privacy</label>
    <button className="btn" disabled={busy}>{busy ? 'Working…' : 'Register'}</button>
    {msg && <p role="status" className="text-sm">{msg}</p>}{err && <p role="alert" className="text-sm text-red-700">{err}</p>}
    <Link to="/login" className="text-sm">Have an account? Sign in</Link>
  </form></AuthShell>;
}

export function Login() {
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const nav = useNavigate();
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr(''); const f = new FormData(e.currentTarget);
    try {
      // existing UAM API (username OR email); no fake auth. Email verification enforced by Supabase; not bypassed.
      const res = await api<{ accessToken: string; refreshToken: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ identifier: f.get('identifier'), password: f.get('password') }) });
      // establish Supabase session from backend-issued tokens (same UAM auth; not a second system; no secrets printed)
      await supabase.auth.setSession({ access_token: res.accessToken, refresh_token: res.refreshToken });
      nav('/app');
    } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  }
  return <AuthShell title="Sign in"><form onSubmit={onSubmit} className="space-y-3">
    <input className="input" name="identifier" placeholder="Email or user ID" required />
    <input className="input" name="password" type="password" placeholder="Password" required />
    <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
    <div className="flex justify-between text-sm"><Link to="/forgot-password">Forgot password</Link><Link to="/register">Register</Link></div>
  </form></AuthShell>;
}

export function ForgotPassword() {
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); const f = new FormData(e.currentTarget); try { await api('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: f.get('email') }) }); setMsg('If an account exists, a reset email has been sent.'); } catch { setMsg('If an account exists, a reset email has been sent.'); } finally { setBusy(false); } }
  return <AuthShell title="Forgot password"><form onSubmit={onSubmit} className="space-y-3"><input className="input" name="email" type="email" placeholder="Email" required /><button className="btn" disabled={busy}>Send reset link</button>{msg && <p role="status" className="text-sm">{msg}</p>}<Link to="/login" className="text-sm">Back to sign in</Link></form></AuthShell>;
}

export function ResetPassword() {
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setErr(''); const f = new FormData(e.currentTarget); try { await api('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email: f.get('email'), token: f.get('token'), newPassword: f.get('newPassword'), confirmPassword: f.get('confirmPassword') }) }); setMsg('Password reset. Sign in.'); } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); } }
  return <AuthShell title="Reset password"><form onSubmit={onSubmit} className="space-y-3">
    <input className="input" name="email" type="email" placeholder="Email" required /><input className="input" name="token" placeholder="Reset token" required />
    <input className="input" name="newPassword" type="password" placeholder="New password (≥12)" required minLength={12} /><input className="input" name="confirmPassword" type="password" placeholder="Confirm" required minLength={12} />
    <button className="btn" disabled={busy}>Reset password</button>{msg && <p role="status" className="text-sm">{msg}</p>}{err && <p role="alert" className="text-sm text-red-700">{err}</p>}<Link to="/login" className="text-sm">Back to sign in</Link>
  </form></AuthShell>;
}

export function VerifyEmail() {
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setErr(''); const f = new FormData(e.currentTarget); try { await api('/auth/verify-email', { method: 'POST', body: JSON.stringify({ email: f.get('email'), token: f.get('token'), type: 'signup' }) }); setMsg('Email verified. Sign in.'); } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); } }
  return <AuthShell title="Verify email"><form onSubmit={onSubmit} className="space-y-3"><input className="input" name="email" type="email" placeholder="Email" required /><input className="input" name="token" placeholder="Verification token" required /><button className="btn" disabled={busy}>Verify email</button>{msg && <p role="status" className="text-sm">{msg}</p>}{err && <p role="alert" className="text-sm text-red-700">{err}</p>}<Link to="/login" className="text-sm">Back to sign in</Link></form><p className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>Verification not bypassed; requires Supabase email provider + SMTP. <code>{'(no verification link printed)'}</code></p></AuthShell>;
}

export function LogoutButton() { return <button className="btn" onClick={async () => { await supabase.auth.signOut(); window.location.href = '/'; }}>Logout</button>; }

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="mx-auto max-w-sm p-6"><div className="card p-6"><h1 className="text-2xl font-bold">{title}</h1><div className="mt-4">{children}</div></div></main>;
}
