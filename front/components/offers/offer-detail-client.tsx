"use client";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PickupCodeBadge } from "@/components/reservations/pickup-code-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OfferImage } from "@/components/ui/offer-image";
import { useAuth } from "@/context/auth-context";
import { ApiError, offersApi, reservationsApi } from "@/lib/api";
import { UI_COPY } from "@/lib/copy";
import { formatPickupWindow, formatTry } from "@/lib/format";
import { notifyMarketplaceChanged, useMarketplaceSync } from "@/lib/live-sync";
import type { OfferItem, ReservationItem } from "@/lib/types";

export function OfferDetailClient({ offerId }: { offerId: string }) {
  const router = useRouter();
  const { user } = useAuth();

  const [offer, setOffer] = useState<OfferItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [confirmedReservation, setConfirmedReservation] = useState<ReservationItem | null>(null);

  const [reloadNonce, setReloadNonce] = useState(0);

  const loadOffer = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useMarketplaceSync(loadOffer);

  useEffect(() => {
    let active = true;
    offersApi
      .getById(offerId)
      .then(({ offer: fetched }) => {
        if (!active) return;
        setOffer(fetched);
        setError(null);
        setQuantity((prev) =>
          fetched.availableQuantity > 0 ? Math.min(prev, fetched.availableQuantity) : 1,
        );
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.statusCode === 404) {
          setError("This surplus offer could not be found or is no longer available.");
        } else {
          setError(err instanceof Error ? err.message : "Could not load offer details.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [offerId, reloadNonce]);

  async function handleReserve() {
    if (!offer) return;
    if (!user) {
      router.push(`/login?next=/offers/${offer.id}`);
      return;
    }

    setSubmitting(true);
    setReserveError(null);
    try {
      const { reservation } = await reservationsApi.create(offer.id, quantity);
      setConfirmedReservation(reservation);
      notifyMarketplaceChanged();
      loadOffer();
    } catch (err) {
      setReserveError(
        err instanceof Error ? err.message : "Could not complete your reservation.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-pulse">
        <div className="h-5 w-32 rounded bg-[#EFECE1] mb-6" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[16/10] w-full rounded-2xl bg-[#EFECE1]" />
            <div className="h-8 w-2/3 rounded bg-[#EFECE1]" />
            <div className="h-24 w-full rounded bg-[#EFECE1]" />
          </div>
          <div className="lg:col-span-5">
            <div className="h-96 rounded-2xl bg-white border border-[#DCD9CC]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !offer) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#B91C1C]">
          <AlertCircle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-3xl text-[#202923]">Offer unavailable</h1>
        <p className="text-sm text-[#4E5C53]">{error ?? "Offer not found."}</p>
        <div className="pt-2">
          <Link
            href="/offers"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#173F35] px-5 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Explore Offers
          </Link>
        </div>
      </div>
    );
  }

  const isOwnerPartner = Boolean(user?.role === "PARTNER" && user.business?.id === offer.businessId);
  const savingsPerUnit = offer.originalPriceKurus - offer.discountedPriceKurus;
  const totalDue = offer.discountedPriceKurus * quantity;
  const totalSavings = savingsPerUnit * quantity;

  const unavailableReason =
    offer.status === "PAUSED"
      ? "This partner has temporarily paused this offer."
      : offer.status === "ARCHIVED"
        ? "This offer has been archived by the partner business."
        : offer.status === "DRAFT"
          ? "This offer is still in draft mode and not publicly reservable yet."
          : offer.isExpired
            ? "The pickup window for this offer has already ended."
            : offer.availableQuantity === 0
              ? "All surplus baskets for this offer have been reserved."
              : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/offers"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#173F35] hover:underline underline-offset-4"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to all offers
      </Link>

      {/* Immediate Reservation Success Confirmation */}
      {confirmedReservation ? (
        <div
          role="status"
          className="mt-6 rounded-2xl border border-[#8FBF70] bg-[#E7F2DF] p-6 text-[#173F35] shadow-xs"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-xl">Reservation confirmed!</h2>
                <p className="text-sm text-[#202923]">
                  Show your pickup code at <strong>{offer.business.name}</strong> and pay{" "}
                  <strong className="font-mono-tabular">
                    {formatTry(confirmedReservation.totalPriceKurus)}
                  </strong>{" "}
                  directly at pickup.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <PickupCodeBadge code={confirmedReservation.pickupCode} />
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center rounded-xl bg-[#173F35] px-4 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors"
              >
                View My Reservations
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left column: photo, description, business info */}
        <div className="lg:col-span-7 space-y-6">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#DCD9CC] bg-[#EFECE1]">
            <OfferImage
              src={offer.imageUrl}
              alt={offer.title}
              category={offer.category}
              className="h-full w-full"
            />
            <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular rounded-full bg-[#F28B62] px-3 py-1 text-sm font-bold text-[#202923] shadow-xs">
                Save {offer.discountPercent}%
              </span>
              <Badge tone="forest">{UI_COPY.categories[offer.category].label}</Badge>
              {offer.status !== "ACTIVE" ? (
                <Badge tone="amber">{UI_COPY.offerStatus[offer.status]}</Badge>
              ) : null}
            </div>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl text-[#202923] leading-tight">
              {offer.title}
            </h1>
            <p className="text-base leading-relaxed text-[#4E5C53]">{offer.description}</p>
          </div>

          {/* Partner Business Card */}
          <section
            aria-label="Partner business information"
            className="rounded-2xl border border-[#DCD9CC] bg-white p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7F2DF] text-[#173F35]">
                  <Store className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
                    Partner Business
                  </p>
                  <h2 className="font-display text-xl text-[#202923]">{offer.business.name}</h2>
                </div>
              </div>
              <Badge tone="fresh">{offer.business.city}</Badge>
            </div>

            <p className="text-sm text-[#4E5C53] leading-relaxed">{offer.business.description}</p>

            <div className="grid grid-cols-1 gap-3 border-t border-[#EFECE1] pt-4 text-sm text-[#202923] sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
                <span>
                  {offer.business.address}, {offer.business.city}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#173F35]" aria-hidden="true" />
                <span className="font-mono-tabular">{offer.business.phone}</span>
              </div>
            </div>
          </section>
        </div>

        {/* Right column: Reservation Card */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-[#DCD9CC] bg-white p-6 shadow-sm space-y-6">
            {/* Price header */}
            <div className="flex items-baseline justify-between border-b border-[#EFECE1] pb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
                  Discounted Price
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-mono-tabular text-3xl font-bold text-[#173F35]">
                    {formatTry(offer.discountedPriceKurus)}
                  </span>
                  <span className="font-mono-tabular text-sm text-[#4E5C53] line-through">
                    {formatTry(offer.originalPriceKurus)}
                  </span>
                </div>
              </div>
              <Badge tone="coral">-{offer.discountPercent}%</Badge>
            </div>

            {/* Pickup Details */}
            <div className="space-y-3 rounded-xl bg-[#F8F6EF] p-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#202923]">Pickup Window</p>
                  <p className="text-[#4E5C53]">
                    {formatPickupWindow(offer.pickupStartAt, offer.pickupEndAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#202923]">Pickup Location</p>
                  <p className="text-[#4E5C53]">
                    {offer.business.address}, {offer.business.city}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Package className="h-4 w-4 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#202923]">Availability</p>
                  <p className="text-[#4E5C53]">
                    <span className="font-mono-tabular font-semibold text-[#173F35]">
                      {offer.availableQuantity}
                    </span>{" "}
                    of {offer.totalQuantity} baskets left
                  </p>
                </div>
              </div>
            </div>

            {/* Action area */}
            {unavailableReason ? (
              <div
                role="alert"
                className="rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7] p-4 text-sm text-[#78350F]"
              >
                <p className="font-semibold">Currently unavailable for reservation</p>
                <p className="mt-1">{unavailableReason}</p>
              </div>
            ) : user?.role === "PARTNER" ? (
              <div className="rounded-xl border border-[#DCD9CC] bg-[#EFECE1] p-4 space-y-3 text-sm text-[#202923]">
                <p className="font-semibold">Signed in as a Partner business</p>
                <p className="text-[#4E5C53]">
                  Partner accounts publish and manage offers. Use a customer account to place a
                  reservation.
                </p>
                {isOwnerPartner ? (
                  <Link
                    href={`/partner/offers/${offer.id}/edit`}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-[#173F35] px-4 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors"
                  >
                    Edit this offer
                  </Link>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Quantity selector */}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#202923]">Select quantity</span>
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1 || submitting}
                      aria-label="Decrease quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#173F35] hover:bg-[#E7F2DF] disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span
                      aria-live="polite"
                      className="font-mono-tabular w-9 text-center text-base font-bold text-[#202923]"
                    >
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(Math.min(offer.availableQuantity, 20), q + 1))
                      }
                      disabled={quantity >= Math.min(offer.availableQuantity, 20) || submitting}
                      aria-label="Increase quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#173F35] hover:bg-[#E7F2DF] disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Live summary */}
                <div className="rounded-xl border border-[#EFECE1] bg-[#F8F6EF]/70 p-4 space-y-2 text-sm">
                  <div className="flex items-center justify-between text-[#4E5C53]">
                    <span>
                      {quantity} × {formatTry(offer.discountedPriceKurus)}
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#202923]">
                      {formatTry(totalDue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#173F35]">
                    <span>You save vs retail</span>
                    <span className="font-mono-tabular font-semibold">
                      {formatTry(totalSavings)}
                    </span>
                  </div>
                </div>

                {reserveError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#B91C1C]/35 bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
                  >
                    {reserveError}
                  </div>
                ) : null}

                <Button
                  size="lg"
                  className="w-full"
                  disabled={submitting}
                  onClick={() => void handleReserve()}
                >
                  {submitting
                    ? "Locking in your basket..."
                    : user
                      ? `Reserve ${quantity} basket${quantity > 1 ? "s" : ""} • ${formatTry(totalDue)}`
                      : "Sign in to reserve this basket"}
                </Button>

                <div className="flex items-center justify-center gap-2 text-xs text-[#4E5C53]">
                  <ShieldCheck className="h-4 w-4 text-[#173F35]" aria-hidden="true" />
                  <span>Pay directly in Turkish Lira at pickup • Free cancellation before window ends</span>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
