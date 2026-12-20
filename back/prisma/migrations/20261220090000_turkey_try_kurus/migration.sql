-- LastCall moves from Tunisia (TND, stored in millimes = 1/1000) to Turkey (TRY, stored in kuruş = 1/100).

-- 1. Remove the old Tunisian demo partners. Their businesses, offers and the reservations
--    on those offers are removed through the existing ON DELETE CASCADE foreign keys.
--    Accounts created by real users are not touched.
DELETE FROM "User"
WHERE "email" IN (
  'bakery@demo.lastcall.tn',
  'kitchen@demo.lastcall.tn',
  'patisserie@demo.lastcall.tn',
  'market@demo.lastcall.tn'
);

-- 2. Rename the price columns to the new minor unit.
ALTER TABLE "Offer" RENAME COLUMN "originalPriceMillimes" TO "originalPriceKurus";
ALTER TABLE "Offer" RENAME COLUMN "discountedPriceMillimes" TO "discountedPriceKurus";
ALTER TABLE "Reservation" RENAME COLUMN "totalPriceMillimes" TO "totalPriceKurus";

-- 3. Convert remaining user-created amounts from 1/1000 to 1/100 units, keeping the
--    displayed number the same (e.g. 16.000 TND becomes ₺16.00).
UPDATE "Offer"
SET "originalPriceKurus" = GREATEST(2, ROUND("originalPriceKurus" / 10.0)::INTEGER),
    "discountedPriceKurus" = GREATEST(1, ROUND("discountedPriceKurus" / 10.0)::INTEGER);

-- Keep the "discounted < original" rule true after rounding.
UPDATE "Offer"
SET "discountedPriceKurus" = "originalPriceKurus" - 1
WHERE "discountedPriceKurus" >= "originalPriceKurus";

UPDATE "Reservation"
SET "totalPriceKurus" = ROUND("totalPriceKurus" / 10.0)::INTEGER;
