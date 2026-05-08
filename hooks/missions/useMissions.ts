"use client";

import { useQuery } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import { listMissionsApi } from "@/endpoints/missions";
import type { Mission } from "@/types/missions";

/**
 * Polls the mission list every 2s. We poll instead of SSE for the v1 build:
 * it removes a moving piece, and TanStack Query's invalidation makes it
 * cheap to upgrade to SSE later by replacing this hook.
 */
export function useMissions(opts?: { limit?: number }) {
  return useQuery<Mission[]>({
    queryKey: [keys["list.missions"], opts?.limit ?? 50],
    queryFn: () => listMissionsApi({ limit: opts?.limit }),
    refetchInterval: 2_000,
  });
}
