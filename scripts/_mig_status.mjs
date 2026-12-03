import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PrismaClient } = require(process.argv[2]);
const p = new PrismaClient();
const rows = await p.$queryRawUnsafe(
  'SELECT migration_name, applied_steps_count, finished_at IS NOT NULL AS finished, rolled_back_at IS NOT NULL AS rolled_back FROM _prisma_migrations ORDER BY migration_name',
);
console.log(JSON.stringify(rows, null, 1));
await p.$disconnect();
