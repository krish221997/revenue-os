/**
 * Formatting utilities used across the dashboard. Centralized so currency,
 * date, and amount formatting stays consistent everywhere.
 */

/** Format an integer cents amount as a USD string ("$2,400"). */
export function formatUsd(cents: number): string {
  return cents.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

/** Compact version that drops the dollar sign — useful when prefixed in UI. */
export function formatUsdAmount(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

/** Render a millisecond timestamp as a relative phrase ("12s ago"). */
export function formatRelativeTime(ms: number): string {
  const seconds = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86_400)}d ago`;
}
