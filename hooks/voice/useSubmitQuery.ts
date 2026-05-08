"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import { submitQueryApi } from "@/endpoints/voice";
import type { VoiceQueryRequest, VoiceQueryResponse } from "@/types/voice";

/**
 * Submits a voice query — the backend creates a mission and starts working
 * on it. After acknowledgement we invalidate the missions list so the UI
 * picks up the new in-flight card on the next poll.
 */
export function useSubmitQuery() {
  const queryClient = useQueryClient();
  return useMutation<VoiceQueryResponse, Error, VoiceQueryRequest>({
    mutationFn: submitQueryApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [keys["list.missions"]] });
    },
  });
}
