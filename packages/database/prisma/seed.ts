/**
 * Seed script — local demo data so the UI is not empty on a fresh database.
 *
 * Creates a loginable demo user and one Project. Idempotent: safe to re-run
 * (natural-key upserts).
 *
 * Run:  pnpm --filter @paca-flow-demo/database seed      (needs DATABASE_URL)
 * Never run against production: the demo password below is public.
 */
import { hash } from '@node-rs/argon2';
import { prisma } from '../src';

const DEMO_EMAIL = 'demo@paca-flow-demo.local';
const DEMO_PASSWORD = 'demo1234';

async function main() {
  const passwordHash = await hash(DEMO_PASSWORD);

  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { fullName: 'Demo User', status: 'ACTIVE' },
    create: {
      email: DEMO_EMAIL,
      passwordHash,
      fullName: 'Demo User',
      status: 'ACTIVE',
    },
  });

  await prisma.project.upsert({
    where: { slug: 'demo-project' },
    update: { ownerId: user.id, name: 'Demo Project', status: 'ACTIVE' },
    create: {
      ownerId: user.id,
      name: 'Demo Project',
      slug: 'demo-project',
      timezone: 'UTC',
      defaultLanguage: 'en',
      status: 'ACTIVE',
    },
  });

  // eslint-disable-next-line no-console
  console.log(`Seeded. Sign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
