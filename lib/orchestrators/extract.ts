import "server-only";

/**
 * Field extractors for Stripe webhook payloads.
 *
 * Stripe events' `data.object` is a `PaymentIntent`, `Invoice`,
 * `Subscription`, or `Charge` depending on event type. The orchestrator
 * handles all of them uniformly by reading whichever fields each carries
 * for customer name / email / amount.
 *
 * Notably:
 *   • PaymentIntent events do NOT carry `billing_details` reliably — the
 *     charge object does, but it's only expanded when explicitly asked.
 *   • metadata is the side-channel: Checkout sessions stamp customer_name
 *     and customer_email into metadata so the orchestrator can recover
 *     identity from any of the downstream events (PI, invoice, subscription).
 */

export interface StripeEvent {
  id?: string;
  type?: string;
  data?: {
    object?: Record<string, unknown>;
  };
}

function getString(
  o: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  const v = o?.[key];
  return typeof v === "string" ? v : undefined;
}

function getNumber(
  o: Record<string, unknown> | undefined,
  key: string,
): number | undefined {
  const v = o?.[key];
  return typeof v === "number" ? v : undefined;
}

export function pickCustomerName(
  obj: Record<string, unknown> | undefined,
): string | undefined {
  if (!obj) return undefined;
  const billing = obj.billing_details as Record<string, unknown> | undefined;
  const metadata = obj.metadata as Record<string, unknown> | undefined;
  return (
    getString(billing, "name") ||
    getString(metadata, "customer_name") ||
    getString(obj, "customer_name") ||
    getString(obj, "name") ||
    undefined
  );
}

export function pickEmail(
  obj: Record<string, unknown> | undefined,
): string | undefined {
  if (!obj) return undefined;
  const billing = obj.billing_details as Record<string, unknown> | undefined;
  const metadata = obj.metadata as Record<string, unknown> | undefined;
  return (
    getString(billing, "email") ||
    getString(obj, "receipt_email") ||
    getString(metadata, "customer_email") ||
    getString(obj, "customer_email") ||
    undefined
  );
}

export function pickAmountCents(
  obj: Record<string, unknown> | undefined,
): number | undefined {
  return (
    getNumber(obj, "amount_received") ||
    getNumber(obj, "amount_paid") ||
    getNumber(obj, "amount") ||
    undefined
  );
}
