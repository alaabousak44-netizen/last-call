import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { OfferStatus, Prisma, ReservationStatus, Role } from '@prisma/client';
import type { AuthenticatedUser } from '../common/types/authenticated-user.type.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateReservationDto } from './dto/create-reservation.dto.js';
import { QueryReservationsDto } from './dto/query-reservations.dto.js';
import { UpdateReservationStatusDto } from './dto/update-reservation-status.dto.js';
import {
  normalizePickupCode,
  PICKUP_CODE_FORMAT_REGEX,
  type VerifyPickupCodeDto,
} from './dto/verify-pickup-code.dto.js';

const PICKUP_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const EXPIRATION_SWEEP_INTERVAL_MS = 60_000;
const MASKED_PICKUP_CODE = 'LC-••••••';

const RESERVATION_INCLUDE = {
  customer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
    },
  },
  offer: {
    include: {
      business: {
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          phone: true,
          imageUrl: true,
        },
      },
    },
  },
} as const;

const PARTNER_VERIFIED_INCLUDE = {
  customer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
  offer: {
    select: {
      id: true,
      title: true,
      category: true,
      pickupStartAt: true,
      pickupEndAt: true,
      business: {
        select: {
          id: true,
          name: true,
          city: true,
        },
      },
    },
  },
} as const;

interface LockedOfferRow {
  id: string;
  businessId: string;
  originalPriceKurus: number;
  discountedPriceKurus: number;
  totalQuantity: number;
  availableQuantity: number;
  pickupStartAt: Date;
  pickupEndAt: Date;
  status: OfferStatus;
}

interface CustomerSummaryRow {
  activeCount: bigint;
  completedCount: bigint;
  cancelledCount: bigint;
  expiredCount: bigint;
  totalCount: bigint;
  totalSavedKurus: bigint;
}

export function maskPartnerPickupCode(
  pickupCode: string,
  status: ReservationStatus,
): string {
  return status === ReservationStatus.PICKED_UP ? pickupCode : MASKED_PICKUP_CODE;
}

@Injectable()
export class ReservationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReservationsService.name);
  private sweepTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  protected getNow(): Date {
    return new Date();
  }

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST)) {
      return;
    }

    this.sweepTimer = setInterval(() => {
      void this.expireOverdueReservations().catch((error: unknown) => {
        this.logger.warn('Periodic reservation expiration sweep failed', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }, EXPIRATION_SWEEP_INTERVAL_MS);
    this.sweepTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }

  /**
   * Atomically transitions overdue RESERVED reservations (where offer.pickupEndAt <= now)
   * to EXPIRED without restoring sellable stock. Safe against races with pickup & cancellation.
   */
  async expireOverdueReservations(
    now: Date = this.getNow(),
    scope?: { customerId?: string; businessId?: string },
  ): Promise<number> {
    let count: number;
    if (scope?.customerId) {
      count = await this.prisma.$executeRaw`
        UPDATE "Reservation" AS r
        SET "status" = CAST('EXPIRED' AS "ReservationStatus"),
            "expiredAt" = COALESCE(r."expiredAt", ${now}),
            "updatedAt" = ${now}
        FROM "Offer" AS o
        WHERE r."offerId" = o."id"
          AND r."customerId" = ${scope.customerId}
          AND r."status" = CAST('RESERVED' AS "ReservationStatus")
          AND o."pickupEndAt" <= ${now}
      `;
    } else if (scope?.businessId) {
      count = await this.prisma.$executeRaw`
        UPDATE "Reservation" AS r
        SET "status" = CAST('EXPIRED' AS "ReservationStatus"),
            "expiredAt" = COALESCE(r."expiredAt", ${now}),
            "updatedAt" = ${now}
        FROM "Offer" AS o
        WHERE r."offerId" = o."id"
          AND o."businessId" = ${scope.businessId}
          AND r."status" = CAST('RESERVED' AS "ReservationStatus")
          AND o."pickupEndAt" <= ${now}
      `;
    } else {
      count = await this.prisma.$executeRaw`
        UPDATE "Reservation" AS r
        SET "status" = CAST('EXPIRED' AS "ReservationStatus"),
            "expiredAt" = COALESCE(r."expiredAt", ${now}),
            "updatedAt" = ${now}
        FROM "Offer" AS o
        WHERE r."offerId" = o."id"
          AND r."status" = CAST('RESERVED' AS "ReservationStatus")
          AND o."pickupEndAt" <= ${now}
      `;
    }

    if (count > 0) {
      this.logger.log('RESERVATIONS_EXPIRED', { expiredCount: count });
    }
    return count;
  }

  async createReservation(customer: AuthenticatedUser, dto: CreateReservationDto) {
    if (customer.role !== Role.CUSTOMER) {
      throw new ForbiddenException('Only customer accounts can reserve surplus offers');
    }

    const now = this.getNow();

    const reservation = await this.prisma.$transaction(async (tx) => {
      // Acquire row-level FOR UPDATE lock on the Offer to serialize with concurrent reservations and partner offer edits
      const lockedRows = await tx.$queryRaw<LockedOfferRow[]>`
        SELECT
          "id",
          "businessId",
          "originalPriceKurus",
          "discountedPriceKurus",
          "totalQuantity",
          "availableQuantity",
          "pickupStartAt",
          "pickupEndAt",
          "status"
        FROM "Offer"
        WHERE "id" = ${dto.offerId}
        FOR UPDATE
      `;
      const offer = lockedRows[0];

      if (!offer) {
        throw new NotFoundException('Offer not found');
      }

      if (offer.status !== OfferStatus.ACTIVE) {
        throw new BadRequestException('This offer is not currently active for reservations');
      }

      if (offer.pickupEndAt <= now) {
        throw new BadRequestException('The pickup window for this offer has already ended');
      }

      if (offer.availableQuantity < dto.quantity) {
        throw new BadRequestException(
          offer.availableQuantity === 0
            ? 'This offer is currently sold out'
            : `Only ${offer.availableQuantity} unit(s) remaining for this offer`,
        );
      }

      // Atomic conditional decrement enforces anti-overselling invariant even under concurrency
      const updated = await tx.offer.updateMany({
        where: {
          id: offer.id,
          status: OfferStatus.ACTIVE,
          pickupEndAt: { gt: now },
          availableQuantity: { gte: dto.quantity },
        },
        data: {
          availableQuantity: { decrement: dto.quantity },
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'Offer availability changed concurrently. Please refresh and try again.',
        );
      }

      const originalUnitPriceKurus = offer.originalPriceKurus;
      const discountedUnitPriceKurus = offer.discountedPriceKurus;
      const totalPriceKurus = discountedUnitPriceKurus * dto.quantity;

      // Retry pickup code generation in the unlikely case of a unique collision
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const pickupCode = this.generatePickupCode();
        try {
          return await tx.reservation.create({
            data: {
              customerId: customer.id,
              offerId: offer.id,
              quantity: dto.quantity,
              originalUnitPriceKurus,
              discountedUnitPriceKurus,
              totalPriceKurus,
              pickupCode,
              status: ReservationStatus.RESERVED,
            },
            include: RESERVATION_INCLUDE,
          });
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002' &&
            attempt < 4
          ) {
            continue;
          }
          throw error;
        }
      }

      throw new ConflictException('Could not allocate a unique pickup code');
    });

    // Never log pickup codes in plaintext
    this.logger.log('RESERVATION_CREATED', {
      reservationId: reservation.id,
      customerId: customer.id,
      offerId: reservation.offerId,
      quantity: reservation.quantity,
      totalPriceKurus: reservation.totalPriceKurus,
    });

    return { reservation };
  }

  async listCustomerReservations(customer: AuthenticatedUser, query: QueryReservationsDto) {
    const now = this.getNow();
    await this.expireOverdueReservations(now, { customerId: customer.id });

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const statusFilter: Prisma.ReservationWhereInput = query.status
      ? { status: query.status }
      : query.scope === 'active'
        ? { status: ReservationStatus.RESERVED }
        : query.scope === 'history'
          ? {
              status: {
                in: [
                  ReservationStatus.PICKED_UP,
                  ReservationStatus.CANCELLED,
                  ReservationStatus.EXPIRED,
                ],
              },
            }
          : {};

    const where: Prisma.ReservationWhereInput = {
      customerId: customer.id,
      ...statusFilter,
    };

    const [items, total, summaryRows] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        include: RESERVATION_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.reservation.count({ where }),
      this.prisma.$queryRaw<CustomerSummaryRow[]>`
        SELECT
          COUNT(*) FILTER (WHERE "status" = CAST('RESERVED' AS "ReservationStatus")) AS "activeCount",
          COUNT(*) FILTER (WHERE "status" = CAST('PICKED_UP' AS "ReservationStatus")) AS "completedCount",
          COUNT(*) FILTER (WHERE "status" = CAST('CANCELLED' AS "ReservationStatus")) AS "cancelledCount",
          COUNT(*) FILTER (WHERE "status" = CAST('EXPIRED' AS "ReservationStatus")) AS "expiredCount",
          COUNT(*) AS "totalCount",
          COALESCE(
            SUM(
              GREATEST(0, "originalUnitPriceKurus" - "discountedUnitPriceKurus") * "quantity"
            ) FILTER (
              WHERE "status" IN (
                CAST('RESERVED' AS "ReservationStatus"),
                CAST('PICKED_UP' AS "ReservationStatus")
              )
            ),
            0
          ) AS "totalSavedKurus"
        FROM "Reservation"
        WHERE "customerId" = ${customer.id}
      `,
    ]);

    const s = summaryRows[0];
    const summary = {
      activeCount: Number(s?.activeCount ?? 0n),
      completedCount: Number(s?.completedCount ?? 0n),
      cancelledCount: Number(s?.cancelledCount ?? 0n),
      expiredCount: Number(s?.expiredCount ?? 0n),
      totalCount: Number(s?.totalCount ?? 0n),
      totalSavedKurus: Number(s?.totalSavedKurus ?? 0n),
    };

    return {
      items,
      meta: this.buildPaginationMeta(page, limit, total),
      summary,
    };
  }

  async listPartnerReservations(partner: AuthenticatedUser, query: QueryReservationsDto) {
    const business = await this.prisma.business.findUnique({
      where: { ownerId: partner.id },
      select: { id: true },
    });

    if (!business) {
      throw new ForbiddenException('A business profile is required to view partner reservations');
    }

    const now = this.getNow();
    await this.expireOverdueReservations(now, { businessId: business.id });

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const normalizedSearchCode = query.search ? normalizePickupCode(query.search) : undefined;
    const isExactCodeSearch =
      typeof normalizedSearchCode === 'string' &&
      PICKUP_CODE_FORMAT_REGEX.test(normalizedSearchCode);

    const searchWhere: Prisma.ReservationWhereInput = query.search
      ? {
          OR: [
            // Never permit partial prefix enumeration of uncollected pickup codes
            ...(isExactCodeSearch
              ? [
                  {
                    AND: [
                      { status: ReservationStatus.PICKED_UP },
                      { pickupCode: normalizedSearchCode },
                    ],
                  },
                ]
              : []),
            { customer: { firstName: { contains: query.search, mode: 'insensitive' } } },
            { customer: { lastName: { contains: query.search, mode: 'insensitive' } } },
            { customer: { email: { contains: query.search, mode: 'insensitive' } } },
            { offer: { title: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {};

    const where: Prisma.ReservationWhereInput = {
      offer: { businessId: business.id },
      ...(query.status ? { status: query.status } : {}),
      ...(query.offerId ? { offerId: query.offerId } : {}),
      ...searchWhere,
    };

    const [rows, total] = await Promise.all([
      this.prisma.reservation.findMany({
        where,
        include: RESERVATION_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.reservation.count({ where }),
    ]);

    const items = rows.map((row) => ({
      ...row,
      pickupCode: maskPartnerPickupCode(row.pickupCode, row.status),
    }));

    return {
      items,
      meta: this.buildPaginationMeta(page, limit, total),
    };
  }

  /**
   * Verifies a customer's pickup code at the partner counter and transitions
   * RESERVED -> PICKED_UP atomically within the valid pickup window.
   */
  async verifyPickupByCode(partner: AuthenticatedUser, dto: VerifyPickupCodeDto) {
    if (partner.role !== Role.PARTNER) {
      throw new ForbiddenException('Only partner businesses can verify customer pickup codes');
    }

    const business = await this.prisma.business.findUnique({
      where: { ownerId: partner.id },
      select: { id: true },
    });

    if (!business) {
      throw new ForbiddenException('Business profile not found for this partner account');
    }

    const now = this.getNow();

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.reservation.findUnique({
        where: { pickupCode: dto.pickupCode },
        include: {
          offer: {
            select: {
              id: true,
              businessId: true,
              pickupStartAt: true,
              pickupEndAt: true,
            },
          },
        },
      });

      // Uniform 404 prevents cross-business code enumeration
      if (!existing || existing.offer.businessId !== business.id) {
        return { outcome: 'not_found' as const };
      }

      if (existing.status === ReservationStatus.PICKED_UP) {
        return { outcome: 'already_picked_up' as const };
      }

      if (existing.status === ReservationStatus.CANCELLED) {
        return { outcome: 'cancelled' as const };
      }

      if (existing.status === ReservationStatus.EXPIRED || now >= existing.offer.pickupEndAt) {
        if (existing.status === ReservationStatus.RESERVED) {
          await tx.reservation.updateMany({
            where: {
              id: existing.id,
              status: ReservationStatus.RESERVED,
            },
            data: {
              status: ReservationStatus.EXPIRED,
              expiredAt: now,
              updatedAt: now,
            },
          });
        }
        return { outcome: 'expired' as const };
      }

      if (now < existing.offer.pickupStartAt) {
        return { outcome: 'too_early' as const };
      }

      // Single atomic SQL guard enforces pickupStartAt <= now < pickupEndAt and prevents races
      const transitioned = await tx.$executeRaw`
        UPDATE "Reservation" AS r
        SET "status" = CAST('PICKED_UP' AS "ReservationStatus"),
            "pickedUpAt" = ${now},
            "updatedAt" = ${now}
        FROM "Offer" AS o
        WHERE r."id" = ${existing.id}
          AND r."offerId" = o."id"
          AND r."status" = CAST('RESERVED' AS "ReservationStatus")
          AND o."pickupStartAt" <= ${now}
          AND o."pickupEndAt" > ${now}
      `;

      if (transitioned !== 1) {
        const latest = await tx.reservation.findUnique({
          where: { id: existing.id },
          include: {
            offer: {
              select: {
                pickupStartAt: true,
                pickupEndAt: true,
              },
            },
          },
        });

        if (latest?.status === ReservationStatus.PICKED_UP) {
          return { outcome: 'already_picked_up' as const };
        }
        if (latest?.status === ReservationStatus.CANCELLED) {
          return { outcome: 'cancelled' as const };
        }
        if (
          latest &&
          (latest.status === ReservationStatus.EXPIRED || now >= latest.offer.pickupEndAt)
        ) {
          if (latest.status === ReservationStatus.RESERVED) {
            await tx.reservation.updateMany({
              where: {
                id: latest.id,
                status: ReservationStatus.RESERVED,
              },
              data: {
                status: ReservationStatus.EXPIRED,
                expiredAt: now,
                updatedAt: now,
              },
            });
          }
          return { outcome: 'expired' as const };
        }
        if (latest && now < latest.offer.pickupStartAt) {
          return { outcome: 'too_early' as const };
        }
        return { outcome: 'conflict' as const };
      }

      const confirmed = await tx.reservation.findUniqueOrThrow({
        where: { id: existing.id },
        include: PARTNER_VERIFIED_INCLUDE,
      });

      return { outcome: 'ok' as const, reservation: confirmed };
    });

    if (result.outcome === 'not_found') {
      throw new NotFoundException(
        'Invalid pickup code or no matching reservation found for your business',
      );
    }
    if (result.outcome === 'already_picked_up') {
      throw new ConflictException('This pickup code has already been used and collected');
    }
    if (result.outcome === 'cancelled') {
      throw new BadRequestException('This reservation was cancelled by the customer');
    }
    if (result.outcome === 'too_early') {
      throw new BadRequestException(
        'Pickup has not started yet. Collection can only be confirmed during the scheduled pickup window.',
      );
    }
    if (result.outcome === 'expired') {
      throw new BadRequestException(
        'The pickup window for this reservation has ended and the reservation has expired',
      );
    }
    if (result.outcome === 'conflict') {
      throw new ConflictException('Reservation status changed concurrently. Please try again.');
    }

    // Never log pickup codes in plaintext
    this.logger.log('RESERVATION_PICKED_UP', {
      reservationId: result.reservation.id,
      partnerId: partner.id,
      businessId: business.id,
      quantity: result.reservation.quantity,
    });

    return { reservation: result.reservation };
  }

  async updateReservationStatus(
    actor: AuthenticatedUser,
    reservationId: string,
    dto: UpdateReservationStatusDto,
  ) {
    if (dto.status === ReservationStatus.CANCELLED) {
      return this.cancelReservation(actor, reservationId);
    }

    throw new BadRequestException(
      'Partners must confirm collection via POST /api/v1/reservations/verify-pickup using the customer pickup code',
    );
  }

  private async cancelReservation(actor: AuthenticatedUser, reservationId: string) {
    if (actor.role !== Role.CUSTOMER) {
      throw new ForbiddenException('Only customers can cancel their own reservations');
    }

    const now = this.getNow();

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: {
          offer: {
            select: { id: true, pickupEndAt: true },
          },
        },
      });

      if (!existing) {
        return { outcome: 'not_found' as const };
      }

      if (existing.customerId !== actor.id) {
        return { outcome: 'forbidden' as const };
      }

      if (existing.status === ReservationStatus.PICKED_UP) {
        return { outcome: 'already_picked_up' as const };
      }

      if (existing.status === ReservationStatus.CANCELLED) {
        return { outcome: 'already_cancelled' as const };
      }

      if (existing.status === ReservationStatus.EXPIRED || now >= existing.offer.pickupEndAt) {
        if (existing.status === ReservationStatus.RESERVED) {
          await tx.reservation.updateMany({
            where: {
              id: existing.id,
              status: ReservationStatus.RESERVED,
            },
            data: {
              status: ReservationStatus.EXPIRED,
              expiredAt: now,
              updatedAt: now,
            },
          });
        }
        return { outcome: 'expired' as const };
      }

      // Lock the parent Offer row to serialize stock restoration with concurrent Partner edits
      await tx.$queryRaw`SELECT "id" FROM "Offer" WHERE "id" = ${existing.offerId} FOR UPDATE`;

      // Atomic guard prevents double-cancellation, double stock restoration, and post-window cancellation
      const transitioned = await tx.$executeRaw`
        UPDATE "Reservation" AS r
        SET "status" = CAST('CANCELLED' AS "ReservationStatus"),
            "cancelledAt" = ${now},
            "updatedAt" = ${now}
        FROM "Offer" AS o
        WHERE r."id" = ${existing.id}
          AND r."offerId" = o."id"
          AND r."status" = CAST('RESERVED' AS "ReservationStatus")
          AND o."pickupEndAt" > ${now}
      `;

      if (transitioned !== 1) {
        return { outcome: 'conflict' as const };
      }

      await tx.$executeRaw`
        UPDATE "Offer"
        SET "availableQuantity" = LEAST("totalQuantity", "availableQuantity" + ${existing.quantity}),
            "updatedAt" = ${now}
        WHERE "id" = ${existing.offerId}
      `;

      const updated = await tx.reservation.findUniqueOrThrow({
        where: { id: existing.id },
        include: RESERVATION_INCLUDE,
      });

      return { outcome: 'ok' as const, reservation: updated };
    });

    if (result.outcome === 'not_found') {
      throw new NotFoundException('Reservation not found');
    }
    if (result.outcome === 'forbidden') {
      throw new ForbiddenException('You can only cancel your own reservations');
    }
    if (result.outcome === 'already_picked_up') {
      throw new BadRequestException('Cannot cancel a reservation that has already been picked up');
    }
    if (result.outcome === 'already_cancelled') {
      throw new BadRequestException('This reservation has already been cancelled');
    }
    if (result.outcome === 'expired') {
      throw new BadRequestException(
        'Cannot cancel a reservation after the pickup window has ended',
      );
    }
    if (result.outcome === 'conflict') {
      throw new ConflictException('Reservation status changed concurrently');
    }

    this.logger.log('RESERVATION_CANCELLED', {
      reservationId: result.reservation.id,
      customerId: actor.id,
      offerId: result.reservation.offerId,
      restoredQuantity: result.reservation.quantity,
    });

    return { reservation: result.reservation };
  }

  generatePickupCode(): string {
    const bytes = randomBytes(6);
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += PICKUP_CODE_ALPHABET[bytes[i] % PICKUP_CODE_ALPHABET.length];
    }
    return `LC-${suffix}`;
  }

  private buildPaginationMeta(page: number, limit: number, total: number) {
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }
}
