// UAM identity + RBAC service. Separate DB (uam-client). No cross-DB. No secrets returned. Server-side.
import { uamDb } from '../db/prisma.js';
import type { PlatformRoleCode } from '../../generated/uam-client/index.js';

export const USER_ROLE: PlatformRoleCode = 'USER';

export async function getRoles(userUuid: string): Promise<PlatformRoleCode[]> {
  const rows = await uamDb.userRoleAssignment.findMany({
    where: { userUuid, isActive: true, revokedAt: null },
    include: { role: true },
  });
  return rows.map((r) => r.role.roleCode as PlatformRoleCode);
}

export async function hasRole(userUuid: string, ...roles: PlatformRoleCode[]): Promise<boolean> {
  const mine = await getRoles(userUuid);
  return roles.some((r) => mine.includes(r));
}

export async function isAdmin(userUuid: string): Promise<boolean> {
  return hasRole(userUuid, 'SUPER_ADMIN', 'ADMIN');
}

// safe (no secrets) profile view
export async function getSafeProfile(userUuid: string) {
  const p = await uamDb.userProfile.findUnique({ where: { userUuid } });
  if (!p) return null;
  return {
    userUuid: p.userUuid,
    username: p.username,
    fullName: p.fullName,
    accountStatus: p.accountStatus,
    // email NOT returned cross-module; no secrets
  };
}

export async function findUserUuidByUsername(username: string): Promise<string | null> {
  const p = await uamDb.userProfile.findFirst({ where: { username: username.trim().toLowerCase() } });
  return p?.userUuid ?? null;
}

export async function upsertProfile(userUuid: string, data: { username: string; email: string; fullName: string; mobileNumber?: string | null; termsAcceptedAt?: Date; privacyConsentAt?: Date }) {
  await uamDb.userProfile.upsert({
    where: { userUuid },
    update: { username: data.username, email: data.email, fullName: data.fullName, mobileNumber: data.mobileNumber ?? null },
    create: { userUuid, username: data.username, email: data.email, fullName: data.fullName, mobileNumber: data.mobileNumber ?? null, accountStatus: 'PENDING_VERIFICATION', termsAcceptedAt: data.termsAcceptedAt ?? null, privacyConsentAt: data.privacyConsentAt ?? null },
  });
}

export async function assignRole(userUuid: string, roleCode: PlatformRoleCode, assignedByUserUuid?: string | null) {
  const role = await uamDb.roleMaster.findUnique({ where: { roleCode } });
  if (!role) throw new Error('role not found');
  // PUBLIC registration can never assign admin roles; only SUPER_ADMIN can assign SUPER_ADMIN (enforced in controller)
  await uamDb.userRoleAssignment.create({ data: { userUuid, roleId: role.roleId, assignedByUserUuid: assignedByUserUuid ?? null, isActive: true } });
}

// Email verification -> account active. PENDING_VERIFICATION -> ACTIVE. Does not trust client; called after verified token.
export async function markEmailVerified(userUuid: string) {
  await uamDb.userProfile.updateMany({ where: { userUuid, accountStatus: 'PENDING_VERIFICATION' }, data: { accountStatus: 'ACTIVE' } });
}

export async function audit(actorUserUuid: string | null, actorRole: string | null, action: string, module: string, entityType: string, entityUuid: string | null, resultStatus: 'SUCCESS' | 'FAILURE' | 'DENIED', requestId?: string) {
  await uamDb.uamAuditLog.create({
    data: { actorUserUuid, actorRole, action, module, entityType, entityUuid, requestId: requestId ?? null, resultStatus, reason: null },
  });
}

export async function logLogin(userUuid: string | null, method: 'PASSWORD' | 'USERNAME_PASSWORD' | 'EMAIL_PASSWORD' | 'GOOGLE_OAUTH' | 'TOTP' | 'RECOVERY_CODE', result: 'SUCCESS' | 'FAILURE', failureReason?: string | null, ipAddress?: string | null, userAgent?: string | null) {
  await uamDb.userLoginHistory.create({ data: { userUuid, loginMethod: method, result, failureReason: failureReason ?? null, ipAddress: ipAddress ?? null, userAgent: userAgent ?? null } });
}

export async function logSecurity(actorUserUuid: string | null, eventType: string, severity: string, requestId?: string) {
  await uamDb.securityAuditLog.create({ data: { actorUserUuid, eventType, severity, requestId: requestId ?? null, metadata: {} } });
}
