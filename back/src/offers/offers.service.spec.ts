import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { OfferCategory, OfferStatus, Role } from '@prisma/client';
import type { AuthenticatedUser } from '../common/types/authenticated-user.type.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { computeDiscountBasisPoints, OffersService } from './offers.service.js';

function createMockPartner(businessId = 'biz-1'): AuthenticatedUser {
  return {
    id: 'user-partner-1',
    firstName: 'Mehmet',
    lastName: 'Yılmaz',
    email: 'bakery@demo.lastcall.com.tr',
    phone: '+90 216 345 11 20',
    role: Role.PARTNER,
    createdAt: new Date(),
    business: {
      id: businessId,
      name: 'Altın Fırın',
      city: 'Istanbul',
      address: 'Moda Caddesi No:42, Kadıköy',
      phone: '+90 216 345 11 20',
      description: 'Neighbourhood bakery',
      imageUrl: null,
    },
  };
}

describe('OffersService (unit)', () => {
  const futureStart = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const futureEnd = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();

  function buildService() {
    const prismaMock = {
      business: {
        findUnique: vi.fn().mockResolvedValue({ id: 'biz-1', name: 'Altın Fırın' }),
      },
      offer: {
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(),
    };

    const service = new OffersService(prismaMock as unknown as PrismaService);
    return { service, prismaMock };
  }

  it('computes discountBasisPoints accurately within [1, 9999]', () => {
    expect(computeDiscountBasisPoints(40000, 16500)).toBe(5875);
    expect(computeDiscountBasisPoints(20000, 10000)).toBe(5000);
  });

  it('rejects offer when discounted price is equal to or higher than original price', async () => {
    const { service } = buildService();

    await expect(
      service.createOffer(createMockPartner(), {
        title: 'Pastry Box',
        description: 'Fresh assorted pastries baked this morning.',
        category: OfferCategory.PASTRIES,
        originalPriceKurus: 12000,
        discountedPriceKurus: 12000,
        totalQuantity: 5,
        pickupStartAt: futureStart,
        pickupEndAt: futureEnd,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects offer when pickup start is not before pickup end', async () => {
    const { service } = buildService();

    await expect(
      service.createOffer(createMockPartner(), {
        title: 'Pastry Box',
        description: 'Fresh assorted pastries baked this morning.',
        category: OfferCategory.PASTRIES,
        originalPriceKurus: 15000,
        discountedPriceKurus: 7000,
        totalQuantity: 5,
        pickupStartAt: futureEnd,
        pickupEndAt: futureStart,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks partner from changing status of another business offer', async () => {
    const { service, prismaMock } = buildService();
    const txMock = {
      $queryRaw: vi.fn().mockResolvedValue([
        {
          id: 'offer-other',
          businessId: 'biz-other',
          status: OfferStatus.ACTIVE,
          pickupEndAt: new Date(futureEnd),
        },
      ]),
      offer: {
        update: vi.fn(),
      },
    };
    prismaMock.$transaction.mockImplementation(async (fn: (tx: typeof txMock) => Promise<unknown>) =>
      fn(txMock),
    );

    await expect(
      service.updateOfferStatus(createMockPartner('biz-1'), 'offer-other', {
        status: OfferStatus.PAUSED,
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(txMock.offer.update).not.toHaveBeenCalled();
  });

  it('hides DRAFT, PAUSED, and ARCHIVED offers from public visitors and non-owning partners', async () => {
    const { service, prismaMock } = buildService();
    const otherPartner = createMockPartner('biz-other');

    for (const nonPublicStatus of [OfferStatus.DRAFT, OfferStatus.PAUSED, OfferStatus.ARCHIVED]) {
      prismaMock.offer.findUnique.mockResolvedValue({
        id: 'offer-private',
        businessId: 'biz-1',
        originalPriceKurus: 20000,
        discountedPriceKurus: 9000,
        totalQuantity: 5,
        availableQuantity: 5,
        pickupStartAt: new Date(futureStart),
        pickupEndAt: new Date(futureEnd),
        status: nonPublicStatus,
        business: createMockPartner('biz-1').business,
      });

      await expect(service.getOfferById('offer-private')).rejects.toThrow(NotFoundException);
      await expect(service.getOfferById('offer-private', otherPartner)).rejects.toThrow(
        NotFoundException,
      );

      // Owning partner can view all private states
      const ownerRes = await service.getOfferById('offer-private', createMockPartner('biz-1'));
      expect(ownerRes.offer.status).toBe(nonPublicStatus);
    }
  });

  it('rejects reducing totalQuantity below already reserved quantity under row lock', async () => {
    const { service, prismaMock } = buildService();
    const txMock = {
      $queryRaw: vi.fn().mockResolvedValue([
        {
          id: 'offer-1',
          businessId: 'biz-1',
          originalPriceKurus: 15000,
          discountedPriceKurus: 7000,
          totalQuantity: 10,
          availableQuantity: 4, // 6 already reserved
          pickupStartAt: new Date(futureStart),
          pickupEndAt: new Date(futureEnd),
          status: OfferStatus.ACTIVE,
        },
      ]),
      offer: {
        update: vi.fn(),
      },
    };
    prismaMock.$transaction.mockImplementation(async (fn: (tx: typeof txMock) => Promise<unknown>) =>
      fn(txMock),
    );

    await expect(
      service.updateOffer(createMockPartner('biz-1'), 'offer-1', {
        totalQuantity: 5,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(txMock.offer.update).not.toHaveBeenCalled();
  });
});
