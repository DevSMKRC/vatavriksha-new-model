// Auth service. Supabase Auth authoritative (UAM). Server-side. No secrets to client. No cross-DB. No claiming untested.
import { getSupabaseUam } from '../../lib/supabaseUam.js';
import * as uam from '../../services/uamService.js';
import type { RegisterInput, LoginInput } from './auth.schemas.js';

export class HttpError extends Error { constructor(public status: number, public code: string, message: string, public details: unknown = []) { super(message); } }

function safeUser(userUuid: string | null, email: string | null) { return { userUuid, email }; }

export async function register(input: RegisterInput, requestId?: string) {
  const supa = getSupabaseUam();
  // default USER; public registration can NEVER assign admin roles (no role field accepted)
  const { data, error } = await supa.auth.signUp({
    email: input.email,
    password: input.password,
    options: { emailRedirectTo: process.env.APP_URL ? `${process.env.APP_URL}/verify-email` : undefined, data: { full_name: input.fullName, username: input.username } },
  });
  // Do not reveal whether email already exists; uniform response
  if (error) {
    await uam.logSecurity(null, 'registration_failed', 'INFO', requestId);
    // generic; not leaking provider specifics
    throw new HttpError(400, 'REGISTRATION_FAILED', 'Registration could not be completed');
  }
  const userUuid = data.user?.id ?? null;
  if (userUuid) {
    await uam.upsertProfile(userUuid, {
      username: input.username, email: input.email, fullName: input.fullName, mobileNumber: input.mobileNumber ?? null,
      termsAcceptedAt: new Date(), privacyConsentAt: new Date(),
    });
    await uam.assignRole(userUuid, uam.USER_ROLE, null); // USER only
    await uam.audit(userUuid, 'USER', 'REGISTRATION', 'auth', 'user_profiles', userUuid, 'SUCCESS', requestId);
    await uam.logSecurity(userUuid, 'registration', 'INFO', requestId);
  }
  // Supabase sends verification email when enabled; we don't confirm email ourselves; no token returned here
  return { registered: true, emailVerificationRequired: true, message: 'If the account can be created, check your email to verify.' };
}

export async function login(input: LoginInput, requestId?: string, ipAddress?: string | null, userAgent?: string | null) {
  const supa = getSupabaseUam();
  // user id OR email. Username->account resolution server-side; no enumeration.
  let email = input.identifier.trim().toLowerCase();
  const isEmail = email.includes('@');
  let userUuid: string | null = null;
  if (!isEmail) {
    userUuid = await uam.findUserUuidByUsername(email);
    if (!userUuid) { await uam.logLogin(null, 'USERNAME_PASSWORD', 'FAILURE', 'unknown', ipAddress, userAgent); throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid credentials'); }
    // resolve email server-side from UAM profile (not exposed to client); need actual email for Supabase Auth
    const profile = userUuid ? await (await import('../../db/prisma.js')).uamDb.userProfile.findUnique({ where: { userUuid } }) : null;
    email = profile?.email ?? email;
  }

  const { data, error } = await supa.auth.signInWithPassword({ email, password: input.password });
  if (error || !data.user || !data.session) {
    await uam.logLogin(userUuid, isEmail ? 'EMAIL_PASSWORD' : 'USERNAME_PASSWORD', 'FAILURE', 'invalid', ipAddress, userAgent);
    await uam.logSecurity(userUuid, 'login_failed', 'INFO', requestId);
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid credentials'); // uniform; no enumeration
  }
  const uuid = data.user.id;
  // record a mirrored session in UAM.user_sessions (token HASHED, never stored/returned in clear)
  try {
    const { uamDb } = await import('../../db/prisma.js');
    const { createHash } = await import('node:crypto');
    const tokenHash = createHash('sha256').update(data.session.access_token).digest('hex');
    await uamDb.userSession.create({ data: { userUuid: uuid, sessionTokenHash: tokenHash, ipAddress: ipAddress ?? null, userAgent: userAgent ?? null, expiresAt: data.session.expires_at ? new Date(data.session.expires_at * 1000) : null, lastSeenAt: new Date() } });
  } catch { /* session mirror best-effort; Supabase Auth remains authoritative */ }
  await uam.logLogin(uuid, isEmail ? 'EMAIL_PASSWORD' : 'USERNAME_PASSWORD', 'SUCCESS', null, ipAddress, userAgent);
  await uam.audit(uuid, null, 'LOGIN', 'auth', 'user', uuid, 'SUCCESS', requestId);
  await uam.logSecurity(uuid, 'new_login', 'INFO', requestId);
  const roles = await uam.getRoles(uuid);
  // return access token + safe user; NOT service-role; NOT secrets
  return {
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresAt: data.session.expires_at ?? null,
    user: safeUser(uuid, data.user.email ?? null),
    roles,
  };
}

export async function logout(requestId?: string, userUuid?: string | null) {
  const supa = getSupabaseUam();
  await supa.auth.signOut();
  if (userUuid) { await uam.audit(userUuid, null, 'LOGOUT', 'auth', 'user', userUuid, 'SUCCESS', requestId); await uam.logSecurity(userUuid, 'logout', 'INFO', requestId); }
  return { loggedOut: true };
}

export async function forgotPassword(email: string, requestId?: string) {
  const supa = getSupabaseUam();
  // never reveal whether email exists; always generic
  await supa.auth.resetPasswordForEmail(email.toLowerCase(), { redirectTo: process.env.APP_URL ? `${process.env.APP_URL}/reset-password` : undefined });
  await uam.audit(null, null, 'PASSWORD_RESET_REQUEST', 'auth', 'user', null, 'SUCCESS', requestId);
  return { requested: true, message: 'If an account exists, a reset email has been sent.' };
}

export async function resetPassword(email: string, token: string, newPassword: string, requestId?: string) {
  const supa = getSupabaseUam();
  // verify recovery token then update; Supabase revokes appropriate sessions on password change
  const { error: vErr } = await supa.auth.verifyOtp({ email: email.toLowerCase(), token, type: 'recovery' });
  if (vErr) throw new HttpError(400, 'RESET_FAILED', 'Reset could not be completed');
  const { error } = await supa.auth.updateUser({ password: newPassword });
  if (error) throw new HttpError(400, 'RESET_FAILED', 'Reset could not be completed');
  await supa.auth.signOut();
  await uam.audit(null, null, 'PASSWORD_RESET', 'auth', 'user', null, 'SUCCESS', requestId);
  await uam.logSecurity(null, 'password_changed', 'INFO', requestId);
  return { reset: true };
}
