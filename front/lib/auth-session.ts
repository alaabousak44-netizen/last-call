/**
 * Determines whether a session refresh error explicitly indicates an unauthenticated session.
 * Only HTTP 401 should clear an authenticated user; temporary network failures or 5xx errors
 * should preserve the known state and expose a recoverable error banner.
 */
export function shouldClearSessionOnError(error: unknown): boolean {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof (error as { statusCode: unknown }).statusCode === "number"
  ) {
    return (error as { statusCode: number }).statusCode === 401;
  }
  return false;
}
