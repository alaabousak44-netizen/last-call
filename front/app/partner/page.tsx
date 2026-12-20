"use client";

import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Edit3,
  KeyRound,
  LayoutDashboard,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  TrendingUp,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { OfferImage } from "@/components/ui/offer-image";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { useAuth } from "@/context/auth-context";
import { ApiError, businessesApi, offersApi, reservationsApi } from "@/lib/api";
import { UI_COPY } from "@/lib/copy";
import { formatDateTimeShort, formatPickupWindow, formatTry } from "@/lib/format";
import { notifyMarketplaceChanged, useMarketplaceSync } from "@/lib/live-sync";
import { validateImageSourceInput } from "@/lib/offer-payload";
import {
  clampPageToTotalPages,
  dedupeById,
  formatPageSummary,
  resetPageForFilterChange,
} from "@/lib/pagination";
import type {
  OfferItem,
  OfferStatus,
  PaginationMeta,
  PartnerDashboardResponse,
  ReservationItem,
  ReservationStatus,
  VerifiedPickupReservation,
} from "@/lib/types";

type PartnerTab = "overview" | "offers" | "reservations" | "profile";

const PARTNER_OFFERS_PAGE_SIZE = 10;
const PARTNER_RESERVATIONS_PAGE_SIZE = 15;
const PICKUP_CODE_REGEX = /^LC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/;

function normalizePickupInput(raw: string): string {
  const compact = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (/^LC[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/.test(compact)) {
    return `LC-${compact.slice(2)}`;
  }
  return compact;
}

function reservationBadgeTone(status: ReservationStatus) {
  if (status === "RESERVED") return "amber" as const;
  if (status === "PICKED_UP") return "fresh" as const;
  if (status === "EXPIRED") return "danger" as const;
  return "neutral" as const;
}

function PartnerDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const noticeParam = searchParams.get("notice");
  const { user, isLoading: authLoading, refreshUser } = useAuth();

  const [tabState, setTabState] = useState<{ noticeKey: string | null; tab: PartnerTab }>({
    noticeKey: noticeParam,
    tab:
      noticeParam === "published" || noticeParam === "draft" || noticeParam === "updated"
        ? "offers"
        : "overview",
  });
  const activeTab: PartnerTab =
    tabState.noticeKey === noticeParam
      ? tabState.tab
      : noticeParam === "published" || noticeParam === "draft" || noticeParam === "updated"
        ? "offers"
        : "overview";
  const setActiveTab = useCallback(
    (tab: PartnerTab) => {
      setTabState({ noticeKey: noticeParam, tab });
    },
    [noticeParam],
  );

  const [dashboard, setDashboard] = useState<PartnerDashboardResponse | null>(null);

  // Server-paginated partner offers state
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [offersMeta, setOffersMeta] = useState<PaginationMeta | null>(null);
  const [offerFilter, setOfferFilter] = useState<OfferStatus | "">("");
  const [offerPage, setOfferPage] = useState(1);
  const [offersLoading, setOffersLoading] = useState(false);
  const [offersError, setOffersError] = useState<string | null>(null);
  const offersReqIdRef = useRef(0);

  // Server-paginated partner reservations state
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [resMeta, setResMeta] = useState<PaginationMeta | null>(null);
  const [resFilter, setResFilter] = useState<ReservationStatus | "">("");
  const [resSearchDraft, setResSearchDraft] = useState("");
  const [resSearchApplied, setResSearchApplied] = useState("");
  const [resPage, setResPage] = useState(1);
  const [resLoading, setResLoading] = useState(false);
  const [resError, setResError] = useState<string | null>(null);
  const resReqIdRef = useRef(0);

  // Counter Pickup-Code Verification state
  const [pickupCodeInput, setPickupCodeInput] = useState("");
  const [verifyingPickup, setVerifyingPickup] = useState(false);
  const [pickupVerifyResult, setPickupVerifyResult] = useState<
    | { kind: "success"; reservation: VerifiedPickupReservation }
    | { kind: "error"; statusCode?: number; message: string }
    | null
  >(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  // Business profile form state
  const [bizName, setBizName] = useState("");
  const [bizCity, setBizCity] = useState("");
  const [bizAddress, setBizAddress] = useState("");
  const [bizPhone, setBizPhone] = useState("");
  const [bizDescription, setBizDescription] = useState("");
  const [bizImageUrl, setBizImageUrl] = useState("");
  const [bizImageUploadError, setBizImageUploadError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login?next=/partner");
    } else if (!authLoading && user && user.role !== "PARTNER") {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  const [reloadNonce, setReloadNonce] = useState(0);

  const loadAll = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useMarketplaceSync(loadAll);

  // Load overview dashboard KPIs + business profile
  useEffect(() => {
    if (user?.role !== "PARTNER") return;
    const controller = new AbortController();
    let active = true;

    businessesApi
      .getMyDashboard({ signal: controller.signal })
      .then((dashRes) => {
        if (!active) return;
        setDashboard(dashRes);
        setError(null);

        setBizName(dashRes.business.name);
        setBizCity(dashRes.business.city);
        setBizAddress(dashRes.business.address);
        setBizPhone(dashRes.business.phone);
        setBizDescription(dashRes.business.description);
        setBizImageUrl(dashRes.business.imageUrl ?? "");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!active) return;
        if (err instanceof ApiError && err.statusCode === 401) {
          void refreshUser();
          return;
        }
        setError(err instanceof Error ? err.message : "Could not load partner studio data.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [user, reloadNonce, refreshUser]);

  // Load server-side paginated & status-filtered partner offers
  useEffect(() => {
    if (user?.role !== "PARTNER") return;
    const controller = new AbortController();
    const requestId = offersReqIdRef.current + 1;
    offersReqIdRef.current = requestId;

    offersApi
      .listPartnerMine(
        {
          status: offerFilter || undefined,
          page: offerPage,
          limit: PARTNER_OFFERS_PAGE_SIZE,
        },
        { signal: controller.signal },
      )
      .then((offersRes) => {
        if (offersReqIdRef.current !== requestId) return;
        const clampedPage = clampPageToTotalPages(offerPage, offersRes.meta);
        if (clampedPage !== offerPage) {
          setOfferPage(clampedPage);
          return;
        }
        setOffers(dedupeById(offersRes.items));
        setOffersMeta(offersRes.meta);
        setOffersError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (offersReqIdRef.current !== requestId) return;
        if (err instanceof ApiError && err.statusCode === 401) {
          void refreshUser();
          return;
        }
        setOffersError(err instanceof Error ? err.message : "Could not load partner offers.");
      })
      .finally(() => {
        if (offersReqIdRef.current === requestId) setOffersLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [user, offerFilter, offerPage, reloadNonce, refreshUser]);

  // Load server-side paginated & filtered partner reservations
  useEffect(() => {
    if (user?.role !== "PARTNER") return;
    const controller = new AbortController();
    const requestId = resReqIdRef.current + 1;
    resReqIdRef.current = requestId;

    reservationsApi
      .listPartner(
        {
          status: resFilter || undefined,
          search: resSearchApplied || undefined,
          page: resPage,
          limit: PARTNER_RESERVATIONS_PAGE_SIZE,
        },
        { signal: controller.signal },
      )
      .then((resList) => {
        if (resReqIdRef.current !== requestId) return;
        const clampedPage = clampPageToTotalPages(resPage, resList.meta);
        if (clampedPage !== resPage) {
          setResPage(clampedPage);
          return;
        }
        setReservations(dedupeById(resList.items));
        setResMeta(resList.meta);
        setResError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (resReqIdRef.current !== requestId) return;
        if (err instanceof ApiError && err.statusCode === 401) {
          void refreshUser();
          return;
        }
        const message = err instanceof Error ? err.message : "Could not load reservations.";
        setResError(message);
        setFeedback({ type: "error", text: message });
      })
      .finally(() => {
        if (resReqIdRef.current === requestId) setResLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [user, resFilter, resSearchApplied, resPage, reloadNonce, refreshUser]);

  async function handleOfferStatusChange(offerId: string, nextStatus: OfferStatus) {
    setBusyId(offerId);
    setFeedback(null);
    try {
      await offersApi.updateStatus(offerId, nextStatus);
      notifyMarketplaceChanged();
      setFeedback({
        type: "success",
        text: `Offer status updated to ${UI_COPY.offerStatus[nextStatus]}.`,
      });
      loadAll();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update offer status.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyPickupSubmit(e: FormEvent) {
    e.preventDefault();
    const normalized = normalizePickupInput(pickupCodeInput);
    setPickupCodeInput(normalized);

    if (!PICKUP_CODE_REGEX.test(normalized)) {
      setPickupVerifyResult({
        kind: "error",
        message: "Enter a valid pickup code in the format LC-XXXXXX (e.g. LC-7K4M9P).",
      });
      return;
    }

    setVerifyingPickup(true);
    setPickupVerifyResult(null);
    try {
      const { reservation } = await reservationsApi.verifyPickup(normalized);
      setPickupVerifyResult({ kind: "success", reservation });
      setPickupCodeInput("");
      notifyMarketplaceChanged();
      loadAll();
    } catch (err) {
      if (err instanceof ApiError) {
        setPickupVerifyResult({
          kind: "error",
          statusCode: err.statusCode,
          message: err.message,
        });
      } else {
        setPickupVerifyResult({
          kind: "error",
          message: "Unable to verify pickup code right now. Please try again.",
        });
      }
    } finally {
      setVerifyingPickup(false);
    }
  }

  function handleReservationSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setResLoading(true);
    setResPage(1);
    setResSearchApplied(resSearchDraft.trim());
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (bizImageUploadError) {
      setFeedback({ type: "error", text: bizImageUploadError });
      return;
    }
    const imageErr = validateImageSourceInput(bizImageUrl);
    if (imageErr) {
      setFeedback({ type: "error", text: imageErr });
      return;
    }

    setSavingProfile(true);
    try {
      await businessesApi.updateMyBusiness({
        name: bizName.trim(),
        city: bizCity.trim(),
        address: bizAddress.trim(),
        phone: bizPhone.trim(),
        description: bizDescription.trim(),
        imageUrl: bizImageUrl.trim() || null,
      });
      notifyMarketplaceChanged();
      loadAll();
      await refreshUser();
      setFeedback({
        type: "success",
        text: "Business profile updated successfully.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update business profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  if (authLoading || !user || user.role !== "PARTNER") {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <DashboardSkeleton />
      </div>
    );
  }

  const stats = dashboard?.stats;

  const pickupVerificationPanel = (
    <section
      aria-labelledby="pickup-verify-heading"
      className="rounded-2xl border border-[#173F35]/20 bg-white p-6 shadow-xs space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#173F35] text-[#8FBF70]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="pickup-verify-heading" className="font-display text-xl text-[#202923]">
              Counter Pickup Verification
            </h2>
            <p className="text-xs text-[#4E5C53]">
              Ask the customer for their <span className="font-mono-tabular font-semibold">LC-XXXXXX</span>{" "}
              code before handing over the basket. Codes are verified securely on the server.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleVerifyPickupSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1 max-w-md">
          <KeyRound
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#173F35]"
            aria-hidden="true"
          />
          <label htmlFor="partner-pickup-code-input" className="sr-only">
            Customer pickup code
          </label>
          <input
            id="partner-pickup-code-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={pickupCodeInput}
            onChange={(e) => {
              setPickupCodeInput(e.target.value.toUpperCase());
              if (pickupVerifyResult) setPickupVerifyResult(null);
            }}
            placeholder="Enter customer code (e.g. LC-7K4M9P)"
            className="font-mono-tabular h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] pl-10 pr-4 text-sm font-bold tracking-wider text-[#173F35] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#4E5C53]/80 focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
          />
        </div>
        <Button type="submit" variant="primary" disabled={verifyingPickup || !pickupCodeInput.trim()}>
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {verifyingPickup ? "Verifying code..." : "Verify & Confirm Pickup"}
        </Button>
      </form>

      {pickupVerifyResult?.kind === "success" ? (
        <div
          role="status"
          className="rounded-xl border border-[#8FBF70] bg-[#E7F2DF] p-4 text-sm text-[#173F35] space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Pickup verified and confirmed!</span>
            </div>
            <span className="font-mono-tabular rounded-lg bg-[#173F35] px-2.5 py-0.5 text-xs font-bold text-white">
              {pickupVerifyResult.reservation.pickupCode}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 pt-1 text-xs text-[#202923] sm:grid-cols-3">
            <div>
              <span className="block text-[#4E5C53]">Customer</span>
              <strong>
                {pickupVerifyResult.reservation.customer.firstName}{" "}
                {pickupVerifyResult.reservation.customer.lastName}
              </strong>
            </div>
            <div>
              <span className="block text-[#4E5C53]">Order</span>
              <strong>
                {pickupVerifyResult.reservation.offer.title} ×{" "}
                {pickupVerifyResult.reservation.quantity}
              </strong>
            </div>
            <div>
              <span className="block text-[#4E5C53]">Collect at counter</span>
              <strong className="font-mono-tabular text-sm text-[#173F35]">
                {formatTry(pickupVerifyResult.reservation.totalPriceKurus)}
              </strong>
            </div>
          </div>
        </div>
      ) : pickupVerifyResult?.kind === "error" ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#B91C1C]/35 bg-[#FEF2F2] p-4 text-sm font-medium text-[#991B1B]"
        >
          <XCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{pickupVerifyResult.message}</span>
        </div>
      ) : null}
    </section>
  );

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F8F6EF]">
      {/* Distinct Partner Studio Banner */}
      <div className="border-b border-[#102D25] bg-[#173F35] text-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8FBF70]">
                {dashboard?.business.city ?? user.business?.city ?? "Turkey"} • Partner Operations
              </p>
              <h1 className="mt-1 font-display text-3xl text-white">
                {dashboard?.business.name ?? user.business?.name ?? UI_COPY.dashboard.partnerTitle}
              </h1>
              <p className="mt-1 text-sm text-[#E7F2DF]/80">
                {UI_COPY.dashboard.partnerSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={loadAll}
                className="bg-white/10 text-white border-white/25 hover:bg-white/20 hover:text-white"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Refresh
              </Button>
              <Link
                href="/partner/offers/new"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F28B62] px-5 text-sm font-bold text-[#202923] hover:bg-[#e77b51] transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Surplus Offer
              </Link>
            </div>
          </div>

          {/* Partner Studio Sub-navigation Tabs */}
          <div
            role="tablist"
            aria-label="Partner Studio sections"
            className="mt-7 flex flex-wrap gap-2"
          >
            {(
              [
                { id: "overview", label: "Overview", icon: LayoutDashboard },
                { id: "offers", label: `Offers (${stats?.totalOffers ?? offers.length})`, icon: Package },
                {
                  id: "reservations",
                  label: `Reservations (${stats?.totalReservations ?? resMeta?.total ?? reservations.length})`,
                  icon: ClipboardList,
                },
                { id: "profile", label: "Business Profile", icon: Store },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FBF70] ${
                    selected
                      ? "bg-[#F8F6EF] text-[#173F35]"
                      : "bg-white/10 text-[#E7F2DF] hover:bg-white/15"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {noticeParam && !feedback ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#8FBF70] bg-[#E7F2DF] p-4 text-sm font-medium text-[#173F35]"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {noticeParam === "published"
                  ? "Offer published! It is now live on the public marketplace."
                  : noticeParam === "draft"
                    ? "Offer saved as a draft. Publish it anytime from the Offers tab."
                    : "Offer updated and synced with the live marketplace."}
              </span>
            </div>
            {noticeParam === "published" ? (
              <Link
                href="/offers"
                className="inline-flex h-9 items-center rounded-lg bg-[#173F35] px-3.5 text-xs font-semibold text-white hover:bg-[#102D25] transition-colors"
              >
                View in Marketplace
              </Link>
            ) : null}
          </div>
        ) : null}

        {feedback ? (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`flex items-center gap-3 rounded-xl border p-4 text-sm font-medium ${
              feedback.type === "success"
                ? "border-[#8FBF70] bg-[#E7F2DF] text-[#173F35]"
                : "border-[#B91C1C]/35 bg-[#FEF2F2] text-[#991B1B]"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {isLoading ? (
          <DashboardSkeleton />
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#B91C1C]/35 bg-white p-8 text-center space-y-4"
          >
            <p className="font-semibold text-[#991B1B]">{error}</p>
            <Button variant="secondary" size="sm" onClick={loadAll}>
              Retry loading studio
            </Button>
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && stats ? (
              <div className="space-y-8">
                <section
                  aria-label="Business performance KPIs"
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div className="rounded-2xl border border-[#DCD9CC] bg-white p-5">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
                      <span>Active Offers</span>
                      <Package className="h-4 w-4 text-[#173F35]" aria-hidden="true" />
                    </div>
                    <p className="mt-3 font-mono-tabular text-3xl font-bold text-[#173F35]">
                      {stats.activeOffers}
                    </p>
                    <p className="mt-1 text-xs text-[#4E5C53]">
                      {stats.pausedOffers} paused • {stats.draftOffers} draft
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#DCD9CC] bg-white p-5">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
                      <span>Available Surplus</span>
                      <Store className="h-4 w-4 text-[#173F35]" aria-hidden="true" />
                    </div>
                    <p className="mt-3 font-mono-tabular text-3xl font-bold text-[#202923]">
                      {stats.availableSurplusUnits}
                    </p>
                    <p className="mt-1 text-xs text-[#4E5C53]">Live baskets remaining today</p>
                  </div>

                  <div className="rounded-2xl border border-[#DCD9CC] bg-white p-5">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
                      <span>Reservations</span>
                      <ClipboardList className="h-4 w-4 text-[#C84B20]" aria-hidden="true" />
                    </div>
                    <p className="mt-3 font-mono-tabular text-3xl font-bold text-[#202923]">
                      {stats.totalReservations}
                    </p>
                    <p className="mt-1 text-xs text-[#4E5C53]">
                      {stats.pendingPickups} pending • {stats.completedPickups} collected
                      {stats.expiredReservations > 0 ? ` • ${stats.expiredReservations} expired` : ""}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#DCD9CC] bg-white p-5">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
                      <span>Recovered Revenue</span>
                      <TrendingUp className="h-4 w-4 text-[#173F35]" aria-hidden="true" />
                    </div>
                    <p className="mt-3 font-mono-tabular text-3xl font-bold text-[#173F35]">
                      {formatTry(stats.realizedRevenueKurus)}
                    </p>
                    <p className="mt-1 text-xs text-[#4E5C53]">
                      +{formatTry(stats.pendingRevenueKurus)} pending pickup
                    </p>
                  </div>
                </section>

                {/* Genuine Pickup-Code Verification Widget */}
                {pickupVerificationPanel}

                {/* Recent Reservations Activity */}
                <section className="rounded-2xl border border-[#DCD9CC] bg-white overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE1] px-6 py-4">
                    <div>
                      <h2 className="font-display text-xl text-[#202923]">Recent Reservations</h2>
                      <p className="text-xs text-[#4E5C53]">
                        Latest 6 customer orders. Confirm collection using the customer&apos;s pickup
                        code above.
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setActiveTab("reservations")}>
                      View all reservations
                    </Button>
                  </div>

                  {dashboard && dashboard.recentReservations.length > 0 ? (
                    <div className="divide-y divide-[#EFECE1]">
                      {dashboard.recentReservations.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-tabular rounded-lg bg-[#EFECE1] px-2.5 py-0.5 text-xs font-bold text-[#173F35]">
                                {item.pickupCode}
                              </span>
                              <Badge tone={reservationBadgeTone(item.status)}>
                                {UI_COPY.reservationStatus[item.status]}
                              </Badge>
                              <span className="text-xs text-[#4E5C53]">
                                {formatDateTimeShort(item.createdAt)}
                              </span>
                            </div>
                            <p className="text-sm font-semibold text-[#202923]">
                              {item.offer.title} × {item.quantity}
                            </p>
                            <p className="text-xs text-[#4E5C53]">
                              {item.customer.firstName} {item.customer.lastName}
                            </p>
                          </div>

                          <div className="flex items-center gap-4">
                            <span className="font-mono-tabular text-sm font-bold text-[#173F35]">
                              {formatTry(item.totalPriceKurus)}
                            </span>
                            {item.status === "RESERVED" ? (
                              <span className="text-xs font-medium text-[#4E5C53]">
                                Verify code above
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-sm text-[#4E5C53]">
                      No reservations received yet. Publish an active offer to start receiving
                      customer pickups.
                    </div>
                  )}
                </section>
              </div>
            ) : null}

            {/* OFFERS MANAGEMENT TAB */}
            {activeTab === "offers" ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Filter offers by status"
                  >
                    {(["", "ACTIVE", "DRAFT", "PAUSED", "ARCHIVED"] as const).map((status) => (
                      <button
                        key={status || "ALL"}
                        type="button"
                        aria-pressed={offerFilter === status}
                        onClick={() => {
                          const next = resetPageForFilterChange(offerFilter, status, offerPage);
                          if (next.filter !== offerFilter || next.page !== offerPage) {
                            setOffersLoading(true);
                          }
                          setOfferFilter(next.filter);
                          setOfferPage(next.page);
                        }}
                        className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
                          offerFilter === status
                            ? "bg-[#173F35] text-white"
                            : "bg-white border border-[#DCD9CC] text-[#202923] hover:bg-[#EFECE1]"
                        }`}
                      >
                        {status ? UI_COPY.offerStatus[status] : "All Offers"}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {offersMeta ? (
                      <span className="font-mono-tabular text-xs font-semibold text-[#4E5C53]">
                        {formatPageSummary(offersMeta, "offers")}
                      </span>
                    ) : null}
                    <Link
                      href="/partner/offers/new"
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#173F35] px-4 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      New Offer
                    </Link>
                  </div>
                </div>

                {offersLoading ? (
                  <div className="rounded-2xl border border-[#DCD9CC] bg-white p-8 text-center text-sm text-[#4E5C53]">
                    Loading offers...
                  </div>
                ) : offersError ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[#B91C1C]/35 bg-white p-8 text-center space-y-4"
                  >
                    <p className="font-semibold text-[#991B1B]">{offersError}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setOffersLoading(true);
                        loadAll();
                      }}
                    >
                      Retry loading offers
                    </Button>
                  </div>
                ) : offers.length === 0 ? (
                  <EmptyState
                    icon={<Package className="h-6 w-6" aria-hidden="true" />}
                    title="No offers in this view"
                    description="Create a new discounted surplus offer so local customers can reserve and collect unsold food."
                    action={
                      <Link
                        href="/partner/offers/new"
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#173F35] px-5 text-sm font-semibold text-white hover:bg-[#102D25]"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Create Offer
                      </Link>
                    }
                  />
                ) : (
                  <>
                    <div className="space-y-4">
                      {offers.map((offer) => {
                      const reservedCount = Math.max(
                        0,
                        offer.totalQuantity - offer.availableQuantity,
                      );
                      const pctSold = Math.round((reservedCount / offer.totalQuantity) * 100);
                      return (
                        <article
                          key={offer.id}
                          className="overflow-hidden rounded-2xl border border-[#DCD9CC] bg-white shadow-xs"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-12">
                            <div className="md:col-span-3 aspect-[16/10] md:aspect-auto bg-[#EFECE1]">
                              <OfferImage
                                src={offer.imageUrl}
                                alt={offer.title}
                                category={offer.category}
                                className="h-full w-full"
                              />
                            </div>
                            <div className="md:col-span-9 p-5 flex flex-col justify-between gap-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge
                                      tone={
                                        offer.status === "ACTIVE"
                                          ? "fresh"
                                          : offer.status === "PAUSED"
                                            ? "amber"
                                            : offer.status === "DRAFT"
                                              ? "neutral"
                                              : "danger"
                                      }
                                    >
                                      {UI_COPY.offerStatus[offer.status]}
                                    </Badge>
                                    <Badge tone="neutral">
                                      {UI_COPY.categories[offer.category].label}
                                    </Badge>
                                    <span className="font-mono-tabular text-xs font-bold text-[#C84B20]">
                                      -{offer.discountPercent}%
                                    </span>
                                  </div>
                                  <h3 className="font-display text-xl text-[#202923]">
                                    {offer.title}
                                  </h3>
                                  <p className="text-xs text-[#4E5C53]">
                                    Pickup:{" "}
                                    {formatPickupWindow(offer.pickupStartAt, offer.pickupEndAt)}
                                  </p>
                                </div>

                                <div className="text-left sm:text-right">
                                  <span className="font-mono-tabular block text-xs text-[#4E5C53] line-through">
                                    {formatTry(offer.originalPriceKurus)}
                                  </span>
                                  <span className="font-mono-tabular text-lg font-bold text-[#173F35]">
                                    {formatTry(offer.discountedPriceKurus)}
                                  </span>
                                </div>
                              </div>

                              {/* Stock bar */}
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs text-[#4E5C53]">
                                  <span>
                                    <strong className="text-[#202923]">
                                      {offer.availableQuantity}
                                    </strong>{" "}
                                    available of {offer.totalQuantity} total ({reservedCount}{" "}
                                    reserved)
                                  </span>
                                  <span className="font-mono-tabular">{pctSold}% reserved</span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE1]">
                                  <div
                                    className="h-full rounded-full bg-[#8FBF70]"
                                    style={{ width: `${pctSold}%` }}
                                  />
                                </div>
                              </div>

                              {/* Actions */}
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <Link
                                  href={`/partner/offers/${offer.id}/edit`}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCD9CC] bg-white px-3.5 text-xs font-semibold text-[#202923] hover:bg-[#EFECE1] transition-colors"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Edit
                                </Link>

                                {offer.status !== "ACTIVE" ? (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    disabled={busyId === offer.id}
                                    onClick={() => void handleOfferStatusChange(offer.id, "ACTIVE")}
                                  >
                                    <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    Publish
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={busyId === offer.id}
                                    onClick={() => void handleOfferStatusChange(offer.id, "PAUSED")}
                                  >
                                    <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    Pause
                                  </Button>
                                )}

                                {offer.status !== "ARCHIVED" ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={busyId === offer.id}
                                    onClick={() =>
                                      void handleOfferStatusChange(offer.id, "ARCHIVED")
                                    }
                                  >
                                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                    Archive
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                    </div>

                    {offersMeta && offersMeta.totalPages > 1 ? (
                      <nav
                        aria-label="Partner offers pagination"
                        className="flex items-center justify-center gap-3 pt-2"
                      >
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!offersMeta.hasPrevPage}
                          onClick={() => {
                            setOffersLoading(true);
                            setOfferPage((p) => Math.max(1, p - 1));
                          }}
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                          Previous
                        </Button>
                        <span className="font-mono-tabular text-xs font-semibold text-[#4E5C53]">
                          {formatPageSummary(offersMeta, "offers")}
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!offersMeta.hasNextPage}
                          onClick={() => {
                            setOffersLoading(true);
                            setOfferPage((p) => p + 1);
                          }}
                        >
                          Next
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </nav>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            {/* RESERVATIONS MANAGEMENT TAB */}
            {activeTab === "reservations" ? (
              <div className="space-y-5">
                {pickupVerificationPanel}

                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <form
                    onSubmit={handleReservationSearchSubmit}
                    className="flex flex-1 gap-2 max-w-lg"
                  >
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
                        aria-hidden="true"
                      />
                      <label htmlFor="partner-res-search" className="sr-only">
                        Search by customer name, email, or offer title
                      </label>
                      <input
                        id="partner-res-search"
                        type="text"
                        value={resSearchDraft}
                        onChange={(e) => setResSearchDraft(e.target.value)}
                        placeholder="Search customer name, email, or offer title..."
                        className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-white pl-10 pr-4 text-sm text-[#202923] focus:border-[#173F35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
                      />
                    </div>
                    <Button type="submit" variant="secondary" size="sm" className="h-11 px-4">
                      Filter
                    </Button>
                  </form>

                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Filter reservations"
                  >
                    {(["", "RESERVED", "PICKED_UP", "CANCELLED", "EXPIRED"] as const).map((st) => (
                      <button
                        key={st || "ALL"}
                        type="button"
                        aria-pressed={resFilter === st}
                        onClick={() => {
                          setResLoading(true);
                          setResFilter(st);
                          setResPage(1);
                        }}
                        className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
                          resFilter === st
                            ? "bg-[#173F35] text-white"
                            : "bg-white border border-[#DCD9CC] text-[#202923] hover:bg-[#EFECE1]"
                        }`}
                      >
                        {st ? UI_COPY.reservationStatus[st] : "All"}
                      </button>
                    ))}
                  </div>
                </div>

                {resLoading ? (
                  <div className="rounded-2xl border border-[#DCD9CC] bg-white p-8 text-center text-sm text-[#4E5C53]">
                    Loading reservations...
                  </div>
                ) : resError ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[#B91C1C]/35 bg-white p-8 text-center space-y-4"
                  >
                    <p className="font-semibold text-[#991B1B]">{resError}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setResLoading(true);
                        loadAll();
                      }}
                    >
                      Retry loading reservations
                    </Button>
                  </div>
                ) : reservations.length === 0 ? (
                  <EmptyState
                    icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
                    title="No matching reservations"
                    description="Customer orders matching your filter or search will appear here."
                  />
                ) : (
                  <>
                    <div className="overflow-hidden rounded-2xl border border-[#DCD9CC] bg-white">
                      <div className="divide-y divide-[#EFECE1]">
                        {reservations.map((res) => (
                          <div
                            key={res.id}
                            className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`font-mono-tabular rounded-lg px-2.5 py-1 text-xs font-bold ${
                                    res.status === "PICKED_UP"
                                      ? "bg-[#173F35] text-white"
                                      : "bg-[#EFECE1] text-[#4E5C53]"
                                  }`}
                                >
                                  {res.pickupCode}
                                </span>
                                <Badge tone={reservationBadgeTone(res.status)}>
                                  {UI_COPY.reservationStatus[res.status]}
                                </Badge>
                                <span className="text-xs text-[#4E5C53]">
                                  Ordered {formatDateTimeShort(res.createdAt)}
                                </span>
                              </div>

                              <p className="font-semibold text-sm text-[#202923]">
                                {res.offer.title} — {res.quantity} basket
                                {res.quantity > 1 ? "s" : ""}
                              </p>
                              <p className="text-xs text-[#4E5C53]">
                                Customer:{" "}
                                <strong className="text-[#202923]">
                                  {res.customer.firstName} {res.customer.lastName}
                                </strong>
                                {res.customer.email ? ` • ${res.customer.email}` : ""}
                                {res.customer.phone ? ` • ${res.customer.phone}` : ""}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-4">
                              <div className="text-left sm:text-right">
                                <span className="block text-[11px] uppercase tracking-wider text-[#4E5C53]">
                                  Collect at counter
                                </span>
                                <span className="font-mono-tabular text-base font-bold text-[#173F35]">
                                  {formatTry(res.totalPriceKurus)}
                                </span>
                              </div>

                              {res.status === "RESERVED" ? (
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFECE1] px-3 py-1.5 text-xs font-semibold text-[#173F35]">
                                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                                  Verify code above
                                </span>
                              ) : res.status === "PICKED_UP" && res.pickedUpAt ? (
                                <span className="text-xs font-medium text-[#173F35]">
                                  Collected {formatDateTimeShort(res.pickedUpAt)}
                                </span>
                              ) : res.status === "EXPIRED" && res.expiredAt ? (
                                <span className="text-xs font-medium text-[#991B1B]">
                                  Expired {formatDateTimeShort(res.expiredAt)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {resMeta && resMeta.totalPages > 1 ? (
                      <nav
                        aria-label="Partner reservations pagination"
                        className="flex items-center justify-center gap-3 pt-2"
                      >
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!resMeta.hasPrevPage}
                          onClick={() => {
                            setResLoading(true);
                            setResPage((p) => Math.max(1, p - 1));
                          }}
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                          Previous
                        </Button>
                        <span className="font-mono-tabular text-xs font-semibold text-[#4E5C53]">
                          Page {resMeta.page} of {resMeta.totalPages} ({resMeta.total} total)
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!resMeta.hasNextPage}
                          onClick={() => {
                            setResLoading(true);
                            setResPage((p) => p + 1);
                          }}
                        >
                          Next
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </nav>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            {/* BUSINESS PROFILE TAB */}
            {activeTab === "profile" ? (
              <form
                onSubmit={handleSaveProfile}
                className="max-w-3xl rounded-2xl border border-[#DCD9CC] bg-white p-6 sm:p-8 shadow-xs space-y-5"
              >
                <div>
                  <h2 className="font-display text-2xl text-[#202923]">Business Profile</h2>
                  <p className="mt-1 text-sm text-[#4E5C53]">
                    Keep your pickup address, phone number, and description up to date for
                    customers.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="prof-name" className="block text-sm font-semibold text-[#202923]">
                      Business name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      minLength={2}
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="prof-city" className="block text-sm font-semibold text-[#202923]">
                      City
                    </label>
                    <input
                      id="prof-city"
                      type="text"
                      required
                      minLength={2}
                      value={bizCity}
                      onChange={(e) => setBizCity(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="prof-address"
                      className="block text-sm font-semibold text-[#202923]"
                    >
                      Pickup street address
                    </label>
                    <input
                      id="prof-address"
                      type="text"
                      required
                      minLength={5}
                      value={bizAddress}
                      onChange={(e) => setBizAddress(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="prof-phone" className="block text-sm font-semibold text-[#202923]">
                      Business phone
                    </label>
                    <input
                      id="prof-phone"
                      type="tel"
                      required
                      minLength={6}
                      value={bizPhone}
                      onChange={(e) => setBizPhone(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-desc" className="block text-sm font-semibold text-[#202923]">
                    Description
                  </label>
                  <textarea
                    id="prof-desc"
                    rows={3}
                    required
                    minLength={10}
                    value={bizDescription}
                    onChange={(e) => setBizDescription(e.target.value)}
                    className="w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] p-3.5 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
                  />
                </div>

                <ImageUploadField
                  id="prof-image"
                  label="Storefront photo"
                  value={bizImageUrl}
                  onChange={setBizImageUrl}
                  onUploadErrorChange={setBizImageUploadError}
                />

                <div className="pt-2">
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? "Saving changes..." : "Save Business Profile"}
                  </Button>
                </div>
              </form>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default function PartnerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10">
          <DashboardSkeleton />
        </div>
      }
    >
      <PartnerDashboardContent />
    </Suspense>
  );
}
