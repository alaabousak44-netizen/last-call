"use client";

import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorSummary, type FormErrorItem } from "@/components/ui/error-summary";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { OfferImage } from "@/components/ui/offer-image";
import { ApiError, offersApi } from "@/lib/api";
import { UI_COPY } from "@/lib/copy";
import {
  BUSINESS_TIMEZONE_LABEL,
  calculateDiscountPercent,
  formatTry,
  istanbulLocalInputToIso,
  kurusToTryInput,
  toDatetimeLocalValue,
  tryInputToKurus,
} from "@/lib/format";
import { notifyMarketplaceChanged } from "@/lib/live-sync";
import { resolveOfferImagePayload, validateImageSourceInput } from "@/lib/offer-payload";
import type { OfferCategory, OfferItem } from "@/lib/types";

const CURATED_PRESETS: Array<{ label: string; category: OfferCategory; url: string }> = [
  {
    label: "Simit & Bakery",
    category: "BAKERY",
    url: "https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Warm Loaves",
    category: "BAKERY",
    url: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Turkish Dinner",
    category: "MEALS",
    url: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Baklava & Sweets",
    category: "PASTRIES",
    url: "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Produce Crate",
    category: "GROCERIES",
    url: "https://images.unsplash.com/photo-1610348725531-843dff563e2c?auto=format&fit=crop&w=1200&q=80",
  },
];

export function OfferForm({
  mode,
  initialOffer,
}: {
  mode: "create" | "edit";
  initialOffer?: OfferItem;
}) {
  const router = useRouter();

  const [title, setTitle] = useState(initialOffer?.title ?? "");
  const [description, setDescription] = useState(initialOffer?.description ?? "");
  const [category, setCategory] = useState<OfferCategory>(initialOffer?.category ?? "BAKERY");
  const [imageUrl, setImageUrl] = useState(initialOffer?.imageUrl ?? "");
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [originalPriceTry, setOriginalPriceTry] = useState(
    initialOffer ? kurusToTryInput(initialOffer.originalPriceKurus) : "450.00",
  );
  const [discountedPriceTry, setDiscountedPriceTry] = useState(
    initialOffer ? kurusToTryInput(initialOffer.discountedPriceKurus) : "180.00",
  );
  const [totalQuantity, setTotalQuantity] = useState(
    initialOffer ? String(initialOffer.totalQuantity) : "8",
  );
  const [pickupStart, setPickupStart] = useState(
    initialOffer ? toDatetimeLocalValue(initialOffer.pickupStartAt) : "",
  );
  const [pickupEnd, setPickupEnd] = useState(
    initialOffer ? toDatetimeLocalValue(initialOffer.pickupEndAt) : "",
  );

  const [errors, setErrors] = useState<FormErrorItem[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Set default pickup window in Istanbul business time on client mount
  useEffect(() => {
    if (mode !== "create") return;
    const timer = window.setTimeout(() => {
      const start = new Date(Date.now() + 60 * 60 * 1000);
      const end = new Date(Date.now() + 5 * 60 * 60 * 1000);
      setPickupStart((prev) => prev || toDatetimeLocalValue(start.toISOString()));
      setPickupEnd((prev) => prev || toDatetimeLocalValue(end.toISOString()));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [mode]);

  const originalKurus = tryInputToKurus(originalPriceTry);
  const discountedKurus = tryInputToKurus(discountedPriceTry);
  const previewDiscount = calculateDiscountPercent(originalKurus, discountedKurus);
  const reservedAlready = initialOffer
    ? Math.max(0, initialOffer.totalQuantity - initialOffer.availableQuantity)
    : 0;

  async function submitWithStatus(targetStatus: "ACTIVE" | "DRAFT") {
    const nextFieldErrors: Record<string, string> = {};
    const nextSummary: FormErrorItem[] = [];

    const addErr = (fieldId: string, message: string) => {
      nextFieldErrors[fieldId] = message;
      nextSummary.push({ fieldId, message });
    };

    if (title.trim().length < 3) {
      addErr("offer-title", "Offer title must be at least 3 characters.");
    }
    if (description.trim().length < 10) {
      addErr("offer-description", "Description must be at least 10 characters.");
    }
    if (originalKurus < 100) {
      addErr("offer-original-price", "Original price must be at least ₺1.00.");
    }
    if (discountedKurus < 100) {
      addErr("offer-discounted-price", "Discounted price must be at least ₺1.00.");
    } else if (originalKurus >= 100 && discountedKurus >= originalKurus) {
      addErr(
        "offer-discounted-price",
        "Discounted price must be strictly lower than the original price.",
      );
    }

    const parsedQty = Number.parseInt(totalQuantity, 10);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      addErr("offer-quantity", "Total quantity must be at least 1.");
    } else if (parsedQty < reservedAlready) {
      addErr(
        "offer-quantity",
        `Total quantity cannot be below already reserved quantity (${reservedAlready}).`,
      );
    }

    const startIso = istanbulLocalInputToIso(pickupStart);
    const endIso = istanbulLocalInputToIso(pickupEnd);
    const startDate = startIso ? new Date(startIso) : null;
    const endDate = endIso ? new Date(endIso) : null;

    if (!startDate) {
      addErr("offer-pickup-start", "Select a valid pickup start date and time.");
    }
    if (!endDate) {
      addErr("offer-pickup-end", "Select a valid pickup end date and time.");
    } else if (startDate && startDate >= endDate) {
      addErr("offer-pickup-end", "Pickup end time must be after pickup start time.");
    } else if (targetStatus === "ACTIVE" && endDate <= new Date()) {
      addErr("offer-pickup-end", "Pickup end time must be in the future.");
    }

    if (imageUploadError) {
      addErr("offer-image-url", imageUploadError);
    } else {
      const imageValidationErr = validateImageSourceInput(imageUrl);
      if (imageValidationErr) {
        addErr("offer-image-url", imageValidationErr);
      }
    }

    setFieldErrors(nextFieldErrors);
    setErrors(nextSummary);

    if (nextSummary.length > 0 || !startIso || !endIso) {
      return;
    }

    setSubmitting(true);
    setSuccessMessage(null);

    try {
      const resolvedImage = resolveOfferImagePayload(mode, imageUrl);

      if (mode === "create") {
        await offersApi.create({
          title: title.trim(),
          description: description.trim(),
          category,
          imageUrl: typeof resolvedImage === "string" ? resolvedImage : undefined,
          originalPriceKurus: originalKurus,
          discountedPriceKurus: discountedKurus,
          totalQuantity: parsedQty,
          pickupStartAt: startIso,
          pickupEndAt: endIso,
          status: targetStatus,
        });
        notifyMarketplaceChanged();
        setTitle("");
        setDescription("");
        setImageUrl("");
        setErrors([]);
        setFieldErrors({});
        setSuccessMessage(
          targetStatus === "ACTIVE"
            ? "Offer published! Customers can now reserve it on the marketplace."
            : "Offer saved as a draft. You can publish it anytime from Partner Studio.",
        );
        router.push(targetStatus === "ACTIVE" ? "/partner?notice=published" : "/partner?notice=draft");
        router.refresh();
      } else if (initialOffer) {
        await offersApi.update(initialOffer.id, {
          title: title.trim(),
          description: description.trim(),
          category,
          imageUrl: resolvedImage,
          originalPriceKurus: originalKurus,
          discountedPriceKurus: discountedKurus,
          totalQuantity: parsedQty,
          pickupStartAt: startIso,
          pickupEndAt: endIso,
          status: targetStatus,
        });
        notifyMarketplaceChanged();
        setSuccessMessage("Offer updated successfully.");
        router.push("/partner?notice=updated");
        router.refresh();
      }
    } catch (err) {
      const details =
        err instanceof ApiError && err.details.length > 0
          ? err.details
          : [err instanceof Error ? err.message : "Could not save offer."];
      setErrors(details.map((message) => ({ message })));
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitWithStatus("ACTIVE");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/partner"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#173F35] hover:underline underline-offset-4"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Partner Studio
          </Link>
          <h1 className="mt-2 font-display text-3xl text-[#202923]">
            {mode === "create" ? "Create a surplus food offer" : "Edit surplus offer"}
          </h1>
          <p className="mt-1 text-sm text-[#4E5C53]">
            Enter prices in Turkish Lira (₺ TRY) and pickup times in {BUSINESS_TIMEZONE_LABEL}.
            Amounts are stored precisely in kuruş.
          </p>
        </div>
      </div>

      <ErrorSummary errors={errors} />

      {successMessage ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-[#8FBF70] bg-[#E7F2DF] p-4 text-sm font-medium text-[#173F35]"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleFormSubmit}
          noValidate
          className="lg:col-span-8 rounded-2xl border border-[#DCD9CC] bg-white p-6 sm:p-8 shadow-xs space-y-6"
        >
          {/* Title & Category */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="offer-title" className="block text-sm font-semibold text-[#202923]">
                Offer title <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="offer-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={Boolean(fieldErrors["offer-title"])}
                aria-describedby={fieldErrors["offer-title"] ? "offer-title-error" : undefined}
                placeholder="e.g. Evening Simit & Poğaça Box"
                className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              />
              {fieldErrors["offer-title"] ? (
                <p id="offer-title-error" className="text-xs font-medium text-[#B91C1C]">
                  {fieldErrors["offer-title"]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="offer-category" className="block text-sm font-semibold text-[#202923]">
                Category <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                id="offer-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as OfferCategory)}
                className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-3.5 text-sm font-medium text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] cursor-pointer"
              >
                {(Object.keys(UI_COPY.categories) as OfferCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {UI_COPY.categories[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label htmlFor="offer-description" className="block text-sm font-semibold text-[#202923]">
              What&apos;s inside? <span className="text-[#B91C1C]">*</span>
            </label>
            <textarea
              id="offer-description"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={Boolean(fieldErrors["offer-description"])}
              aria-describedby={
                fieldErrors["offer-description"] ? "offer-description-error" : undefined
              }
              placeholder="Describe the freshly prepared items, portions, or surprise assortment included in this surplus basket."
              className="w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] p-3.5 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
            />
            {fieldErrors["offer-description"] ? (
              <p id="offer-description-error" className="text-xs font-medium text-[#B91C1C]">
                {fieldErrors["offer-description"]}
              </p>
            ) : null}
          </div>

          {/* Pricing & Quantity */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="offer-original-price"
                className="block text-sm font-semibold text-[#202923]"
              >
                Original price (₺) <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="offer-original-price"
                type="number"
                step="0.01"
                min="1.00"
                required
                value={originalPriceTry}
                onChange={(e) => setOriginalPriceTry(e.target.value)}
                aria-invalid={Boolean(fieldErrors["offer-original-price"])}
                aria-describedby={
                  fieldErrors["offer-original-price"] ? "offer-original-price-error" : undefined
                }
                className="font-mono-tabular h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              />
              <p className="text-[11px] text-[#4E5C53] font-mono-tabular">
                {originalKurus.toLocaleString("en-US")} kuruş
              </p>
              {fieldErrors["offer-original-price"] ? (
                <p id="offer-original-price-error" className="text-xs font-medium text-[#B91C1C]">
                  {fieldErrors["offer-original-price"]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="offer-discounted-price"
                className="block text-sm font-semibold text-[#202923]"
              >
                Discounted price (₺) <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="offer-discounted-price"
                type="number"
                step="0.01"
                min="1.00"
                required
                value={discountedPriceTry}
                onChange={(e) => setDiscountedPriceTry(e.target.value)}
                aria-invalid={Boolean(fieldErrors["offer-discounted-price"])}
                aria-describedby={
                  fieldErrors["offer-discounted-price"]
                    ? "offer-discounted-price-error"
                    : undefined
                }
                className="font-mono-tabular h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              />
              <p className="text-[11px] text-[#173F35] font-mono-tabular">
                {discountedKurus.toLocaleString("en-US")} kuruş
                {previewDiscount > 0 ? ` • -${previewDiscount}% off` : ""}
              </p>
              {fieldErrors["offer-discounted-price"] ? (
                <p id="offer-discounted-price-error" className="text-xs font-medium text-[#B91C1C]">
                  {fieldErrors["offer-discounted-price"]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="offer-quantity" className="block text-sm font-semibold text-[#202923]">
                Total baskets <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="offer-quantity"
                type="number"
                min={Math.max(1, reservedAlready)}
                max={500}
                required
                value={totalQuantity}
                onChange={(e) => setTotalQuantity(e.target.value)}
                aria-invalid={Boolean(fieldErrors["offer-quantity"])}
                aria-describedby={fieldErrors["offer-quantity"] ? "offer-quantity-error" : undefined}
                className="font-mono-tabular h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-4 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              />
              {reservedAlready > 0 ? (
                <p className="text-[11px] text-[#4E5C53]">
                  {reservedAlready} already reserved (minimum total)
                </p>
              ) : null}
              {fieldErrors["offer-quantity"] ? (
                <p id="offer-quantity-error" className="text-xs font-medium text-[#B91C1C]">
                  {fieldErrors["offer-quantity"]}
                </p>
              ) : null}
            </div>
          </div>

          {/* Pickup window (Explicit Europe/Istanbul UTC+3) */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="offer-pickup-start"
                className="block text-sm font-semibold text-[#202923]"
              >
                Pickup starts ({BUSINESS_TIMEZONE_LABEL}) <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="offer-pickup-start"
                type="datetime-local"
                required
                value={pickupStart}
                onChange={(e) => setPickupStart(e.target.value)}
                aria-invalid={Boolean(fieldErrors["offer-pickup-start"])}
                aria-describedby={
                  fieldErrors["offer-pickup-start"] ? "offer-pickup-start-error" : undefined
                }
                className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-3.5 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              />
              {fieldErrors["offer-pickup-start"] ? (
                <p id="offer-pickup-start-error" className="text-xs font-medium text-[#B91C1C]">
                  {fieldErrors["offer-pickup-start"]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="offer-pickup-end"
                className="block text-sm font-semibold text-[#202923]"
              >
                Pickup ends ({BUSINESS_TIMEZONE_LABEL}) <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="offer-pickup-end"
                type="datetime-local"
                required
                value={pickupEnd}
                onChange={(e) => setPickupEnd(e.target.value)}
                aria-invalid={Boolean(fieldErrors["offer-pickup-end"])}
                aria-describedby={
                  fieldErrors["offer-pickup-end"] ? "offer-pickup-end-error" : undefined
                }
                className="h-11 w-full rounded-xl border border-[#DCD9CC] bg-[#F8F6EF] px-3.5 text-sm text-[#202923] focus:border-[#173F35] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
              />
              {fieldErrors["offer-pickup-end"] ? (
                <p id="offer-pickup-end-error" className="text-xs font-medium text-[#B91C1C]">
                  {fieldErrors["offer-pickup-end"]}
                </p>
              ) : null}
            </div>
          </div>

          {/* Custom Image Upload / URL + Quick Presets */}
          <div className="space-y-2.5">
            <ImageUploadField
              id="offer-image-url"
              label="Food photo"
              value={imageUrl}
              onChange={setImageUrl}
              onUploadErrorChange={setImageUploadError}
              error={fieldErrors["offer-image-url"]}
              errorId="offer-image-url-error"
            />
            {mode === "edit" && initialOffer?.imageUrl && !imageUrl.trim() ? (
              <p className="text-xs font-medium text-[#9A3412]">
                Existing offer photo will be removed when you save.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4E5C53]">
                <Sparkles className="h-3.5 w-3.5 text-[#173F35]" aria-hidden="true" />
                Or quick sample:
              </span>
              {CURATED_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setImageUploadError(null);
                    setImageUrl(preset.url);
                  }}
                  className="rounded-full border border-[#DCD9CC] bg-[#F8F6EF] px-3 py-1 text-xs font-medium text-[#202923] hover:border-[#173F35] hover:bg-[#E7F2DF] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Publish / Draft Controls */}
          <div className="flex flex-col-reverse gap-3 border-t border-[#EFECE1] pt-6 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => void submitWithStatus("DRAFT")}
            >
              Save as Draft
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting
                ? "Saving offer..."
                : mode === "create"
                  ? "Publish Offer Now"
                  : "Save & Publish"}
            </Button>
          </div>
        </form>

        {/* Live Marketplace Card Preview */}
        <aside className="lg:col-span-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
            Live Marketplace Preview
          </p>
          <div className="overflow-hidden rounded-2xl border border-[#DCD9CC] bg-white shadow-xs">
            <div className="relative aspect-[16/10] w-full bg-[#EFECE1]">
              <OfferImage
                src={imageUrl || null}
                alt={title || "Offer preview"}
                category={category}
                className="h-full w-full"
              />
              {previewDiscount > 0 ? (
                <span className="font-mono-tabular absolute left-3 top-3 rounded-full bg-[#F28B62] px-2.5 py-1 text-xs font-bold text-[#202923]">
                  -{previewDiscount}%
                </span>
              ) : null}
              <Badge tone="forest" className="absolute right-3 top-3">
                {UI_COPY.categories[category].label}
              </Badge>
            </div>
            <div className="p-5 space-y-2.5">
              <h3 className="font-display text-lg text-[#202923]">
                {title.trim() || "Your Surplus Basket Title"}
              </h3>
              <p className="text-xs text-[#4E5C53] line-clamp-2">
                {description.trim() ||
                  "Describe what customers will collect during the pickup window."}
              </p>
              <div className="flex items-end justify-between border-t border-[#EFECE1] pt-3">
                <div>
                  <span className="font-mono-tabular block text-xs text-[#4E5C53] line-through">
                    {formatTry(originalKurus)}
                  </span>
                  <span className="font-mono-tabular text-lg font-bold text-[#173F35]">
                    {formatTry(discountedKurus)}
                  </span>
                </div>
                <Badge tone="fresh">{totalQuantity || "0"} baskets</Badge>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
