"use client";

import { useVitals } from "@/hooks/vitals/useVitals";
import { VitalSigns } from "@/components/dashboard/VitalSigns";

/**
 * Pulls revenue/pipeline numbers via the useVitals hook and hands them
 * to the headless VitalSigns component. The headless side stays free of
 * data-fetching concerns.
 */
export function ControlledVitalSigns() {
  const { data, isLoading } = useVitals();
  return <VitalSigns data={data} loading={isLoading} />;
}
