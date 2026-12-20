import type {
  AuthUser,
  MarketplaceStatsResponse,
  OfferCategory,
  OfferItem,
  OfferStatus,
  PaginatedOffersResponse,
  PaginatedReservationsResponse,
  PartnerDashboardResponse,
  ReservationItem,
  ReservationStatus,
  UserRole,
  VerifiedPickupReservation,
} from "./types";

export class ApiError extends Error {
  statusCode: number;
  details: string[];

  constructor(statusCode: number, message: string, details: string[] = []) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function getPublicApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001").replace(/\/+$/, "");
}

export function getServerApiBaseUrl(): string {
  return (
    process.env.INTERNAL_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:3001"
  ).replace(/\/+$/, "");
}

function getBaseUrl(): string {
  return typeof window === "undefined" ? getServerApiBaseUrl() : getPublicApiBaseUrl();
}

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    if (typeof payload === "object" && payload !== null) {
      const errObj = payload as { message?: string | string[]; error?: string };
      const messages = Array.isArray(errObj.message)
        ? errObj.message
        : errObj.message
          ? [errObj.message]
          : [errObj.error ?? `Request failed (${response.status})`];
      throw new ApiError(response.status, messages[0], messages);
    }
    throw new ApiError(response.status, `Request failed with status ${response.status}`);
  }

  return payload as T;
}

function logServerApiError(method: string, path: string, statusCode: number, errorName: string): void {
  if (typeof window !== "undefined") {
    return;
  }
  const safePath = path.split("?")[0] ?? "/";
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "error",
      service: "lastcall-frontend",
      environment: process.env.NODE_ENV ?? "production",
      message: "SSR backend API request failed",
      method: method.toUpperCase(),
      route: safePath,
      statusCode,
      error: errorName,
    }),
  );
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const url = `${getBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
      cache: options.cache ?? "no-store",
    });
  } catch (err) {
    const errorName = err instanceof Error ? err.name : "FetchError";
    logServerApiError(method, path, 0, errorName);
    throw err;
  }

  if (!response.ok && response.status >= 500) {
    logServerApiError(method, path, response.status, "HttpServerError");
  }

  return parseResponse<T>(response);
}

// --- Auth API ---
export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  role: UserRole;
  business?: {
    name: string;
    description: string;
    phone: string;
    address: string;
    city: string;
    imageUrl?: string;
  };
}

export const authApi = {
  me: (options?: { signal?: AbortSignal }) =>
    apiRequest<{ user: AuthUser }>("/api/v1/auth/me", { signal: options?.signal }),
  login: (email: string, password: string) =>
    apiRequest<{ user: AuthUser }>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: RegisterPayload) =>
    apiRequest<{ user: AuthUser }>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    apiRequest<{ message: string }>("/api/v1/auth/logout", {
      method: "POST",
    }),
};

// --- Businesses API ---
export interface UpdateBusinessPayload {
  name?: string;
  description?: string;
  phone?: string;
  address?: string;
  city?: string;
  imageUrl?: string | null;
}

export const businessesApi = {
  listCities: (options?: { signal?: AbortSignal }) =>
    apiRequest<{ cities: string[] }>("/api/v1/businesses/cities", { signal: options?.signal }),
  getMyDashboard: (options?: { signal?: AbortSignal }) =>
    apiRequest<PartnerDashboardResponse>("/api/v1/businesses/me", { signal: options?.signal }),
  updateMyBusiness: (payload: UpdateBusinessPayload) =>
    apiRequest<{ business: PartnerDashboardResponse["business"] }>("/api/v1/businesses/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};

// --- Offers API ---
export interface OffersFilterParams {
  search?: string;
  category?: OfferCategory | "";
  city?: string;
  maxPriceKurus?: number;
  availableOnly?: boolean;
  sortBy?: "pickupSoon" | "priceAsc" | "discountDesc" | "newest";
  page?: number;
  limit?: number;
}

export interface CreateOfferPayload {
  title: string;
  description: string;
  category: OfferCategory;
  imageUrl?: string;
  originalPriceKurus: number;
  discountedPriceKurus: number;
  totalQuantity: number;
  pickupStartAt: string;
  pickupEndAt: string;
  status?: "ACTIVE" | "DRAFT";
}

export interface UpdateOfferPayload {
  title?: string;
  description?: string;
  category?: OfferCategory;
  imageUrl?: string | null;
  originalPriceKurus?: number;
  discountedPriceKurus?: number;
  totalQuantity?: number;
  pickupStartAt?: string;
  pickupEndAt?: string;
  status?: OfferStatus;
}

export const offersApi = {
  getStats: (options?: { signal?: AbortSignal }) =>
    apiRequest<MarketplaceStatsResponse>("/api/v1/offers/stats", { signal: options?.signal }),
  listPublic: (params: OffersFilterParams = {}, options?: { signal?: AbortSignal }) => {
    const sp = new URLSearchParams();
    if (params.search) sp.set("search", params.search);
    if (params.category) sp.set("category", params.category);
    if (params.city) sp.set("city", params.city);
    if (params.maxPriceKurus) sp.set("maxPriceKurus", String(params.maxPriceKurus));
    if (params.availableOnly) sp.set("availableOnly", "true");
    if (params.sortBy) sp.set("sortBy", params.sortBy);
    if (params.page) sp.set("page", String(params.page));
    if (params.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return apiRequest<PaginatedOffersResponse>(`/api/v1/offers${qs ? `?${qs}` : ""}`, {
      signal: options?.signal,
    });
  },
  listPartnerMine: (
    params: { status?: OfferStatus | ""; page?: number; limit?: number } = {},
    options?: { signal?: AbortSignal },
  ) => {
    const sp = new URLSearchParams();
    if (params.status) sp.set("status", params.status);
    sp.set("page", String(params.page ?? 1));
    sp.set("limit", String(params.limit ?? 50));
    return apiRequest<PaginatedOffersResponse>(`/api/v1/offers/partner/me?${sp.toString()}`, {
      signal: options?.signal,
    });
  },
  getById: (id: string, options?: { signal?: AbortSignal }) =>
    apiRequest<{ offer: OfferItem }>(`/api/v1/offers/${id}`, { signal: options?.signal }),
  create: (payload: CreateOfferPayload) =>
    apiRequest<{ offer: OfferItem }>("/api/v1/offers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: UpdateOfferPayload) =>
    apiRequest<{ offer: OfferItem }>(`/api/v1/offers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  updateStatus: (id: string, status: OfferStatus) =>
    apiRequest<{ offer: OfferItem }>(`/api/v1/offers/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
};

// --- Reservations API ---
export interface ReservationsQueryParams {
  status?: ReservationStatus | "";
  scope?: "active" | "history";
  search?: string;
  page?: number;
  limit?: number;
}

export const reservationsApi = {
  create: (offerId: string, quantity: number) =>
    apiRequest<{ reservation: ReservationItem }>("/api/v1/reservations", {
      method: "POST",
      body: JSON.stringify({ offerId, quantity }),
    }),
  listMine: (params: ReservationsQueryParams = {}, options?: { signal?: AbortSignal }) => {
    const sp = new URLSearchParams();
    if (params.status) sp.set("status", params.status);
    if (params.scope) sp.set("scope", params.scope);
    if (params.page) sp.set("page", String(params.page));
    if (params.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return apiRequest<PaginatedReservationsResponse>(
      `/api/v1/reservations/my${qs ? `?${qs}` : ""}`,
      { signal: options?.signal },
    );
  },
  listPartner: (params: ReservationsQueryParams = {}, options?: { signal?: AbortSignal }) => {
    const sp = new URLSearchParams();
    if (params.status) sp.set("status", params.status);
    if (params.search) sp.set("search", params.search);
    if (params.page) sp.set("page", String(params.page));
    if (params.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return apiRequest<PaginatedReservationsResponse>(
      `/api/v1/reservations/partner${qs ? `?${qs}` : ""}`,
      { signal: options?.signal },
    );
  },
  cancel: (id: string) =>
    apiRequest<{ reservation: ReservationItem }>(`/api/v1/reservations/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: "CANCELLED" }),
    }),
  verifyPickup: (pickupCode: string) =>
    apiRequest<{ reservation: VerifiedPickupReservation }>("/api/v1/reservations/verify-pickup", {
      method: "POST",
      body: JSON.stringify({ pickupCode }),
    }),
};
