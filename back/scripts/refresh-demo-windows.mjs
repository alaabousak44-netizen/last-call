import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { loadRootEnv, resolveDatabaseConfig } from './load-root-env.mjs';

loadRootEnv(process.env);
const { databaseUrl } = resolveDatabaseConfig(process.env);

const partnersPath = resolve(import.meta.dirname, '..', 'prisma', 'initial-partners.json');
const partners = JSON.parse(readFileSync(partnersPath, 'utf8'));

const prisma = new PrismaClient({
  datasources: { db: { url: databaseUrl } },
});

try {
  let refreshed = 0;
  for (const partner of partners) {
    const user = await prisma.user.findUnique({
      where: { email: partner.email.toLowerCase() },
      include: { business: true },
    });
    if (!user || user.role !== 'PARTNER' || !user.business) {
      continue;
    }

    if (
      user.business.name !== partner.business.name ||
      user.business.city !== partner.business.city
    ) {
      console.warn(
        `[demo:refresh-windows] Skipping ${partner.email}: existing business "${user.business.name}" (${user.business.city}) does not match demo business "${partner.business.name}" (${partner.business.city}).`,
      );
      continue;
    }

    for (const offer of partner.offers) {
      const pickupStartAt = new Date(Date.now() + offer.pickupStartOffsetHours * 60 * 60 * 1000);
      const pickupEndAt = new Date(Date.now() + offer.pickupEndOffsetHours * 60 * 60 * 1000);
      const updated = await prisma.offer.updateMany({
        where: {
          businessId: user.business.id,
          title: offer.title,
          pickupEndAt: { lte: new Date() },
        },
        data: {
          pickupStartAt,
          pickupEndAt,
        },
      });
      refreshed += updated.count;
    }
  }

  console.log(`[demo:refresh-windows] Extended ${refreshed} expired demo offer pickup window(s).`);
} finally {
  await prisma.$disconnect();
}
