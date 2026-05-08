"use client";

import { useQuery } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import { getMissionApi } from "@/endpoints/missions";
import type { Mission } from "@/types/missions";

/**
 * Fetch a single mission. Used by the expanded mission detail panel.
 */
export function useMission(missionId: string | null) {
  return useQuery<Mission>({
    queryKey: [keys["get.mission"], missionId],
    queryFn: () => getMissionApi(missionId!),
    enabled: Boolean(missionId),
    refetchInterval: (query) => (query.state.data?.inFlight ? 1_000 : false),
  });
}
