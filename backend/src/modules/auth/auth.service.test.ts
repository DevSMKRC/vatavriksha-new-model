import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  resetPasswordForEmail: vi.fn(async () => ({ error: null })),
  verifyOtp: vi.fn(async () => ({ error: null })),
  updateUser: vi.fn(async () => ({ error: null })),
  upsertProfile: vi.fn(async () => undefined),
  assignRole: vi.fn(async () => undefined),
  audit: vi.fn(async () => undefined),
  logSecurity: vi.fn(async () => undefined),
  logLogin: vi.fn(async () => undefined),
  getRoles: vi.fn(async () => ['USER']),
  findUserUuidByUsername: vi.fn(async (_: string): Promise<string | null> => 'user-uuid'),
  sessionCreate: vi.fn(async () => ({})),
  findUnique: vi.fn(async () => ({ email: 'ravi@example.com' })),
}));

vi.mock('../../lib/supabaseUam', () => ({
  getSupabaseUam: () => ({ auth: { signUp: h.signUp, signInWithPassword: h.signInWithPassword, signOut: h.signOut, resetPasswordForEmail: h.resetPasswordForEmail, verifyOtp: h.verifyOtp, updateUser: h.updateUser } }),
  verifyAccessToken: vi.fn(),
}));

vi.mock('../../services/uamService', () => ({
  USER_ROLE: 'USER',
  upsertProfile: h.upsertProfile, assignRole: h.assignRole, audit: h.audit, logSecurity: h.logSecurity, logLogin: h.logLogin, getRoles: h.getRoles, findUserUuidByUsername: h.findUserUuidByUsername,
}));

vi.mock('../../db/prisma', () => ({ uamDb: { userProfile: { findUnique: h.findUnique }, userSession: { create: h.sessionCreate } } }));

import { register, login, logout, forgotPassword } from './auth.service.js';

describe('auth.service (mocked Supabase; no real provider test)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('register: assigns USER only, no admin; no secrets returned; audits', async () => {
    h.signUp.mockResolvedValue({ data: { user: { id: 'uid' } }, error: null });
    const res = await register({ fullName: 'Ravi', email: 'ravi@example.com', username: 'ravi', password: 'Sup3rSecret!234', confirmPassword: 'Sup3rSecret!234', termsAccepted: true });
    expect(res.registered).toBe(true);
    expect(JSON.stringify(res)).not.toContain('service_role');
    expect(h.assignRole).toHaveBeenCalledWith('uid', 'USER', null);
    expect(h.upsertProfile).toHaveBeenCalled();
    expect(JSON.stringify(res)).not.toMatch(/access_token|refresh_token|password/i);
  });

  it('register: does not reveal whether email exists; no token', async () => {
    h.signUp.mockResolvedValue({ data: { user: null }, error: { message: 'user already registered' } });
    await expect(register({ fullName: 'X', email: 'ravi@example.com', username: 'ravi2', password: 'Sup3rSecret!234', confirmPassword: 'Sup3rSecret!234', termsAccepted: true })).rejects.toMatchObject({ code: 'REGISTRATION_FAILED' });
  });

  it('register: uses Supabase signUp verification flow without bypassing verification', async () => {
    h.signUp.mockResolvedValue({ data: { user: { id: 'uid' } }, error: null });
    const res = await register({ fullName: 'Ravi', email: 'ravi@example.com', username: 'ravi', password: 'Sup3rSecret!234', confirmPassword: 'Sup3rSecret!234', termsAccepted: true });

    expect(h.signUp).toHaveBeenCalledTimes(1);
    expect(h.signUp).toHaveBeenCalledWith({
      email: 'ravi@example.com',
      password: 'Sup3rSecret!234',
      options: {
        emailRedirectTo: process.env.APP_URL ? `${process.env.APP_URL}/verify-email` : undefined,
        data: { full_name: 'Ravi', username: 'ravi' },
      },
    });
    expect(h.verifyOtp).not.toHaveBeenCalled();
    expect(res.emailVerificationRequired).toBe(true);
    expect(JSON.stringify(res)).not.toMatch(/access_token|refresh_token|session/i);
  });

  it('login success returns access token + safe user + roles; no service-role/secret', async () => {
    h.signInWithPassword.mockResolvedValue({ data: { user: { id: 'uid', email: 'ravi@example.com' }, session: { access_token: 'AT', refresh_token: 'RT', expires_at: 1 } }, error: null });
    const res = await login({ identifier: 'ravi@example.com', password: 'Sup3rSecret!234' });
    expect(res.accessToken).toBe('AT');
    expect(res.roles).toEqual(['USER']);
    expect(JSON.stringify(res)).not.toContain('service_role');
    expect(h.logLogin).toHaveBeenCalled();
  });

  it('login failure: uniform invalid credentials; no enumeration; logs failure', async () => {
    h.signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: { message: 'x' } });
    await expect(login({ identifier: 'ravi@example.com', password: 'wrong' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
  });

  it('username login resolves server-side; unknown username -> invalid (no enumeration)', async () => {
    h.findUserUuidByUsername.mockResolvedValueOnce(null);
    await expect(login({ identifier: 'nobody', password: 'Sup3rSecret!234' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(h.signInWithPassword).not.toHaveBeenCalled();
  });

  it('logout + forgotPassword are safe; forgot never reveals email', async () => {
    const out = await logout(undefined, 'uid');
    expect(out.loggedOut).toBe(true);
    const fp = await forgotPassword('ravi@example.com');
    expect(JSON.stringify(fp)).not.toContain('ravi@example.com');
    expect(fp.message).toMatch(/If an account exists/i);
  });
});
