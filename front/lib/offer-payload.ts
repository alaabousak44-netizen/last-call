import type { ReservationStatus } from "./types";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

/** Kept safely below the backend IsImageSource 2,500,000-character limit and 5 MB JSON body limit. */
export const MAX_DATA_IMAGE_URI_LENGTH = 2_400_000;

const DATA_IMAGE_URI_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$/;

/**
 * Resolves the `imageUrl` payload field for offer create vs edit forms:
 * - Create mode: empty string -> `undefined` (omit optional field).
 * - Edit mode:
 *   - Unchanged non-empty value -> kept string
 *   - Replaced non-empty value -> new string
 *   - Cleared (`""`) -> explicit `null` so the backend removes the stored image.
 */
export function resolveOfferImagePayload(
  mode: "create" | "edit",
  imageInput: string,
): string | null | undefined {
  const trimmed = imageInput.trim();
  if (trimmed.length > 0) {
    return trimmed;
  }
  return mode === "edit" ? null : undefined;
}

export function validateImageSourceInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("data:image/")) {
    if (trimmed.length > MAX_DATA_IMAGE_URI_LENGTH) {
      return "Compressed image is still too large for upload (max ~1.8 MB). Please choose a smaller image or paste an image URL.";
    }
    if (!DATA_IMAGE_URI_REGEX.test(trimmed)) {
      return "Unsupported uploaded image format. Use PNG, JPG, WebP, GIF, or AVIF.";
    }
    return null;
  }

  if (trimmed.length > 2048) {
    return "Image URL is too long (maximum 2048 characters).";
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "Image URL must start with http:// or https://.";
    }
    return null;
  } catch {
    return "Upload an image file or enter a valid http:// or https:// URL.";
  }
}

/**
 * Computes savings strictly from historical price snapshots recorded at reservation time.
 * Cancelled and expired reservations contribute 0 savings.
 */
export function calculateReservationSavingsKurus(reservation: {
  status: ReservationStatus;
  quantity: number;
  originalUnitPriceKurus: number;
  discountedUnitPriceKurus: number;
}): number {
  if (reservation.status === "CANCELLED" || reservation.status === "EXPIRED") {
    return 0;
  }
  const unitSavings = Math.max(
    0,
    reservation.originalUnitPriceKurus - reservation.discountedUnitPriceKurus,
  );
  return unitSavings * Math.max(0, reservation.quantity);
}

export function isTerminalReservationStatus(status: ReservationStatus): boolean {
  return status === "PICKED_UP" || status === "CANCELLED" || status === "EXPIRED";
}
