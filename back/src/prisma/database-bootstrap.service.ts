import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { OfferCategory } from '@prisma/client';
import { isValidImageSource } from '../common/validators/is-image-source.validator.js';
import { computeDiscountBasisPoints } from '../offers/offers.service.js';
import { PrismaService } from './prisma.service.js';

export interface InitialOfferSpec {
  title: string;
  description: string;
  category: OfferCategory;
  imageUrl: string;
  originalPriceKurus: number;
  discountedPriceKurus: number;
  totalQuantity: number;
  pickupStartOffsetHours: number;
  pickupEndOffsetHours: number;
}

export interface InitialPartnerSpec {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  business: {
    name: string;
    description: string;
    phone: string;
    address: string;
    city: string;
    imageUrl: string;
  };
  offers: InitialOfferSpec[];
}

const VALID_CATEGORIES = new Set<string>(Object.values(OfferCategory));
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function assertNonEmptyString(
  value: unknown,
  field: string,
  minLen: number,
  maxLen: number,
): string {
  if (typeof value !== 'string') {
    throw new Error(`Invalid seed data: ${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    throw new Error(
      `Invalid seed data: ${field} must be between ${minLen} and ${maxLen} characters`,
    );
  }
  return trimmed;
}

function assertIntegerInRange(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid seed data: ${field} must be an integer between ${min} and ${max}`);
  }
  return value;
}

function assertFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid seed data: ${field} must be a finite number`);
  }
  return value;
}

function validateOfferSpec(raw: unknown, prefix: string): InitialOfferSpec {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error(`Invalid seed data: ${prefix} must be an object`);
  }
  const obj = raw as Record<string, unknown>;
  const title = assertNonEmptyString(obj.title, `${prefix}.title`, 3, 140);
  const description = assertNonEmptyString(obj.description, `${prefix}.description`, 10, 1200);

  if (typeof obj.category !== 'string' || !VALID_CATEGORIES.has(obj.category)) {
    throw new Error(`Invalid seed data: ${prefix}.category must be a valid OfferCategory`);
  }
  const category = obj.category as OfferCategory;

  if (typeof obj.imageUrl !== 'string' || !isValidImageSource(obj.imageUrl)) {
    throw new Error(`Invalid seed data: ${prefix}.imageUrl must be a valid image source`);
  }
  const imageUrl = obj.imageUrl.trim();

  const originalPriceKurus = assertIntegerInRange(
    obj.originalPriceKurus,
    `${prefix}.originalPriceKurus`,
    100,
    10_000_000,
  );
  const discountedPriceKurus = assertIntegerInRange(
    obj.discountedPriceKurus,
    `${prefix}.discountedPriceKurus`,
    100,
    10_000_000,
  );
  if (discountedPriceKurus >= originalPriceKurus) {
    throw new Error(
      `Invalid seed data: ${prefix}.discountedPriceKurus must be strictly lower than originalPriceKurus`,
    );
  }

  const totalQuantity = assertIntegerInRange(obj.totalQuantity, `${prefix}.totalQuantity`, 1, 500);
  const pickupStartOffsetHours = assertFiniteNumber(
    obj.pickupStartOffsetHours,
    `${prefix}.pickupStartOffsetHours`,
  );
  const pickupEndOffsetHours = assertFiniteNumber(
    obj.pickupEndOffsetHours,
    `${prefix}.pickupEndOffsetHours`,
  );
  if (pickupStartOffsetHours >= pickupEndOffsetHours || pickupEndOffsetHours <= 0) {
    throw new Error(
      `Invalid seed data: ${prefix} must satisfy pickupStartOffsetHours < pickupEndOffsetHours and pickupEndOffsetHours > 0`,
    );
  }

  return {
    title,
    description,
    category,
    imageUrl,
    originalPriceKurus,
    discountedPriceKurus,
    totalQuantity,
    pickupStartOffsetHours,
    pickupEndOffsetHours,
  };
}

export function validateInitialPartners(parsed: unknown, sourceLabel: string): InitialPartnerSpec[] {
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(`Invalid seed data: expected a non-empty array in ${sourceLabel}`);
  }

  const seenEmails = new Set<string>();
  const validated: InitialPartnerSpec[] = [];

  for (let i = 0; i < parsed.length; i += 1) {
    const rawPartner = parsed[i];
    const prefix = `partners[${i}]`;
    if (typeof rawPartner !== 'object' || rawPartner === null) {
      throw new Error(`Invalid seed data: ${prefix} must be an object`);
    }
    const obj = rawPartner as Record<string, unknown>;

    const firstName = assertNonEmptyString(obj.firstName, `${prefix}.firstName`, 2, 60);
    const lastName = assertNonEmptyString(obj.lastName, `${prefix}.lastName`, 2, 60);
    const email = assertNonEmptyString(obj.email, `${prefix}.email`, 5, 160).toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      throw new Error(`Invalid seed data: ${prefix}.email is not a valid email address`);
    }
    if (seenEmails.has(email)) {
      throw new Error(`Invalid seed data: duplicate partner email "${email}" in ${sourceLabel}`);
    }
    seenEmails.add(email);

    const phone = assertNonEmptyString(obj.phone, `${prefix}.phone`, 6, 30);

    if (typeof obj.business !== 'object' || obj.business === null) {
      throw new Error(`Invalid seed data: ${prefix}.business must be an object`);
    }
    const biz = obj.business as Record<string, unknown>;
    const bizName = assertNonEmptyString(biz.name, `${prefix}.business.name`, 2, 120);
    const bizDescription = assertNonEmptyString(
      biz.description,
      `${prefix}.business.description`,
      10,
      1000,
    );
    const bizPhone = assertNonEmptyString(biz.phone, `${prefix}.business.phone`, 6, 30);
    const bizAddress = assertNonEmptyString(biz.address, `${prefix}.business.address`, 5, 200);
    const bizCity = assertNonEmptyString(biz.city, `${prefix}.business.city`, 2, 80);

    if (typeof biz.imageUrl !== 'string' || !isValidImageSource(biz.imageUrl)) {
      throw new Error(`Invalid seed data: ${prefix}.business.imageUrl must be a valid image source`);
    }
    const bizImageUrl = biz.imageUrl.trim();

    if (!Array.isArray(obj.offers) || obj.offers.length === 0) {
      throw new Error(`Invalid seed data: ${prefix}.offers must be a non-empty array`);
    }

    const seenOfferTitles = new Set<string>();
    const offers: InitialOfferSpec[] = [];
    for (let j = 0; j < obj.offers.length; j += 1) {
      const offer = validateOfferSpec(obj.offers[j], `${prefix}.offers[${j}]`);
      const normalizedTitle = offer.title.toLowerCase();
      if (seenOfferTitles.has(normalizedTitle)) {
        throw new Error(
          `Invalid seed data: duplicate offer title "${offer.title}" under ${prefix}`,
        );
      }
      seenOfferTitles.add(normalizedTitle);
      offers.push(offer);
    }

    validated.push({
      firstName,
      lastName,
      email,
      phone,
      business: {
        name: bizName,
        description: bizDescription,
        phone: bizPhone,
        address: bizAddress,
        city: bizCity,
        imageUrl: bizImageUrl,
      },
      offers,
    });
  }

  return validated;
}

function resolveInitialPartnersPath(customPath?: string): string {
  if (customPath) {
    if (!existsSync(customPath)) {
      throw new Error(`Unable to locate initial partners file at ${customPath}`);
    }
    return customPath;
  }

  const candidates = [
    resolve(import.meta.dirname, '../../prisma/initial-partners.json'),
    resolve(process.cwd(), 'prisma/initial-partners.json'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Unable to locate initial-partners.json. Checked: ${candidates.join(', ')}`,
  );
}

export async function loadInitialPartners(customPath?: string): Promise<InitialPartnerSpec[]> {
  const filePath = resolveInitialPartnersPath(customPath);
  const raw = await readFile(filePath, 'utf8');

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch (error) {
    throw new Error(
      `Failed to parse JSON in ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  return validateInitialPartners(parsed, filePath);
}

function hashPartnerPassword(plainPassword: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plainPassword, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

@Injectable()
export class DatabaseBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DatabaseBootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    // Strictly opt-in: never unexpectedly seed when DB_BOOTSTRAP_PARTNERS is absent or false
    if (
      process.env.NODE_ENV === 'test' ||
      Boolean(process.env.VITEST) ||
      process.env.DB_BOOTSTRAP_PARTNERS?.trim() !== 'true'
    ) {
      return;
    }

    await this.bootstrapInitialPartners();
  }

  /**
   * Executes idempotent, non-destructive SQL inserts for initial demo Partner businesses and offers.
   * - Never creates fake Customer accounts.
   * - Never attaches a demo Business to an existing non-PARTNER (e.g. CUSTOMER) account.
   * - Never attaches demo offers to or modifies an unrelated existing PARTNER business.
   * - Never overwrites modified demo offers, pickup windows, inventory, or reservation history.
   */
  async bootstrapInitialPartners(customFilePath?: string): Promise<{
    partnersEnsured: number;
    partnersSkippedRoleMismatch: number;
    partnersSkippedBusinessMismatch: number;
    offersInserted: number;
  }> {
    const initialPartners = await loadInitialPartners(customFilePath);
    const defaultPasswordHash = hashPartnerPassword('DemoPass123!');
    let partnersEnsured = 0;
    let partnersSkippedRoleMismatch = 0;
    let partnersSkippedBusinessMismatch = 0;
    let offersInserted = 0;

    await this.prisma.$transaction(async (tx) => {
      for (const partner of initialPartners) {
        const candidateUserId = randomUUID();

        const userInserted = await tx.$executeRaw`
          INSERT INTO "User" (
            "id", "firstName", "lastName", "email", "passwordHash", "phone", "role", "createdAt", "updatedAt"
          )
          VALUES (
            ${candidateUserId},
            ${partner.firstName},
            ${partner.lastName},
            ${partner.email},
            ${defaultPasswordHash},
            ${partner.phone},
            CAST('PARTNER' AS "Role"),
            NOW(),
            NOW()
          )
          ON CONFLICT ("email") DO NOTHING
        `;

        const userRows = await tx.$queryRaw<Array<{ id: string; role: string }>>`
          SELECT "id", "role"::text AS "role" FROM "User" WHERE "email" = ${partner.email} LIMIT 1
        `;
        const userRow = userRows[0];
        if (!userRow) {
          continue;
        }

        // Guard against email collision with an existing non-PARTNER (e.g. CUSTOMER) account
        if (userRow.role !== 'PARTNER') {
          partnersSkippedRoleMismatch += 1;
          this.logger.warn(
            'Skipping demo partner bootstrap due to existing account with non-PARTNER role',
            {
              email: partner.email,
              existingRole: userRow.role,
            },
          );
          continue;
        }

        const ownerId = userRow.id;
        const existingBusinessRows = await tx.$queryRaw<
          Array<{ id: string; name: string; city: string }>
        >`
          SELECT "id", "name", "city" FROM "Business" WHERE "ownerId" = ${ownerId} LIMIT 1
        `;
        const existingBusiness = existingBusinessRows[0];

        let businessId: string | undefined;
        if (Number(userInserted) === 0) {
          // Pre-existing PARTNER account: only reuse when ownership and demo business identity match safely
          if (
            !existingBusiness ||
            existingBusiness.name !== partner.business.name ||
            existingBusiness.city !== partner.business.city
          ) {
            partnersSkippedBusinessMismatch += 1;
            this.logger.warn(
              'Skipping demo partner bootstrap because existing PARTNER account owns a different or unverified business',
              {
                email: partner.email,
                expectedBusinessName: partner.business.name,
                expectedCity: partner.business.city,
                existingBusinessName: existingBusiness?.name ?? null,
                existingCity: existingBusiness?.city ?? null,
              },
            );
            continue;
          }
          businessId = existingBusiness.id;
        } else if (existingBusiness) {
          businessId = existingBusiness.id;
        } else {
          const candidateBusinessId = randomUUID();
          await tx.$executeRaw`
            INSERT INTO "Business" (
              "id", "ownerId", "name", "description", "phone", "address", "city", "imageUrl", "createdAt", "updatedAt"
            )
            VALUES (
              ${candidateBusinessId},
              ${ownerId},
              ${partner.business.name},
              ${partner.business.description},
              ${partner.business.phone},
              ${partner.business.address},
              ${partner.business.city},
              ${partner.business.imageUrl},
              NOW(),
              NOW()
            )
            ON CONFLICT ("ownerId") DO NOTHING
          `;

          const businessRows = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "Business" WHERE "ownerId" = ${ownerId} LIMIT 1
          `;
          businessId = businessRows[0]?.id;
        }

        if (!businessId) {
          continue;
        }

        partnersEnsured += 1;

        for (const offer of partner.offers) {
          const pickupStartAt = hoursFromNow(offer.pickupStartOffsetHours);
          const pickupEndAt = hoursFromNow(offer.pickupEndOffsetHours);
          const discountBasisPoints = computeDiscountBasisPoints(
            offer.originalPriceKurus,
            offer.discountedPriceKurus,
          );
          const candidateOfferId = randomUUID();

          const inserted = await tx.$executeRaw`
            INSERT INTO "Offer" (
              "id",
              "businessId",
              "title",
              "description",
              "category",
              "imageUrl",
              "originalPriceKurus",
              "discountedPriceKurus",
              "discountBasisPoints",
              "totalQuantity",
              "availableQuantity",
              "pickupStartAt",
              "pickupEndAt",
              "status",
              "createdAt",
              "updatedAt"
            )
            SELECT
              ${candidateOfferId},
              ${businessId},
              ${offer.title},
              ${offer.description},
              CAST(${offer.category} AS "OfferCategory"),
              ${offer.imageUrl},
              ${offer.originalPriceKurus},
              ${offer.discountedPriceKurus},
              ${discountBasisPoints},
              ${offer.totalQuantity},
              ${offer.totalQuantity},
              ${pickupStartAt},
              ${pickupEndAt},
              CAST('ACTIVE' AS "OfferStatus"),
              NOW(),
              NOW()
            WHERE NOT EXISTS (
              SELECT 1 FROM "Offer" WHERE "businessId" = ${businessId} AND "title" = ${offer.title}
            )
          `;

          if (inserted > 0) {
            offersInserted += Number(inserted);
          }
        }
      }
    });

    this.logger.log('Initial partner data verified/bootstrapped in PostgreSQL', {
      partnersEnsured,
      partnersSkippedRoleMismatch,
      partnersSkippedBusinessMismatch,
      offersInserted,
    });

    return {
      partnersEnsured,
      partnersSkippedRoleMismatch,
      partnersSkippedBusinessMismatch,
      offersInserted,
    };
  }
}
