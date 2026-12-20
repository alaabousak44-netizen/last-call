import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from './prisma.service.js';
import {
  DatabaseBootstrapService,
  loadInitialPartners,
  validateInitialPartners,
} from './database-bootstrap.service.js';

describe('DatabaseBootstrapService & initial-partners.json validation', () => {
  it('loads and validates the 4 Turkish partner businesses and 10 offers from prisma/initial-partners.json', async () => {
    const partners = await loadInitialPartners();

    expect(partners).toHaveLength(4);
    expect(partners.flatMap((partner) => partner.offers)).toHaveLength(10);

    const altinFirin = partners.find((partner) => partner.email === 'bakery@demo.lastcall.com.tr');
    expect(altinFirin?.business.name).toBe('Altın Fırın');
    expect(altinFirin?.business.city).toBe('Istanbul');

    for (const offer of partners.flatMap((partner) => partner.offers)) {
      expect(offer.discountedPriceKurus).toBeLessThan(offer.originalPriceKurus);
      expect(offer.totalQuantity).toBeGreaterThan(0);
      expect(offer.pickupStartOffsetHours).toBeLessThan(offer.pickupEndOffsetHours);
    }
  });

  it('rejects corrupt JSON, duplicate emails, invalid prices, and bad categories', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'lastcall-seed-test-'));
    try {
      const corruptFile = join(tempDir, 'corrupt.json');
      writeFileSync(corruptFile, '{ not valid json', 'utf8');
      await expect(loadInitialPartners(corruptFile)).rejects.toThrow(/Failed to parse JSON/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }

    expect(() => validateInitialPartners([], 'empty.json')).toThrow(/non-empty array/);

    const valid = await loadInitialPartners();
    expect(() => validateInitialPartners([valid[0], valid[0]], 'dup.json')).toThrow(
      /duplicate partner email/,
    );

    const badPrice = structuredClone(valid[0]);
    badPrice.offers[0].discountedPriceKurus = badPrice.offers[0].originalPriceKurus;
    expect(() => validateInitialPartners([badPrice], 'bad-price.json')).toThrow(
      /strictly lower than originalPriceKurus/,
    );

    const badCategory = structuredClone(valid[0]) as unknown as Record<string, unknown>;
    (badCategory.offers as Array<Record<string, unknown>>)[0].category = 'INVALID_CAT';
    expect(() => validateInitialPartners([badCategory], 'bad-cat.json')).toThrow(
      /valid OfferCategory/,
    );
  });

  it('only runs automatic bootstrap on startup when DB_BOOTSTRAP_PARTNERS === "true"', async () => {
    const prismaMock = {} as unknown as PrismaService;
    const service = new DatabaseBootstrapService(prismaMock);
    const spy = vi.spyOn(service, 'bootstrapInitialPartners').mockResolvedValue({
      partnersEnsured: 0,
      partnersSkippedRoleMismatch: 0,
      partnersSkippedBusinessMismatch: 0,
      offersInserted: 0,
    });

    const prevNodeEnv = process.env.NODE_ENV;
    const prevVitest = process.env.VITEST;
    const prevFlag = process.env.DB_BOOTSTRAP_PARTNERS;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.VITEST;

      // Missing flag -> disabled
      delete process.env.DB_BOOTSTRAP_PARTNERS;
      await service.onApplicationBootstrap();
      expect(spy).not.toHaveBeenCalled();

      // Explicit "false" -> disabled
      process.env.DB_BOOTSTRAP_PARTNERS = 'false';
      await service.onApplicationBootstrap();
      expect(spy).not.toHaveBeenCalled();

      // Explicit "true" -> enabled
      process.env.DB_BOOTSTRAP_PARTNERS = 'true';
      await service.onApplicationBootstrap();
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevVitest !== undefined) process.env.VITEST = prevVitest;
      if (prevFlag !== undefined) {
        process.env.DB_BOOTSTRAP_PARTNERS = prevFlag;
      } else {
        delete process.env.DB_BOOTSTRAP_PARTNERS;
      }
    }
  });

  it('skips existing CUSTOMER, unrelated PARTNER business, and PARTNER without business without attaching demo offers', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'lastcall-bootstrap-guard-'));
    try {
      const valid = await loadInitialPartners();
      const subsetFile = join(tempDir, 'subset.json');
      writeFileSync(subsetFile, JSON.stringify(valid.slice(0, 3)), 'utf8');

      // Partner 0: existing CUSTOMER with demo email
      // Partner 1: existing PARTNER owning an unrelated business
      // Partner 2: existing PARTNER owning the legitimate demo business
      const executeRaw = vi
        .fn()
        // Partner 0 user insert -> conflict (0)
        .mockResolvedValueOnce(0)
        // Partner 1 user insert -> conflict (0)
        .mockResolvedValueOnce(0)
        // Partner 2 user insert -> conflict (0)
        .mockResolvedValueOnce(0)
        // Partner 2 offers (2 offers in JSON) -> 1 missing inserted, 1 already exists
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);

      const queryRaw = vi
        .fn()
        // Partner 0 user select -> CUSTOMER
        .mockResolvedValueOnce([{ id: 'u-cust', role: 'CUSTOMER' }])
        // Partner 1 user select -> PARTNER
        .mockResolvedValueOnce([{ id: 'u-other-partner', role: 'PARTNER' }])
        // Partner 1 existing business -> different business name
        .mockResolvedValueOnce([{ id: 'biz-unrelated', name: 'Galata Real Kitchen', city: 'Istanbul' }])
        // Partner 2 user select -> PARTNER
        .mockResolvedValueOnce([{ id: 'u-legit-demo', role: 'PARTNER' }])
        // Partner 2 existing business -> exact demo identity match
        .mockResolvedValueOnce([
          {
            id: 'biz-demo-2',
            name: valid[2].business.name,
            city: valid[2].business.city,
          },
        ]);

      const prismaMock = {
        $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
          fn({ $executeRaw: executeRaw, $queryRaw: queryRaw }),
        ),
      } as unknown as PrismaService;

      const service = new DatabaseBootstrapService(prismaMock);
      const summary = await service.bootstrapInitialPartners(subsetFile);

      expect(summary).toEqual({
        partnersEnsured: 1,
        partnersSkippedRoleMismatch: 1,
        partnersSkippedBusinessMismatch: 1,
        offersInserted: 1,
      });
      // Exactly 3 user inserts + 2 offer inserts for legitimate Partner 2; zero inserts for Partner 0 or Partner 1
      expect(executeRaw).toHaveBeenCalledTimes(5);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('skips an existing PARTNER account with no Business profile instead of attaching a demo business', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'lastcall-bootstrap-nobiz-'));
    try {
      const valid = await loadInitialPartners();
      const singleFile = join(tempDir, 'single.json');
      writeFileSync(singleFile, JSON.stringify([valid[0]]), 'utf8');

      const executeRaw = vi.fn().mockResolvedValueOnce(0);
      const queryRaw = vi
        .fn()
        .mockResolvedValueOnce([{ id: 'u-orphan-partner', role: 'PARTNER' }])
        .mockResolvedValueOnce([]); // no existing business row

      const prismaMock = {
        $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
          fn({ $executeRaw: executeRaw, $queryRaw: queryRaw }),
        ),
      } as unknown as PrismaService;

      const service = new DatabaseBootstrapService(prismaMock);
      const summary = await service.bootstrapInitialPartners(singleFile);

      expect(summary).toEqual({
        partnersEnsured: 0,
        partnersSkippedRoleMismatch: 0,
        partnersSkippedBusinessMismatch: 1,
        offersInserted: 0,
      });
      expect(executeRaw).toHaveBeenCalledTimes(1);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
