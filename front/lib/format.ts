/** Explicit business timezone for Turkish LastCall partners and pickup windows. */
export const BUSINESS_TIMEZONE = "Europe/Istanbul";
export const BUSINESS_TIMEZONE_LABEL = "Istanbul time (UTC+3)";

/** Turkish Lira amounts are stored as integer kuruş (1 ₺ = 100 kuruş). */
const tryFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatTry(kurus: number): string {
  const safeValue = Number.isFinite(kurus) ? kurus : 0;
  return `₺${tryFormatter.format(safeValue / 100)}`;
}

export function kurusToTryInput(kurus: number): string {
  return (kurus / 100).toFixed(2);
}

export function tryInputToKurus(raw: string): number {
  const normalized = raw.replace(",", ".").trim();
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }
  return Math.round(parsed * 100);
}

export function calculateDiscountPercent(
  originalKurus: number,
  discountedKurus: number,
): number {
  if (originalKurus <= 0 || discountedKurus >= originalKurus) {
    return 0;
  }
  return Math.round(((originalKurus - discountedKurus) / originalKurus) * 100);
}

function getIstanbulDateParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour"),
    minute: pick("minute"),
    second: pick("second"),
  };
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const num = (type: Intl.DateTimeFormatPartTypes) =>
    Number.parseInt(parts.find((p) => p.type === type)?.value ?? "0", 10);

  const asUtc = Date.UTC(
    num("year"),
    num("month") - 1,
    num("day"),
    num("hour"),
    num("minute"),
    num("second"),
  );
  // Truncate sub-second milliseconds on `date` for clean minute/second offset comparison
  const baseUtc = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - baseUtc;
}

export function formatPickupWindow(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "Schedule unavailable";
  }

  const startParts = getIstanbulDateParts(start);
  const endParts = getIstanbulDateParts(end);
  const sameDay =
    startParts.year === endParts.year &&
    startParts.month === endParts.month &&
    startParts.day === endParts.day;

  const dateFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  if (sameDay) {
    return `${dateFmt.format(start)}, ${timeFmt.format(start)} – ${timeFmt.format(end)} (TRT)`;
  }

  return `${dateFmt.format(start)} ${timeFmt.format(start)} – ${dateFmt.format(end)} ${timeFmt.format(end)} (TRT)`;
}

export function formatDateTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return `${new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIMEZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date)} TRT`;
}

/** Formats an ISO timestamp into `YYYY-MM-DDTHH:mm` in Europe/Istanbul business time. */
export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const p = getIstanbulDateParts(date);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/**
 * Interprets a `datetime-local` string (`YYYY-MM-DDTHH:mm`) as Europe/Istanbul wall-clock time
 * and converts it deterministically to an ISO-8601 UTC string regardless of visitor device timezone.
 */
export function istanbulLocalInputToIso(localValue: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    localValue.trim(),
  );
  if (!match) {
    return null;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const hour = Number.parseInt(match[4], 10);
  const minute = Number.parseInt(match[5], 10);
  const second = match[6] ? Number.parseInt(match[6], 10) : 0;

  // Validate calendar bounds (reject e.g. Feb 30)
  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const probe = new Date(naiveUtc);
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day ||
    probe.getUTCHours() !== hour ||
    probe.getUTCMinutes() !== minute
  ) {
    return null;
  }

  // Two-pass IANA offset refinement handles both modern UTC+3 and historical DST boundaries accurately
  const offset1 = getTimeZoneOffsetMs(new Date(naiveUtc), BUSINESS_TIMEZONE);
  const candidate = naiveUtc - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(candidate), BUSINESS_TIMEZONE);
  const exactUtcMs = naiveUtc - offset2;
  return new Date(exactUtcMs).toISOString();
}
