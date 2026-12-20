import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeRedirectPath } from "../auth-redirect.ts";
import { shouldClearSessionOnError } from "../auth-session.ts";
import {
  evaluatePasswordStrength,
  validateLoginField,
  validateRegisterAccountFields,
  validateRegisterBusinessFields,
} from "../auth-validation.ts";
import {
  calculateDiscountPercent,
  formatDateTimeShort,
  formatPickupWindow,
  formatTry,
  istanbulLocalInputToIso,
  kurusToTryInput,
  toDatetimeLocalValue,
  tryInputToKurus,
} from "../format.ts";
import {
  parseOfferFiltersFromSearchParams,
  serializeOfferFiltersToQueryString,
} from "../offer-filters.ts";
import {
  calculateReservationSavingsKurus,
  isTerminalReservationStatus,
  MAX_DATA_IMAGE_URI_LENGTH,
  resolveOfferImagePayload,
  validateImageSourceInput,
} from "../offer-payload.ts";
import {
  clampPageToTotalPages,
  dedupeById,
  formatPageSummary,
  resetPageForFilterChange,
} from "../pagination.ts";

describe("Login redirect sanitization (sanitizeRedirectPath)", () => {
  it("accepts clean internal relative paths with query and hash", () => {
    assert.equal(sanitizeRedirectPath("/offers/abc-123?qty=2#pickup", "/dashboard"), "/offers/abc-123?qty=2#pickup");
    assert.equal(sanitizeRedirectPath("/partner", "/dashboard"), "/partner");
  });

  it("rejects protocol-relative URLs, external URLs, backslash bypasses, and auth loops", () => {
    assert.equal(sanitizeRedirectPath("//evil.com/steal", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("https://evil.com/phish", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("http://evil.com", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/\\evil.com", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("javascript:alert(1)", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/login?next=/partner", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/register", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/offers\nSet-Cookie:x=1", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath("", "/dashboard"), "/dashboard");
    assert.equal(sanitizeRedirectPath(null, "/dashboard"), "/dashboard");
  });
});

describe("Marketplace filter URL parsing & serialization", () => {
  it("parses valid filters and sanitizes invalid values", () => {
    const parsed = parseOfferFiltersFromSearchParams(
      new URLSearchParams("search=simit&city=Istanbul&category=bakery&sortBy=discountDesc&availableOnly=true&maxPriceKurus=25000&page=2"),
    );
    assert.deepEqual(parsed, {
      search: "simit",
      city: "Istanbul",
      category: "BAKERY",
      sortBy: "discountDesc",
      availableOnly: true,
      maxPriceKurus: "25000",
      page: 2,
    });

    const bad = parseOfferFiltersFromSearchParams(
      new URLSearchParams("category=INVALID&sortBy=unknown&page=-5&maxPriceKurus=10"),
    );
    assert.equal(bad.category, "");
    assert.equal(bad.sortBy, "newest");
    assert.equal(bad.page, 1);
    assert.equal(bad.maxPriceKurus, "");
  });

  it("serializes filters cleanly and omits default values", () => {
    const qs = serializeOfferFiltersToQueryString({
      search: "  baklava ",
      city: "Izmir",
      category: "PASTRIES",
      sortBy: "priceAsc",
      availableOnly: true,
      maxPriceKurus: "25000",
      page: 3,
    });
    assert.equal(
      qs,
      "search=baklava&category=PASTRIES&city=Izmir&sortBy=priceAsc&availableOnly=true&maxPriceKurus=25000&page=3",
    );

    const defaultsQs = serializeOfferFiltersToQueryString({
      search: "",
      city: "",
      category: "",
      sortBy: "newest",
      availableOnly: false,
      maxPriceKurus: "",
      page: 1,
    });
    assert.equal(defaultsQs, "");
  });
});

describe("Offer image 3-state handling & validation", () => {
  it("distinguishes create omission vs edit explicit null removal vs replacement", () => {
    assert.equal(resolveOfferImagePayload("create", ""), undefined);
    assert.equal(resolveOfferImagePayload("edit", ""), null);
    assert.equal(resolveOfferImagePayload("edit", "   "), null);
    assert.equal(
      resolveOfferImagePayload("edit", "https://images.unsplash.com/photo-1"),
      "https://images.unsplash.com/photo-1",
    );
  });

  it("validates allowed URLs, data URIs, and rejects oversized or unsupported MIME URIs", () => {
    assert.equal(validateImageSourceInput(""), null);
    assert.equal(validateImageSourceInput("https://example.com/bread.jpg"), null);
    assert.ok(validateImageSourceInput("javascript:alert(1)"));
    assert.ok(validateImageSourceInput("data:image/svg+xml;base64,PHN2Zz4="));
    const huge = `data:image/jpeg;base64,${"A".repeat(MAX_DATA_IMAGE_URI_LENGTH + 100)}`;
    assert.ok(validateImageSourceInput(huge));
  });
});

describe("Reservation status lifecycle & historical snapshot savings", () => {
  it("marks PICKED_UP, CANCELLED, and EXPIRED as terminal statuses", () => {
    assert.equal(isTerminalReservationStatus("RESERVED"), false);
    assert.equal(isTerminalReservationStatus("PICKED_UP"), true);
    assert.equal(isTerminalReservationStatus("CANCELLED"), true);
    assert.equal(isTerminalReservationStatus("EXPIRED"), true);
  });

  it("computes savings strictly from snapshot prices and excludes cancelled/expired orders", () => {
    assert.equal(
      calculateReservationSavingsKurus({
        status: "PICKED_UP",
        quantity: 2,
        originalUnitPriceKurus: 40000,
        discountedUnitPriceKurus: 16500,
      }),
      47000,
    );
    assert.equal(
      calculateReservationSavingsKurus({
        status: "CANCELLED",
        quantity: 2,
        originalUnitPriceKurus: 40000,
        discountedUnitPriceKurus: 16500,
      }),
      0,
    );
    assert.equal(
      calculateReservationSavingsKurus({
        status: "EXPIRED",
        quantity: 2,
        originalUnitPriceKurus: 40000,
        discountedUnitPriceKurus: 16500,
      }),
      0,
    );
  });
});

describe("TRY / kuruş conversions & Europe/Istanbul timezone handling", () => {
  it("formats and converts TRY <-> kuruş accurately without floating-point drift", () => {
    assert.equal(formatTry(16500), "₺165.00");
    assert.equal(formatTry(9050), "₺90.50");
    assert.equal(kurusToTryInput(18550), "185.50");
    assert.equal(tryInputToKurus("185.50"), 18550);
    assert.equal(tryInputToKurus("185,50"), 18550);
    assert.equal(tryInputToKurus("-10"), 0);
    assert.equal(calculateDiscountPercent(40000, 16500), 59);
  });

  it("round-trips Europe/Istanbul datetime-local inputs across midnight regardless of host timezone", () => {
    // 2026-12-20T22:30:00.000Z is 2026-12-21 01:30 in Europe/Istanbul (UTC+3)
    const utcMidnightCross = "2026-12-20T22:30:00.000Z";
    const localIstanbul = toDatetimeLocalValue(utcMidnightCross);
    assert.equal(localIstanbul, "2026-12-21T01:30");
    assert.equal(istanbulLocalInputToIso(localIstanbul), utcMidnightCross);

    // Formatting uses explicit Istanbul calendar date & TRT label
    const formattedWindow = formatPickupWindow(
      "2026-12-20T16:00:00.000Z",
      "2026-12-20T19:30:00.000Z",
    );
    assert.match(formattedWindow, /19:00 – 22:30 \(TRT\)/);
    assert.match(formatDateTimeShort("2026-12-20T16:00:00.000Z"), /19:00 TRT$/);

    // Reject invalid calendar dates like Feb 30
    assert.equal(istanbulLocalInputToIso("2026-02-30T14:00"), null);
  });
});

describe("AuthContext error classification (shouldClearSessionOnError)", () => {
  it("clears session only on explicit 401 Unauthorized and preserves user on 5xx / network errors", () => {
    assert.equal(shouldClearSessionOnError({ statusCode: 401, message: "Unauthorized" }), true);
    assert.equal(shouldClearSessionOnError({ statusCode: 500, message: "Server Error" }), false);
    assert.equal(shouldClearSessionOnError({ statusCode: 503, message: "Unavailable" }), false);
    assert.equal(shouldClearSessionOnError({ statusCode: 429, message: "Rate Limited" }), false);
    assert.equal(shouldClearSessionOnError(new TypeError("Failed to fetch")), false);
  });
});

describe("Pagination helpers (records beyond page 1, clamping, filter resets & dedupe)", () => {
  it("preserves valid pages beyond page 1 and clamps out-of-range pages when records shrink", () => {
    // 25 records across 3 pages -> page 2 and page 3 stay valid
    assert.equal(clampPageToTotalPages(2, { total: 25, totalPages: 3 }), 2);
    assert.equal(clampPageToTotalPages(3, { total: 25, totalPages: 3 }), 3);

    // Cancelling or pausing the last item on page 3 reduces totalPages to 2 -> clamps to 2
    assert.equal(clampPageToTotalPages(3, { total: 20, totalPages: 2 }), 2);

    // Empty result set or invalid negative page -> clamps safely to 1
    assert.equal(clampPageToTotalPages(4, { total: 0, totalPages: 1 }), 1);
    assert.equal(clampPageToTotalPages(0, { total: 12, totalPages: 2 }), 1);
    assert.equal(clampPageToTotalPages(-2, { total: 12, totalPages: 2 }), 1);
  });

  it("resets page to 1 when filter changes and keeps current page when filter is unchanged", () => {
    assert.deepEqual(resetPageForFilterChange("", "ACTIVE", 3), { filter: "ACTIVE", page: 1 });
    assert.deepEqual(resetPageForFilterChange("ACTIVE", "PAUSED", 2), { filter: "PAUSED", page: 1 });
    assert.deepEqual(resetPageForFilterChange("ACTIVE", "ACTIVE", 2), { filter: "ACTIVE", page: 2 });
  });

  it("prevents duplicate records across page updates while preserving order and formats summary", () => {
    const deduped = dedupeById([
      { id: "offer-1", title: "First" },
      { id: "offer-2", title: "Second" },
      { id: "offer-1", title: "Duplicate" },
      { id: "offer-3", title: "Third" },
    ]);
    assert.deepEqual(
      deduped.map((item) => item.id),
      ["offer-1", "offer-2", "offer-3"],
    );
    assert.equal(
      formatPageSummary({ page: 2, totalPages: 4, total: 35 }, "offers"),
      "Page 2 of 4 (35 offers)",
    );
    assert.equal(
      formatPageSummary({ page: 2, totalPages: 2, total: 14 }, "active"),
      "Page 2 of 2 (14 active)",
    );
  });
});

describe("Auth form validation & password strength meter", () => {
  it("scores password strength accurately while matching the 8-char backend minimum", () => {
    assert.deepEqual(
      {
        score: evaluatePasswordStrength("").score,
        label: evaluatePasswordStrength("").label,
        meetsMinimum: evaluatePasswordStrength("").meetsMinimum,
      },
      { score: 0, label: "Too short", meetsMinimum: false },
    );
    assert.equal(evaluatePasswordStrength("abc123").meetsMinimum, false);
    assert.equal(evaluatePasswordStrength("abcdefgh").label, "Fair");
    assert.equal(evaluatePasswordStrength("abcdefgh").meetsMinimum, true);
    assert.equal(evaluatePasswordStrength("Abcdefg1").label, "Good");
    assert.equal(evaluatePasswordStrength("Abcdefg1!").label, "Strong");
    assert.equal(evaluatePasswordStrength("Abcdefg1!").score, 4);
  });

  it("validates login fields, optional registration phone, password match, and business fields", () => {
    assert.ok(validateLoginField("email", "not-an-email"));
    assert.equal(validateLoginField("email", "user@example.com.tr"), null);
    assert.ok(validateLoginField("password", ""));
    assert.equal(validateLoginField("password", "x"), null);

    const accountErrors = validateRegisterAccountFields({
      firstName: "A",
      lastName: "Yılmaz",
      email: "bad-email",
      phone: "123",
      password: "Password1!",
      confirmPassword: "Password2!",
    });
    assert.ok(accountErrors["reg-first-name"]);
    assert.equal(accountErrors["reg-last-name"], undefined);
    assert.ok(accountErrors["reg-email"]);
    assert.ok(accountErrors["reg-phone"]);
    assert.equal(accountErrors["reg-password"], undefined);
    assert.ok(accountErrors["reg-confirm-password"]);

    const cleanAccount = validateRegisterAccountFields({
      firstName: "Elif",
      lastName: "Yılmaz",
      email: "elif@example.com.tr",
      phone: "",
      password: "Password1!",
      confirmPassword: "Password1!",
    });
    assert.deepEqual(cleanAccount, {});

    const bizErrors = validateRegisterBusinessFields({
      businessName: "K",
      businessCity: "I",
      businessAddress: "No 1",
      businessPhone: "123",
      businessDescription: "Too short",
      businessImageUrl: "",
      imageUploadError: "File exceeds 10 MB",
    });
    assert.ok(bizErrors["biz-name"]);
    assert.ok(bizErrors["biz-city"]);
    assert.ok(bizErrors["biz-address"]);
    assert.ok(bizErrors["biz-phone"]);
    assert.ok(bizErrors["biz-description"]);
    assert.equal(bizErrors["biz-image"], "File exceeds 10 MB");
  });
});
