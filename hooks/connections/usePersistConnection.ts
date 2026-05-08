"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import {
  persistConnectionApi,
  type PersistConnectionPayload,
} from "@/endpoints/connections";

/**
 * Mutation hook used after the @withone/auth widget completes a connection.
 * Persists the new connection into our SQLite store and invalidates the
 * connections query so the heat row flips from Connect → status dot.
 */
export function usePersistConnection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PersistConnectionPayload) =>
      persistConnectionApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [keys["list.connections"]] });
      // Vitals depend on which platforms are connected — Stripe drives
      // MRR + sparkline + today's count; HubSpot drives the pipeline
      // tile. Invalidate so just-connected platforms show their numbers
      // without forcing a manual refresh.
      queryClient.invalidateQueries({ queryKey: [keys["get.vitals"]] });
    },
  });
}
