/**
 * Aggregate revenue + pipeline numbers shown in the left rail.
 * Backend computes these from Stripe + HubSpot; UI just renders them.
 */

export interface VitalSigns {
  /** Cents */
  mrrCents: number;
  /** Week-over-week MRR delta as a decimal (0.124 = +12.4%). */
  mrrWowDelta: number;
  /** 30-day MRR sparkline points — most recent last. */
  mrrSparkline: number[];

  todayPaymentsCount: number;
  /** Cents */
  todayCollectedCents: number;

  pipeline: {
    leads: number;
    trial: number;
    /** Total HubSpot contacts at lifecyclestage = "customer". */
    customers: number;
    /** Today's paid count, derived from local missions table. */
    paidToday: number;
  };
}
