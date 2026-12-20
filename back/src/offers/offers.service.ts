import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { OfferStatus, Prisma, Role } from '@prisma/client';
import type { AuthenticatedUser } from '../common/types/authenticated-user.type.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOfferDto } from './dto/create-offer.dto.js';
import { QueryOffersDto, QueryPartnerOffersDto } from './dto/query-offers.dto.js';
import { UpdateOfferStatusDto } from './dto/update-offer-status.dto.js';
import { UpdateOfferDto } from './dto/update-offer.dto.js';

const OFFER_INCLUDE = {
  business: {
    select: {
      id: true,
      name: true,
      description: true,
      phone: true,
      address: true,
      city: true,
      imageUrl: true,
    },
  },
} as const;

type OfferWithBusiness = Prisma.OfferGetPayload<{ include: typeof OFFER_INCLUDE }>;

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

export function computeDiscountBasisPoints(
  originalPriceKurus: number,
  discountedPriceKurus: number,
): number {
  if (originalPriceKurus <= 0 || discountedPriceKurus >= originalPriceKurus) {
    return 1;
  }
  const raw = Math.round(
    ((originalPriceKurus - discountedPriceKurus) * 10_000) / originalPriceKurus,
  );
  return Math.max(1, Math.min(9999, raw));
}

@Injectable()
export class OffersService {
  private readonly logger = new Logger(OffersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getMarketplaceStats() {
    const now = new Date();
    const activeAvailableWhere: Prisma.OfferWhereInput = {
      status: OfferStatus.ACTIVE,
      pickupEndAt: { gt: now },
      availableQuantity: { gt: 0 },
    };

    const [activeAggregate, partnerBusinessesCount, distinctCities] = await Promise.all([
      this.prisma.offer.aggregate({
        where: activeAvailableWhere,
        _count: { _all: true },
        _avg: { discountBasisPoints: true },
        _sum: { availableQuantity: true },
      }),
      this.prisma.business.count(),
      this.prisma.business.findMany({
        select: { city: true },
        distinct: ['city'],
      }),
    ]);

    const activeOffersCount = activeAggregate._count._all;
    const avgDiscountPercent =
      activeOffersCount > 0 && activeAggregate._avg.discountBasisPoints !== null
        ? Math.round(activeAggregate._avg.discountBasisPoints / 100)
        : 0;

    return {
      activeOffersCount,
      partnerBusinessesCount,
      citiesCount: distinctCities.length,
      avgDiscountPercent,
      availableBasketsCount: activeAggregate._sum.availableQuantity ?? 0,
    };
  }

  async listPublicOffers(query: QueryOffersDto) {
    const now = new Date();
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const skip = (page - 1) * limit;

    const where: Prisma.OfferWhereInput = {
      status: OfferStatus.ACTIVE,
      pickupEndAt: { gt: now },
      ...(query.category ? { category: query.category } : {}),
      ...(query.maxPriceKurus !== undefined
        ? { discountedPriceKurus: { lte: query.maxPriceKurus } }
        : {}),
      ...(query.availableOnly ? { availableQuantity: { gt: 0 } } : {}),
      ...(query.city
        ? {
            business: {
              OR: [
                { city: { contains: query.city, mode: 'insensitive' } },
                { address: { contains: query.city, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
              { business: { name: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const sortBy = query.sortBy ?? 'pickupSoon';

    // All sort modes execute directly in PostgreSQL with stable tie-breaking by `id`
    const orderBy: Prisma.OfferOrderByWithRelationInput[] =
      sortBy === 'discountDesc'
        ? [{ discountBasisPoints: 'desc' }, { discountedPriceKurus: 'asc' }, { id: 'asc' }]
        : sortBy === 'priceAsc'
          ? [{ discountedPriceKurus: 'asc' }, { id: 'asc' }]
          : sortBy === 'newest'
            ? [{ createdAt: 'desc' }, { id: 'asc' }]
            : [{ pickupStartAt: 'asc' }, { id: 'asc' }];

    const [rows, total] = await Promise.all([
      this.prisma.offer.findMany({
        where,
        include: OFFER_INCLUDE,
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.offer.count({ where }),
    ]);

    return {
      items: rows.map((offer) => this.formatOffer(offer, now)),
      meta: this.buildPaginationMeta(page, limit, total),
    };
  }

  async listPartnerOffers(user: AuthenticatedUser, query: QueryPartnerOffersDto) {
    const business = await this.requirePartnerBusiness(user.id);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const now = new Date();

    const where: Prisma.OfferWhereInput = {
      businessId: business.id,
      ...(query.status ? { status: query.status } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.offer.findMany({
        where,
        include: {
          ...OFFER_INCLUDE,
          _count: {
            select: { reservations: true },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.offer.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        ...this.formatOffer(row, now),
        reservationsCount: row._count.reservations,
      })),
      meta: this.buildPaginationMeta(page, limit, total),
    };
  }

  async getOfferById(id: string, viewer?: AuthenticatedUser) {
    const offer = await this.prisma.offer.findUnique({
      where: { id },
      include: OFFER_INCLUDE,
    });

    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    const isOwner = Boolean(
      viewer?.role === Role.PARTNER && viewer.business && viewer.business.id === offer.businessId,
    );

    // Only ACTIVE offers are visible publicly; DRAFT, PAUSED, and ARCHIVED are restricted to the owning Partner
    if (offer.status !== OfferStatus.ACTIVE && !isOwner) {
      throw new NotFoundException('Offer not found');
    }

    return {
      offer: this.formatOffer(offer, new Date()),
    };
  }

  async createOffer(user: AuthenticatedUser, dto: CreateOfferDto) {
    const business = await this.requirePartnerBusiness(user.id);

    const pickupStartAt = new Date(dto.pickupStartAt);
    const pickupEndAt = new Date(dto.pickupEndAt);
    const now = new Date();

    this.validatePricing(dto.originalPriceKurus, dto.discountedPriceKurus);
    this.validatePickupWindow(pickupStartAt, pickupEndAt, now);

    const status = dto.status ?? OfferStatus.ACTIVE;
    const discountBasisPoints = computeDiscountBasisPoints(
      dto.originalPriceKurus,
      dto.discountedPriceKurus,
    );

    const created = await this.prisma.offer.create({
      data: {
        businessId: business.id,
        title: dto.title,
        description: dto.description,
        category: dto.category,
        imageUrl: dto.imageUrl ?? null,
        originalPriceKurus: dto.originalPriceKurus,
        discountedPriceKurus: dto.discountedPriceKurus,
        discountBasisPoints,
        totalQuantity: dto.totalQuantity,
        availableQuantity: dto.totalQuantity,
        pickupStartAt,
        pickupEndAt,
        status,
      },
      include: OFFER_INCLUDE,
    });

    this.logger.log('OFFER_CREATED', {
      offerId: created.id,
      businessId: business.id,
      status: created.status,
      totalQuantity: created.totalQuantity,
      discountedPriceKurus: created.discountedPriceKurus,
    });

    return {
      offer: this.formatOffer(created, now),
    };
  }

  async updateOffer(user: AuthenticatedUser, offerId: string, dto: UpdateOfferDto) {
    const business = await this.requirePartnerBusiness(user.id);
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      // Acquire a row-level FOR UPDATE lock to serialize offer edits with concurrent reservations and cancellations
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
        WHERE "id" = ${offerId}
        FOR UPDATE
      `;
      const existing = lockedRows[0];

      if (!existing) {
        throw new NotFoundException('Offer not found');
      }

      if (existing.businessId !== business.id) {
        throw new ForbiddenException('You can only modify offers belonging to your own business');
      }

      const nextOriginalPrice = dto.originalPriceKurus ?? existing.originalPriceKurus;
      const nextDiscountedPrice = dto.discountedPriceKurus ?? existing.discountedPriceKurus;
      this.validatePricing(nextOriginalPrice, nextDiscountedPrice);
      const nextDiscountBasisPoints = computeDiscountBasisPoints(
        nextOriginalPrice,
        nextDiscountedPrice,
      );

      const nextPickupStart = dto.pickupStartAt
        ? new Date(dto.pickupStartAt)
        : existing.pickupStartAt;
      const nextPickupEnd = dto.pickupEndAt ? new Date(dto.pickupEndAt) : existing.pickupEndAt;
      const nextStatus = dto.status ?? existing.status;

      if (nextPickupStart >= nextPickupEnd) {
        throw new BadRequestException('Pickup start time must be strictly before pickup end time');
      }

      if (nextStatus === OfferStatus.ACTIVE && nextPickupEnd <= now) {
        throw new BadRequestException(
          'Cannot keep or publish an offer whose pickup window has ended',
        );
      }

      let nextAvailableQuantity = existing.availableQuantity;
      if (dto.totalQuantity !== undefined) {
        const reservedQuantity = Math.max(0, existing.totalQuantity - existing.availableQuantity);
        if (dto.totalQuantity < reservedQuantity) {
          throw new BadRequestException(
            `Total quantity cannot be lower than already reserved quantity (${reservedQuantity})`,
          );
        }
        nextAvailableQuantity = dto.totalQuantity - reservedQuantity;
      }

      return tx.offer.update({
        where: { id: existing.id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
          originalPriceKurus: nextOriginalPrice,
          discountedPriceKurus: nextDiscountedPrice,
          discountBasisPoints: nextDiscountBasisPoints,
          ...(dto.totalQuantity !== undefined
            ? {
                totalQuantity: dto.totalQuantity,
                availableQuantity: nextAvailableQuantity,
              }
            : {}),
          pickupStartAt: nextPickupStart,
          pickupEndAt: nextPickupEnd,
          status: nextStatus,
        },
        include: OFFER_INCLUDE,
      });
    });

    this.logger.log('OFFER_UPDATED', {
      offerId: updated.id,
      businessId: business.id,
      status: updated.status,
    });

    return {
      offer: this.formatOffer(updated, now),
    };
  }

  async updateOfferStatus(
    user: AuthenticatedUser,
    offerId: string,
    dto: UpdateOfferStatusDto,
  ) {
    const business = await this.requirePartnerBusiness(user.id);
    const now = new Date();

    const { previousStatus, updated } = await this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; businessId: string; pickupEndAt: Date; status: OfferStatus }>
      >`
        SELECT "id", "businessId", "pickupEndAt", "status"
        FROM "Offer"
        WHERE "id" = ${offerId}
        FOR UPDATE
      `;
      const existing = lockedRows[0];

      if (!existing) {
        throw new NotFoundException('Offer not found');
      }

      if (existing.businessId !== business.id) {
        throw new ForbiddenException('You can only manage offers belonging to your own business');
      }

      if (dto.status === OfferStatus.ACTIVE && existing.pickupEndAt <= now) {
        throw new BadRequestException(
          'Pickup window has already ended. Update pickup times before publishing this offer.',
        );
      }

      const nextOffer = await tx.offer.update({
        where: { id: existing.id },
        data: { status: dto.status },
        include: OFFER_INCLUDE,
      });

      return { previousStatus: existing.status, updated: nextOffer };
    });

    this.logger.log('OFFER_STATUS_CHANGED', {
      offerId: updated.id,
      businessId: business.id,
      previousStatus,
      newStatus: updated.status,
    });

    return {
      offer: this.formatOffer(updated, now),
    };
  }

  validatePricing(originalPriceKurus: number, discountedPriceKurus: number): void {
    if (originalPriceKurus <= 0 || discountedPriceKurus <= 0) {
      throw new BadRequestException('Prices must be positive integer kuruş values');
    }
    if (discountedPriceKurus >= originalPriceKurus) {
      throw new BadRequestException('Discounted price must be lower than the original price');
    }
  }

  validatePickupWindow(pickupStartAt: Date, pickupEndAt: Date, now: Date): void {
    if (Number.isNaN(pickupStartAt.getTime()) || Number.isNaN(pickupEndAt.getTime())) {
      throw new BadRequestException('Pickup start and end times must be valid dates');
    }
    if (pickupStartAt >= pickupEndAt) {
      throw new BadRequestException('Pickup start time must be strictly before pickup end time');
    }
    if (pickupEndAt <= now) {
      throw new BadRequestException('Pickup end time must be in the future');
    }
  }

  private async requirePartnerBusiness(ownerId: string) {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      select: { id: true, name: true },
    });

    if (!business) {
      throw new ForbiddenException('A registered business profile is required to manage offers');
    }
    return business;
  }

  private formatOffer(offer: OfferWithBusiness, now: Date) {
    const discountPercent = Math.round(
      ((offer.originalPriceKurus - offer.discountedPriceKurus) / offer.originalPriceKurus) * 100,
    );
    const isExpired = offer.pickupEndAt <= now;
    const isReservable =
      offer.status === OfferStatus.ACTIVE && !isExpired && offer.availableQuantity > 0;

    return {
      ...offer,
      discountPercent,
      isExpired,
      isReservable,
    };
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
