"use client";

import { toast } from "sonner";
import { useTranscribe } from "@/hooks/voice/useTranscribe";
import { useSubmitQuery } from "@/hooks/voice/useSubmitQuery";

/**
 * UX hook — sits between controlled components and the underlying read/write
 * hooks. Adds toast feedback + composes the two-step "transcribe then submit"
 * flow into a single call site. Mirrors core-ui's `hooks/ux/<feature>/...`
 * pattern.
 */
export function useVoiceQueryUx() {
  const transcribe = useTranscribe();
  const submit = useSubmitQuery();

  return {
    sendVoice: async (audio: Blob) => {
      try {
        const { text } = await transcribe.mutateAsync(audio);
        if (!text.trim()) {
          toast("I didn't catch that — try again?");
          return null;
        }
        const { missionId } = await submit.mutateAsync({ text });
        return { text, missionId };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Voice failed";
        toast.error(message);
        return null;
      }
    },
    sendText: async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return null;
      try {
        const { missionId } = await submit.mutateAsync({ text: trimmed });
        return { text: trimmed, missionId };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Query failed";
        toast.error(message);
        return null;
      }
    },
    isPending: transcribe.isPending || submit.isPending,
  };
}
