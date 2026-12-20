export type UserRole = "CUSTOMER" | "PARTNER";

export type OfferCategory =
  | "BAKERY"
  | "MEALS"
  | "PASTRIES"
  | "GROCERIES"
  | "OTHER";

export type OfferStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";

export type ReservationStatus = "RESERVED" | "PICKED_UP" | "CANCELLED" | "EXPIRED";

export interface BusinessSummary {
  id: string;
  name: string;
  description: string;
  phone: string;
  address: string;
  city: string;
  imageUrl: string | null;
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  createdAt: string;
  business: BusinessSummary | null;
}

export interface OfferItem {
  id: string;
  businessId: string;
  title: string;
  description: string;
  category: OfferCategory;
  imageUrl: string | null;
  originalPriceKurus: number;
  discountedPriceKurus: number;
  discountBasisPoints?: number;
  totalQuantity: number;
  availableQuantity: number;
  pickupStartAt: string;
  pickupEndAt: string;
  status: OfferStatus;
  createdAt: string;
  updatedAt: string;
  discountPercent: number;
  isExpired: boolean;
  isReservable: boolean;
  reservationsCount?: number;
  business: BusinessSummary;
}

export interface MarketplaceStatsResponse {
  activeOffersCount: number;
  partnerBusinessesCount: number;
  citiesCount: number;
  avgDiscountPercent: number;
  availableBasketsCount: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedOffersResponse {
  items: OfferItem[];
  meta: PaginationMeta;
}

export interface ReservationCustomerSummary {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string | null;
}

export interface ReservationItem {
  id: string;
  customerId: string;
  offerId: string;
  quantity: number;
  originalUnitPriceKurus: number;
  discountedUnitPriceKurus: number;
  totalPriceKurus: number;
  pickupCode: string;
  status: ReservationStatus;
  pickedUpAt: string | null;
  cancelledAt: string | null;
  expiredAt: string | null;
  createdAt: string;
  updatedAt: string;
  customer: ReservationCustomerSummary;
  offer: {
    id: string;
    title: string;
    description: string;
    category: OfferCategory;
    imageUrl: string | null;
    originalPriceKurus: number;
    discountedPriceKurus: number;
    pickupStartAt: string;
    pickupEndAt: string;
    status: OfferStatus;
    business: {
      id: string;
      name: string;
      address: string;
      city: string;
      phone: string;
      imageUrl: string | null;
    };
  };
}

export interface VerifiedPickupReservation {
  id: string;
  quantity: number;
  originalUnitPriceKurus: number;
  discountedUnitPriceKurus: number;
  totalPriceKurus: number;
  pickupCode: string;
  status: ReservationStatus;
  pickedUpAt: string | null;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
  };
  offer: {
    id: string;
    title: string;
    category: OfferCategory;
    pickupStartAt: string;
    pickupEndAt: string;
    business: {
      id: string;
      name: string;
      city: string;
    };
  };
}

export interface CustomerReservationsSummary {
  activeCount: number;
  completedCount: number;
  cancelledCount: number;
  expiredCount: number;
  totalCount: number;
  totalSavedKurus: number;
}

export interface PaginatedReservationsResponse {
  items: ReservationItem[];
  meta: PaginationMeta;
  summary?: CustomerReservationsSummary;
}

export interface PartnerDashboardStats {
  totalOffers: number;
  activeOffers: number;
  pausedOffers: number;
  draftOffers: number;
  archivedOffers: number;
  availableSurplusUnits: number;
  totalReservations: number;
  pendingPickups: number;
  completedPickups: number;
  cancelledReservations: number;
  expiredReservations: number;
  rescuedUnits: number;
  realizedRevenueKurus: number;
  pendingRevenueKurus: number;
}

export interface PartnerDashboardResponse {
  business: BusinessSummary;
  stats: PartnerDashboardStats;
  recentReservations: Array<{
    id: string;
    quantity: number;
    originalUnitPriceKurus: number;
    discountedUnitPriceKurus: number;
    totalPriceKurus: number;
    pickupCode: string;
    status: ReservationStatus;
    createdAt: string;
    pickedUpAt: string | null;
    cancelledAt: string | null;
    expiredAt: string | null;
    customer: {
      id: string;
      firstName: string;
      lastName: string;
    };
    offer: {
      id: string;
      title: string;
      category: OfferCategory;
      pickupStartAt: string;
      pickupEndAt: string;
    };
  }>;
}
