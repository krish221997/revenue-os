"use client";

import { useMutation } from "@tanstack/react-query";
import { transcribeAudioApi } from "@/endpoints/voice";
import type { TranscribeResult } from "@/types/voice";

/**
 * Mutation wrapper around the transcribe endpoint. Lives in the read/write
 * hook tier per CLAUDE.md — UX wrappers (toast/tracking) sit above this.
 */
export function useTranscribe() {
  return useMutation<TranscribeResult, Error, Blob>({
    mutationFn: transcribeAudioApi,
  });
}
