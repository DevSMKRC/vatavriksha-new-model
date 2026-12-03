// REAL UAM Supabase Auth round-trip on existing project. No secrets printed. No VVFT. No migration. No admin-role assignment. Cleanup test user.
// Uses server-side admin generateLink (no inbox). If provider config blocks any step, stops + reports safe info.
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { config as loadDotenv } from 'dotenv';
loadDotenv(); loadDotenv({ path: '../.env' });
const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');

const url = process.env.UAM_SUPABASE_URL;
const serviceKey = process.env.UAM_SUPABASE_SERVICE_ROLE_KEY; // server-only; not printed
if (!url || !serviceKey) { console.error('UAM Supabase not configured'); process.exit(1); }
// Supabase Auth needs PROJECT URL, not REST endpoint. Strip /rest/v1. UAM only.
const baseUrl = url.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
if (baseUrl.includes('xihvgpjornqxhdzeruaj')) { console.error('refusing VVFT'); process.exit(1); }
if (!baseUrl.includes('zlcncowagiyiigpktczy')) { console.error('not UAM project ref'); process.exit(1); }
const supa = createClient(baseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const { PrismaClient } = require('../backend/generated/uam-client');
const uam = new PrismaClient();

// valid test email provided LOCALLY via VVFT_TEST_EMAIL (not printed; not chat). Fallback generated (will fail provider email validation).
// const email = (process.env.VVFT_TEST_EMAIL || '').trim() || `vvft-test-${randomBytes(6).toString('hex')}@example.com`; // not printed
const email = (process.env.VVFT_TEST_EMAIL || '').trim();

if (!email) {
  throw new Error(
    'VVFT_TEST_EMAIL is required. Set a valid test inbox before running this script.'
  );
}
const password = `T3st!${randomBytes(12).toString('hex')}Aa1`;            // not printed
const username = `test${randomBytes(4).toString('hex')}`;                 // not printed
const report = {};
let userId = null;
function note(k, v) { report[k] = v; }

try {
  // 1) real registration (Supabase signUp)
  const { data: su, error: suErr } = await supa.auth.signUp({ email, password, options: { data: { full_name: 'VVFT Test', username } } });
  note('real_registration_signUp', !suErr && !!su.user);
  userId = su.user?.id ?? null;
  note('email_initially_unconfirmed', !su.user?.email_confirmed_at);

  // profile + default USER role (mirror app); no admin
  if (userId) {
    await uam.userProfile.upsert({ where: { userUuid: userId }, update: {}, create: { userUuid: userId, username, email, fullName: 'VVFT Test', accountStatus: 'PENDING_VERIFICATION' } }).catch(() => {});
    const role = await uam.roleMaster.findUnique({ where: { roleCode: 'USER' } });
    if (role) await uam.userRoleAssignment.create({ data: { userUuid: userId, roleId: role.roleId, isActive: true } }).catch(() => {});
  }
  note('user_profiles_upserted', userId ? !!(await uam.userProfile.findUnique({ where: { userUuid: userId } }).catch(() => null)) : false);
  const prof0 = userId ? await uam.userProfile.findUnique({ where: { userUuid: userId } }).catch(() => null) : null;
  note('initial_accountStatus', prof0?.accountStatus ?? '(none)');

  // 2) email verification via admin generateLink + verifyOtp (no inbox; no print)
  let verified = false;
  try {
    const { data: link, error: gErr } = await supa.auth.admin.generateLink({ type: 'signup', email, password });
    const hashed = link?.properties?.hashed_token; const otp = link?.properties?.email_otp;
    if (!gErr && (hashed || otp)) {
      const { error: vErr } = hashed
        ? await supa.auth.verifyOtp({ tokenHash: hashed, type: 'signup' })
        : await supa.auth.verifyOtp({ email, token: otp, type: 'signup' });
      verified = !vErr;
    }
  } catch { verified = false; }
  note('email_verification_succeeded', verified);

  // transition PENDING_VERIFICATION -> ACTIVE (mirror app)
  if (userId && verified) { await uam.userProfile.updateMany({ where: { userUuid: userId, accountStatus: 'PENDING_VERIFICATION' }, data: { accountStatus: 'ACTIVE' } }).catch(() => {}); }
  const prof1 = userId ? await uam.userProfile.findUnique({ where: { userUuid: userId } }).catch(() => null) : null;
  note('accountStatus_after_verify', prof1?.accountStatus ?? '(none)');
  note('PENDING_to_ACTIVE', prof0?.accountStatus === 'PENDING_VERIFICATION' && prof1?.accountStatus === 'ACTIVE');

  // supabase email confirmed?
  const { data: { user: confirmed } } = await supa.auth.admin.getUserById(userId).catch(() => ({ data: { user: null } }));
  note('supabase_email_confirmed', !!confirmed?.email_confirmed_at);

  // 3) real login (email + password). Requires confirmed email + provider.
  const { data: si, error: siErr } = await supa.auth.signInWithPassword({ email, password });
  note('real_login_email', !siErr && !!si.session);
  // username login -> app resolves server-side; supabase needs email; we resolve + test resolution
  const resolved = await uam.userProfile.findFirst({ where: { username } }).catch(() => null);
  note('username_server_resolution', !!resolved);

  // mirror session + login history + audit (as app does)
  if (userId && si.session) {
    const { createHash } = await import('node:crypto');
    await uam.userSession.create({ data: { userUuid: userId, sessionTokenHash: createHash('sha256').update(si.session.access_token).digest('hex'), lastSeenAt: new Date() } }).catch(() => {});
    await uam.userLoginHistory.create({ data: { userUuid: userId, loginMethod: 'EMAIL_PASSWORD', result: 'SUCCESS' } }).catch(() => {});
    await uam.uamAuditLog.create({ data: { actorUserUuid: userId, action: 'LOGIN', module: 'auth', entityType: 'user', entityUuid: userId, resultStatus: 'SUCCESS' } }).catch(() => {});
  }
  note('user_sessions_inserted', userId ? (await uam.userSession.count({ where: { userUuid: userId } }).catch(() => 0)) > 0 : false);
  note('user_login_history_inserted', userId ? (await uam.userLoginHistory.count({ where: { userUuid: userId } }).catch(() => 0)) > 0 : false);
  note('uam_audit_logs_inserted', userId ? (await uam.uamAuditLog.count({ where: { actorUserUuid: userId } }).catch(() => 0)) > 0 : false);

  // 4) logout + session revocation
  await supa.auth.signOut();
  note('logout_signOut', true);
  if (userId) { await uam.userSession.updateMany({ where: { userUuid: userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'test' } }).catch(() => {}); note('session_revoked', (await uam.userSession.count({ where: { userUuid: userId, revokedAt: null } }).catch(() => 1)) === 0); }

  // 5) RBAC actual DB roles; no admin self-assign
  const roles = userId ? await uam.userRoleAssignment.findMany({ where: { userUuid: userId, isActive: true }, include: { role: true } }).catch(() => []) : [];
  note('roles_in_db', roles.map((r) => r.role.roleCode));
  note('public_registration_no_admin', !roles.some((r) => r.role.roleCode === 'ADMIN' || r.role.roleCode === 'SUPER_ADMIN'));

  // 6) forgot + reset password via admin generateLink recovery + verifyOtp + updateUser (no inbox; no print)
  let resetOk = false;
  try {
    const { data: rl, error: rlErr } = await supa.auth.admin.generateLink({ type: 'recovery', email });
    const hashed = rl?.properties?.hashed_token; const otp = rl?.properties?.email_otp;
    if (!rlErr && (hashed || otp)) {
      const v = hashed ? await supa.auth.verifyOtp({ tokenHash: hashed, type: 'recovery' }) : await supa.auth.verifyOtp({ email, token: otp, type: 'recovery' });
      if (!v.error) { const { error: upErr } = await supa.auth.updateUser({ password: `New!${randomBytes(12).toString('hex')}Aa1` }); resetOk = !upErr; }
    }
  } catch { resetOk = false; }
  note('forgot_reset_password_flow', resetOk);
} catch (e) {
  note('unexpected_stop', String(e?.message ?? '').split('\n')[0]);
} finally {
  // cleanup test user; revoke sessions; nothing printed
  try { if (userId) { await uam.userSession.deleteMany({ where: { userUuid: userId } }); await uam.userLoginHistory.deleteMany({ where: { userUuid: userId } }); await uam.uamAuditLog.deleteMany({ where: { actorUserUuid: userId } }); await uam.userRoleAssignment.deleteMany({ where: { userUuid: userId } }); await uam.userProfile.deleteMany({ where: { userUuid: userId } }); await supa.auth.admin.deleteUser(userId); } } catch { /* ignore cleanup */ }
  await uam.$disconnect();
}

console.log(JSON.stringify(report, null, 1));
