-- Forward-only hardening migration:
-- 1. Add EXPIRED reservation lifecycle state and expiredAt timestamp.
-- 2. Add discountBasisPoints on Offer for DB-level discount sorting & indexing.
-- 3. Add historical unit price snapshots on Reservation (originalUnitPriceKurus, discountedUnitPriceKurus)
--    with safe backfill for any pre-existing rows.
-- 4. Add PostgreSQL CHECK integrity constraints on Offer and Reservation.

-- 1. Extend ReservationStatus enum
ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

-- 2. Add discountBasisPoints to Offer and backfill accurately
ALTER TABLE "Offer" ADD COLUMN IF NOT EXISTS "discountBasisPoints" INTEGER;

UPDATE "Offer"
SET "originalPriceKurus" = GREATEST(2, "originalPriceKurus"),
    "discountedPriceKurus" = GREATEST(1, LEAST("discountedPriceKurus", GREATEST(2, "originalPriceKurus") - 1)),
    "totalQuantity" = GREATEST(1, "totalQuantity"),
    "availableQuantity" = GREATEST(0, LEAST("availableQuantity", GREATEST(1, "totalQuantity")));

UPDATE "Offer"
SET "discountBasisPoints" = GREATEST(
  1,
  LEAST(
    9999,
    ROUND((("originalPriceKurus" - "discountedPriceKurus")::NUMERIC * 10000) / "originalPriceKurus")::INTEGER
  )
)
WHERE "discountBasisPoints" IS NULL;

ALTER TABLE "Offer" ALTER COLUMN "discountBasisPoints" SET DEFAULT 5000;
ALTER TABLE "Offer" ALTER COLUMN "discountBasisPoints" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "Offer_status_discountBasisPoints_idx"
  ON "Offer"("status", "discountBasisPoints" DESC);

-- 3. Add expiredAt and historical unit price snapshot columns to Reservation
ALTER TABLE "Reservation" ADD COLUMN IF NOT EXISTS "expiredAt" TIMESTAMP(3);
ALTER TABLE "Reservation" ADD COLUMN IF NOT EXISTS "originalUnitPriceKurus" INTEGER;
ALTER TABLE "Reservation" ADD COLUMN IF NOT EXISTS "discountedUnitPriceKurus" INTEGER;

-- Backfill legacy reservations:
-- - discountedUnitPriceKurus is reconstructed from totalPriceKurus / quantity (actual charged unit price).
-- - originalUnitPriceKurus falls back to the offer's current originalPriceKurus (guaranteed > discountedUnitPriceKurus).
UPDATE "Reservation" AS r
SET "discountedUnitPriceKurus" = GREATEST(1, ROUND(r."totalPriceKurus"::NUMERIC / GREATEST(r."quantity", 1))::INTEGER),
    "originalUnitPriceKurus" = GREATEST(
      o."originalPriceKurus",
      GREATEST(1, ROUND(r."totalPriceKurus"::NUMERIC / GREATEST(r."quantity", 1))::INTEGER) + 1
    )
FROM "Offer" AS o
WHERE r."offerId" = o."id"
  AND (r."originalUnitPriceKurus" IS NULL OR r."discountedUnitPriceKurus" IS NULL);

ALTER TABLE "Reservation" ALTER COLUMN "originalUnitPriceKurus" SET NOT NULL;
ALTER TABLE "Reservation" ALTER COLUMN "discountedUnitPriceKurus" SET NOT NULL;

-- 4. Database-level CHECK integrity constraints
ALTER TABLE "Offer"
  ADD CONSTRAINT "Offer_originalPriceKurus_positive_chk" CHECK ("originalPriceKurus" > 0),
  ADD CONSTRAINT "Offer_discountedPriceKurus_positive_chk" CHECK ("discountedPriceKurus" > 0),
  ADD CONSTRAINT "Offer_discounted_lt_original_chk" CHECK ("discountedPriceKurus" < "originalPriceKurus"),
  ADD CONSTRAINT "Offer_totalQuantity_positive_chk" CHECK ("totalQuantity" > 0),
  ADD CONSTRAINT "Offer_availableQuantity_bounds_chk" CHECK ("availableQuantity" >= 0 AND "availableQuantity" <= "totalQuantity"),
  ADD CONSTRAINT "Offer_pickup_window_order_chk" CHECK ("pickupStartAt" < "pickupEndAt"),
  ADD CONSTRAINT "Offer_discountBasisPoints_bounds_chk" CHECK ("discountBasisPoints" > 0 AND "discountBasisPoints" < 10000);

ALTER TABLE "Reservation"
  ADD CONSTRAINT "Reservation_quantity_positive_chk" CHECK ("quantity" > 0),
  ADD CONSTRAINT "Reservation_totalPriceKurus_nonneg_chk" CHECK ("totalPriceKurus" >= 0),
  ADD CONSTRAINT "Reservation_unit_prices_valid_chk" CHECK (
    "originalUnitPriceKurus" > 0
    AND "discountedUnitPriceKurus" > 0
    AND "discountedUnitPriceKurus" < "originalUnitPriceKurus"
  );
