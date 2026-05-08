"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  subscribeRelayApi,
  type SubscribeRelayPayload,
  type SubscribeRelayResponse,
} from "@/endpoints/webhooks";

export function useSubscribeRelay() {
  const queryClient = useQueryClient();
  return useMutation<SubscribeRelayResponse, Error, SubscribeRelayPayload>({
    mutationFn: subscribeRelayApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["relays"] });
    },
  });
}
