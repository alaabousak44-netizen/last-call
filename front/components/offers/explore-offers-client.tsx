"use client";

import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { OfferCard } from "@/components/offers/offer-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { OfferGridSkeleton } from "@/components/ui/skeletons";
import { businessesApi, offersApi } from "@/lib/api";
import { UI_COPY } from "@/lib/copy";
import { useMarketplaceSync } from "@/lib/live-sync";
import {
  DEFAULT_OFFER_FILTERS,
  parseOfferFiltersFromSearchParams,
  serializeOfferFiltersToQueryString,
  type AppliedOfferFilters,
  type OfferSortBy,
} from "@/lib/offer-filters";
import { clampPageToTotalPages, dedupeById } from "@/lib/pagination";
import type { OfferCategory, OfferItem, PaginationMeta } from "@/lib/types";

const CATEGORIES: Array<{ value: OfferCategory | ""; label: string }> = [
  { value: "", label: "All Categories" },
  { value: "BAKERY", label: UI_COPY.categories.BAKERY.label },
  { value: "MEALS", label: UI_COPY.categories.MEALS.label },
  { value: "PASTRIES", label: UI_COPY.categories.PASTRIES.label },
  { value: "GROCERIES", label: UI_COPY.categories.GROCERIES.label },
  { value: "OTHER", label: UI_COPY.categories.OTHER.label },
];

export function ExploreOffersClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();

  // URL searchParams are the single source of truth so browser Back/Forward always restores filters
  const applied = useMemo(
    () => parseOfferFiltersFromSearchParams(new URLSearchParams(searchParamsString)),
    [searchParamsString],
  );

  // Draft text inputs separated from applied filters so typing never fires per-keystroke API requests
  const [draftState, setDraftState] = useState<{
    syncedKey: string;
    search: string;
    city: string;
  }>({
    syncedKey: searchParamsString,
    search: applied.search,
    city: applied.city,
  });

  const draftSearch = draftState.syncedKey === searchParamsString ? draftState.search : applied.search;
  const draftCity = draftState.syncedKey === searchParamsString ? draftState.city : applied.city;

  const [cities, setCities] = useState<string[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);

  const requestKey = `${searchParamsString}|${reloadNonce}`;
  const [resultState, setResultState] = useState<{
    settledKey: string;
    offers: OfferItem[];
    meta: PaginationMeta | null;
    error: string | null;
  }>({
    settledKey: "",
    offers: [],
    meta: null,
    error: null,
  });

  const isLoading = resultState.settledKey !== requestKey;
  const activeRequestIdRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    businessesApi
      .listCities({ signal: controller.signal })
      .then((res) => setCities(res.cities))
      .catch(() => {
        // Ignore abort / network failures on optional datalist
      });
    return () => controller.abort();
  }, []);

  const refreshOffers = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useMarketplaceSync(refreshOffers);

  useEffect(() => {
    const controller = new AbortController();
    const currentId = activeRequestIdRef.current + 1;
    activeRequestIdRef.current = currentId;

    offersApi
      .listPublic(
        {
          search: applied.search || undefined,
          category: applied.category || undefined,
          city: applied.city || undefined,
          maxPriceKurus: applied.maxPriceKurus ? Number(applied.maxPriceKurus) : undefined,
          availableOnly: applied.availableOnly,
          sortBy: applied.sortBy,
          page: applied.page,
          limit: 12,
        },
        { signal: controller.signal },
      )
      .then((res) => {
        if (activeRequestIdRef.current !== currentId) return;
        const clampedPage = clampPageToTotalPages(applied.page, res.meta);
        if (clampedPage !== applied.page) {
          const qs = serializeOfferFiltersToQueryString({
            ...applied,
            page: clampedPage,
          });
          router.replace(`/offers${qs ? `?${qs}` : ""}`, { scroll: false });
          return;
        }
        setResultState({
          settledKey: requestKey,
          offers: dedupeById(res.items),
          meta: res.meta,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (activeRequestIdRef.current !== currentId) return;
        setResultState((prev) => ({
          settledKey: requestKey,
          offers: prev.offers,
          meta: prev.meta,
          error: err instanceof Error ? err.message : "Failed to load surplus food offers",
        }));
      });

    return () => {
      controller.abort();
    };
  }, [applied, requestKey, router]);

  function commitFilters(overrides: Partial<AppliedOfferFilters>) {
    const next: AppliedOfferFilters = {
      search: (overrides.search ?? draftSearch).trim(),
      city: (overrides.city ?? draftCity).trim(),
      category: overrides.category ?? applied.category,
      sortBy: overrides.sortBy ?? applied.sortBy,
      availableOnly: overrides.availableOnly ?? applied.availableOnly,
      maxPriceKurus: overrides.maxPriceKurus ?? applied.maxPriceKurus,
      page: overrides.page ?? 1,
    };

    const qs = serializeOfferFiltersToQueryString(next);
    const nextUrl = `/offers${qs ? `?${qs}` : ""}`;
    if (qs === searchParamsString) {
      setReloadNonce((n) => n + 1);
    } else {
      router.push(nextUrl, { scroll: false });
    }
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    commitFilters({ search: draftSearch, city: draftCity, page: 1 });
  }

  function clearAllFilters() {
    setDraftState({ syncedKey: "", search: "", city: "" });
    commitFilters(DEFAULT_OFFER_FILTERS);
  }

  const hasActiveFilters = Boolean(
    applied.search ||
      applied.category ||
      applied.city ||
      applied.availableOnly ||
      applied.maxPriceKurus ||
      draftSearch.trim() ||
      draftCity.trim(),
  );

  const hasPendingTextChanges =
    draftSearch.trim() !== applied.search || draftCity.trim() !== applied.city;

  const { offers, meta, error } = resultState;

  return (
    <div className="space-y-8">
      {/* Search & Filter Control Panel */}
      <section
        aria-label="Filter surplus offers"
        className="rounded-2xl border border-[#DCD9CC] bg-white p-5 shadow-xs space-y-5"
      >
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
              aria-hidden="true"
            />
            <label htmlFor="explore-search" className="sr-only">
              Search by offer or business name
            </label>
            <input
              id="explore-search"
              type="text"
              value={draftSearch}
              onChange={(e) =>
                setDraftState({
                  syncedKey: searchParamsString,
                  search: e.target.value,
                  city: draftCity,
                })
              }
              placeholder="Search bakery, pastry box, meal, business..."
              className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] pl-10 pr-4 text-sm text-[#202923] placeholder:text-[#4E5C53]/80 focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
            />
          </div>

          <div className="relative md:col-span-3">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
              aria-hidden="true"
            />
            <label htmlFor="explore-city" className="sr-only">
              Filter by city or location
            </label>
            <input
              id="explore-city"
              list="lastcall-cities-list"
              type="text"
              value={draftCity}
              onChange={(e) =>
                setDraftState({
                  syncedKey: searchParamsString,
                  search: draftSearch,
                  city: e.target.value,
                })
              }
              placeholder="All locations (Istanbul, Izmir...)"
              className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] pl-10 pr-4 text-sm text-[#202923] placeholder:text-[#4E5C53]/80 focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
            />
            <datalist id="lastcall-cities-list">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div className="relative md:col-span-2">
            <ArrowDownUp
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
              aria-hidden="true"
            />
            <label htmlFor="explore-sort" className="sr-only">
              Sort offers
            </label>
            <select
              id="explore-sort"
              value={applied.sortBy}
              onChange={(e) =>
                commitFilters({
                  sortBy: e.target.value as OfferSortBy,
                  page: 1,
                })
              }
              className="h-11 w-full appearance-none rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] pl-9 pr-3 text-sm font-medium text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] cursor-pointer"
            >
              <option value="newest">Newest posted</option>
              <option value="pickupSoon">Pickup soonest</option>
              <option value="discountDesc">Biggest discount</option>
              <option value="priceAsc">Lowest price (₺)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <Button type="submit" className="w-full h-11">
              {hasPendingTextChanges ? "Apply Search" : "Search"}
            </Button>
          </div>
        </form>

        {/* Category chips + Secondary filters */}
        <div className="flex flex-col gap-4 border-t border-[#EFECE1] pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter by category"
          >
            {CATEGORIES.map((item) => {
              const active = applied.category === item.value;
              return (
                <button
                  key={item.value || "ALL"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => commitFilters({ category: item.value, page: 1 })}
                  className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] focus-visible:ring-offset-2 ${
                    active
                      ? "bg-[#173F35] text-white"
                      : "bg-[#EFECE1] text-[#202923] hover:bg-[#e3dfd0]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#4E5C53]" aria-hidden="true" />
              <label htmlFor="explore-max-price" className="text-xs font-semibold text-[#4E5C53]">
                Max price:
              </label>
              <select
                id="explore-max-price"
                value={applied.maxPriceKurus}
                onChange={(e) => commitFilters({ maxPriceKurus: e.target.value, page: 1 })}
                className="h-9 rounded-lg border border-[#DCD9CC] bg-[#F8F6EF] px-2.5 text-xs font-semibold text-[#202923] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              >
                <option value="">Any price</option>
                <option value="15000">Up to ₺150</option>
                <option value="25000">Up to ₺250</option>
                <option value="40000">Up to ₺400</option>
              </select>
            </div>

            <button
              type="button"
              aria-pressed={applied.availableOnly}
              onClick={() => commitFilters({ availableOnly: !applied.availableOnly, page: 1 })}
              className={`h-9 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] ${
                applied.availableOnly
                  ? "border-[#173F35] bg-[#E7F2DF] text-[#173F35]"
                  : "border-[#DCD9CC] bg-white text-[#4E5C53] hover:bg-[#F8F6EF]"
              }`}
            >
              In stock only
            </button>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#C84B20] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Results Header */}
      <div className="flex items-center justify-between text-sm text-[#4E5C53]">
        <p aria-live="polite">
          {isLoading
            ? "Searching active surplus offers..."
            : meta
              ? `Showing ${offers.length} of ${meta.total} active offer${meta.total === 1 ? "" : "s"}`
              : ""}
        </p>
      </div>

      {/* Results Body */}
      {isLoading ? (
        <OfferGridSkeleton count={6} />
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#B91C1C]/30 bg-white p-8 text-center space-y-4"
        >
          <p className="font-semibold text-[#991B1B]">{error}</p>
          <Button variant="secondary" size="sm" onClick={refreshOffers}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : offers.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-6 w-6" aria-hidden="true" />}
          title={UI_COPY.explore.emptyTitle}
          description={UI_COPY.explore.emptyBody}
          action={
            hasActiveFilters ? (
              <Button variant="primary" onClick={clearAllFilters}>
                {UI_COPY.explore.clearFilters}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>

          {meta && meta.totalPages > 1 ? (
            <nav
              aria-label="Offers pagination"
              className="flex items-center justify-center gap-3 pt-4"
            >
              <Button
                variant="secondary"
                size="sm"
                disabled={!meta.hasPrevPage}
                onClick={() => commitFilters({ page: meta.page - 1 })}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
              <span className="font-mono-tabular text-sm font-medium text-[#4E5C53]">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={!meta.hasNextPage}
                onClick={() => commitFilters({ page: meta.page + 1 })}
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
