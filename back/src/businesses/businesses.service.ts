import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OfferStatus, ReservationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  maskPartnerPickupCode,
  ReservationsService,
} from '../reservations/reservations.service.js';
import { UpdateBusinessDto } from './dto/update-business.dto.js';

@Injectable()
export class BusinessesService {
  private readonly logger = new Logger(BusinessesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reservationsService: ReservationsService,
  ) {}

  async getAvailableCities(): Promise<string[]> {
    const businesses = await this.prisma.business.findMany({
      select: { city: true },
      distinct: ['city'],
      orderBy: { city: 'asc' },
    });
    return businesses.map((b) => b.city);
  }

  async getMyBusinessDashboard(ownerId: string) {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
    });

    if (!business) {
      throw new NotFoundException('Business profile not found for this partner account');
    }

    const now = new Date();
    // Ensure overdue RESERVED reservations are transitioned to EXPIRED before aggregating KPIs
    await this.reservationsService.expireOverdueReservations(now, { businessId: business.id });

    const [offerStatusGroups, availableSurplusAgg, reservationGroups, recentRows] =
      await Promise.all([
        this.prisma.offer.groupBy({
          by: ['status'],
          where: { businessId: business.id },
          _count: { _all: true },
        }),
        this.prisma.offer.aggregate({
          where: {
            businessId: business.id,
            status: OfferStatus.ACTIVE,
            pickupEndAt: { gt: now },
          },
          _sum: { availableQuantity: true },
        }),
        this.prisma.reservation.groupBy({
          by: ['status'],
          where: { offer: { businessId: business.id } },
          _count: { _all: true },
          _sum: {
            totalPriceKurus: true,
            quantity: true,
          },
        }),
        this.prisma.reservation.findMany({
          where: { offer: { businessId: business.id } },
          select: {
            id: true,
            quantity: true,
            originalUnitPriceKurus: true,
            discountedUnitPriceKurus: true,
            totalPriceKurus: true,
            pickupCode: true,
            status: true,
            createdAt: true,
            pickedUpAt: true,
            cancelledAt: true,
            expiredAt: true,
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
              },
            },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          take: 6,
        }),
      ]);

    let activeOffers = 0;
    let pausedOffers = 0;
    let draftOffers = 0;
    let archivedOffers = 0;
    let totalOffers = 0;

    for (const group of offerStatusGroups) {
      totalOffers += group._count._all;
      if (group.status === OfferStatus.ACTIVE) {
        activeOffers = group._count._all;
      } else if (group.status === OfferStatus.PAUSED) {
        pausedOffers = group._count._all;
      } else if (group.status === OfferStatus.DRAFT) {
        draftOffers = group._count._all;
      } else if (group.status === OfferStatus.ARCHIVED) {
        archivedOffers = group._count._all;
      }
    }

    let totalReservations = 0;
    let pendingPickups = 0;
    let completedPickups = 0;
    let cancelledReservations = 0;
    let expiredReservations = 0;
    let realizedRevenueKurus = 0;
    let pendingRevenueKurus = 0;
    let rescuedUnits = 0;

    for (const group of reservationGroups) {
      totalReservations += group._count._all;
      if (group.status === ReservationStatus.RESERVED) {
        pendingPickups = group._count._all;
        pendingRevenueKurus = group._sum.totalPriceKurus ?? 0;
      } else if (group.status === ReservationStatus.PICKED_UP) {
        completedPickups = group._count._all;
        realizedRevenueKurus = group._sum.totalPriceKurus ?? 0;
        rescuedUnits = group._sum.quantity ?? 0;
      } else if (group.status === ReservationStatus.CANCELLED) {
        cancelledReservations = group._count._all;
      } else if (group.status === ReservationStatus.EXPIRED) {
        expiredReservations = group._count._all;
      }
    }

    const recentReservations = recentRows.map((row) => ({
      ...row,
      pickupCode: maskPartnerPickupCode(row.pickupCode, row.status),
    }));

    return {
      business,
      stats: {
        totalOffers,
        activeOffers,
        pausedOffers,
        draftOffers,
        archivedOffers,
        availableSurplusUnits: availableSurplusAgg._sum.availableQuantity ?? 0,
        totalReservations,
        pendingPickups,
        completedPickups,
        cancelledReservations,
        expiredReservations,
        rescuedUnits,
        realizedRevenueKurus,
        pendingRevenueKurus,
      },
      recentReservations,
    };
  }

  async updateMyBusiness(ownerId: string, dto: UpdateBusinessDto) {
    const existing = await this.prisma.business.findUnique({
      where: { ownerId },
    });

    if (!existing) {
      throw new NotFoundException('Business profile not found for this partner account');
    }

    const updated = await this.prisma.business.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
      },
    });

    this.logger.log('BUSINESS_UPDATED', {
      businessId: updated.id,
      ownerId,
    });

    return { business: updated };
  }
}
