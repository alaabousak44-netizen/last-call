import type { PaginationMeta } from "./types";

/**
 * Ensures a requested 1-based page number remains within valid bounds for the
 * server-reported pagination metadata (e.g. after deleting, cancelling, or
 * changing status of the last record on a page > 1).
 */
export function clampPageToTotalPages(
  requestedPage: number,
  meta: Pick<PaginationMeta, "total" | "totalPages">,
): number {
  if (!Number.isFinite(requestedPage) || requestedPage < 1) {
    return 1;
  }
  if (meta.total <= 0) {
    return 1;
  }
  const safeTotalPages = Math.max(1, Math.floor(meta.totalPages));
  return Math.min(Math.floor(requestedPage), safeTotalPages);
}

/**
 * Resets pagination back to page 1 whenever a filter value changes so users
 * are never left viewing an empty higher page of a narrower result set.
 */
export function resetPageForFilterChange<T>(
  currentFilter: T,
  nextFilter: T,
  currentPage: number,
): { filter: T; page: number } {
  if (currentFilter === nextFilter) {
    return { filter: currentFilter, page: Math.max(1, Math.floor(currentPage)) };
  }
  return { filter: nextFilter, page: 1 };
}

/**
 * Defensive deduplication by entity id while preserving server ordering.
 */
export function dedupeById<T extends { id: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      unique.push(item);
    }
  }
  return unique;
}

/**
 * Formats a concise human-readable page indicator including total count.
 */
export function formatPageSummary(
  meta: Pick<PaginationMeta, "page" | "totalPages" | "total">,
  unitLabel = "total",
): string {
  return `Page ${meta.page} of ${meta.totalPages} (${meta.total} ${unitLabel})`;
}
