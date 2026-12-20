const DUMMY_ORIGIN = "https://lastcall.internal";

/**
 * Validates and sanitizes the `next` login redirect query parameter.
 * Allows only internal relative paths (e.g. `/offers/123?tab=1`) and rejects
 * protocol-relative URLs (`//evil.com`), external origins, backslash bypasses (`/\evil.com`),
 * control characters, and authentication loop routes (`/login`, `/register`).
 */
export function sanitizeRedirectPath(
  rawNext: string | null | undefined,
  fallback: string,
): string {
  if (!rawNext || typeof rawNext !== "string") {
    return fallback;
  }

  const candidate = rawNext.trim();
  if (
    candidate.length === 0 ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(candidate)
  ) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate, DUMMY_ORIGIN);
  } catch {
    return fallback;
  }

  if (parsed.origin !== DUMMY_ORIGIN || !parsed.pathname.startsWith("/")) {
    return fallback;
  }

  if (parsed.pathname === "/login" || parsed.pathname === "/register") {
    return fallback;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
