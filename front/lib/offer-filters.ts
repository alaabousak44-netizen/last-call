import type { OfferCategory } from "./types";

export type OfferSortBy = "pickupSoon" | "priceAsc" | "discountDesc" | "newest";

export interface AppliedOfferFilters {
  search: string;
  city: string;
  category: OfferCategory | "";
  sortBy: OfferSortBy;
  availableOnly: boolean;
  maxPriceKurus: string;
  page: number;
}

const VALID_CATEGORIES = new Set<string>(["BAKERY", "MEALS", "PASTRIES", "GROCERIES", "OTHER"]);
const VALID_SORTS = new Set<string>(["pickupSoon", "priceAsc", "discountDesc", "newest"]);

export const DEFAULT_OFFER_FILTERS: AppliedOfferFilters = {
  search: "",
  city: "",
  category: "",
  sortBy: "newest",
  availableOnly: false,
  maxPriceKurus: "",
  page: 1,
};

export function parseOfferFiltersFromSearchParams(
  params: Pick<URLSearchParams, "get">,
): AppliedOfferFilters {
  const rawCategory = (params.get("category") ?? "").trim().toUpperCase();
  const rawSort = (params.get("sortBy") ?? "").trim();
  const rawMaxPrice = (params.get("maxPriceKurus") ?? "").trim();
  const parsedMaxPrice = Number.parseInt(rawMaxPrice, 10);
  const rawPage = Number.parseInt(params.get("page") ?? "1", 10);

  return {
    search: (params.get("search") ?? "").trim(),
    city: (params.get("city") ?? "").trim(),
    category: VALID_CATEGORIES.has(rawCategory) ? (rawCategory as OfferCategory) : "",
    sortBy: VALID_SORTS.has(rawSort) ? (rawSort as OfferSortBy) : "newest",
    availableOnly: params.get("availableOnly") === "true",
    maxPriceKurus:
      Number.isInteger(parsedMaxPrice) && parsedMaxPrice >= 100 ? String(parsedMaxPrice) : "",
    page: Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1,
  };
}

export function serializeOfferFiltersToQueryString(filters: AppliedOfferFilters): string {
  const sp = new URLSearchParams();
  if (filters.search.trim()) sp.set("search", filters.search.trim());
  if (filters.category) sp.set("category", filters.category);
  if (filters.city.trim()) sp.set("city", filters.city.trim());
  if (filters.sortBy !== "newest") sp.set("sortBy", filters.sortBy);
  if (filters.availableOnly) sp.set("availableOnly", "true");
  if (filters.maxPriceKurus) sp.set("maxPriceKurus", filters.maxPriceKurus);
  if (filters.page > 1) sp.set("page", String(filters.page));
  return sp.toString();
}
