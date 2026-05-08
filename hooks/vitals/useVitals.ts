"use client";

import { useQuery } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import { getVitalsApi } from "@/endpoints/vitals";
import type { VitalSigns } from "@/types/vitals";

export function useVitals() {
  return useQuery<VitalSigns>({
    queryKey: [keys["get.vitals"]],
    queryFn: getVitalsApi,
    refetchInterval: 5_000,
  });
}
