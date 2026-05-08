"use client";

import { useMutation } from "@tanstack/react-query";
import { synthesizeVoiceApi } from "@/endpoints/voice";
import type { VoiceSynthRequest } from "@/types/voice";

export function useSynthesizeVoice() {
  return useMutation<{ audioUrl: string }, Error, VoiceSynthRequest>({
    mutationFn: synthesizeVoiceApi,
  });
}
