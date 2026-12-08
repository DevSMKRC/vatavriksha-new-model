// Reusable Prisma clients per serverless environment (PRD §26; ADR-002).
// Separate generated clients for UAM and VVFT; separate DBs; pooling; least privilege.
// NOT used to bypass Supabase RLS or app authorization. Migrations are NOT run per request.
// Generated separate clients emitted by `prisma generate` into backend/generated/* (gitignored).
import { PrismaClient as UamPrismaClient } from '../../generated/uam-client/index.js';
import { PrismaClient as VvftPrismaClient } from '../../generated/vvft-client/index.js';

// Kept isolated so only this module imports generated clients.
const globalForPrisma = globalThis as unknown as {
  __uam?: UamPrismaClient;
  __vvft?: VvftPrismaClient;
};

export const uamDb: UamPrismaClient =
  globalForPrisma.__uam ?? new UamPrismaClient({ datasourceUrl: process.env.UAM_DATABASE_URL });

export const vvftDb: VvftPrismaClient =
  globalForPrisma.__vvft ?? new VvftPrismaClient({ datasourceUrl: process.env.VVFT_DATABASE_URL });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__uam = uamDb;
  globalForPrisma.__vvft = vvftDb;
}

// UAM identity service boundary: other modules use this, not raw UAM repositories/tables (PRD §28.6).
export const uamClient = uamDb;
export const vvftClient = vvftDb;
