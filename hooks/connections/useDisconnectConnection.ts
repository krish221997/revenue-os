"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import {
  disconnectConnectionApi,
  type DisconnectConnectionResult,
} from "@/endpoints/connections";

/**
 * Disconnects a platform — calls One's vault DELETE + drops the local
 * row, then invalidates connections + vitals + relays so every panel
 * that referenced this platform refreshes.
 */
export function useDisconnectConnection() {
  const queryClient = useQueryClient();
  return useMutation<DisconnectConnectionResult, Error, string>({
    mutationFn: (platform: string) => disconnectConnectionApi(platform),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [keys["list.connections"]] });
      queryClient.invalidateQueries({ queryKey: [keys["get.vitals"]] });
    },
  });
}
