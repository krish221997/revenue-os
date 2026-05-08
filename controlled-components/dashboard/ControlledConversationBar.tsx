"use client";

import { useEffect } from "react";
import { ConversationBar } from "@/components/dashboard/ConversationBar";
import { useVoiceRecorder } from "@/hooks/voice/useVoiceRecorder";
import { useVoiceQueryUx } from "@/hooks/ux/voice/useVoiceQueryUx";

interface ControlledConversationBarProps {
  /** Notify parent when recording state flips (drives orb state). */
  onRecordingChange?: (recording: boolean) => void;
  /** Expose the analyser ref upward so the orb can read amplitude. */
  onAnalyserChange?: (analyser: AnalyserNode | null) => void;
}

/**
 * Wires the voice recorder + voice-query UX hook into the headless
 * ConversationBar. Owns all of the press-and-hold behaviour, hotkey
 * binding, and the transcribe-then-submit choreography.
 */
export function ControlledConversationBar({
  onRecordingChange,
  onAnalyserChange,
}: ControlledConversationBarProps) {
  const recorder = useVoiceRecorder();
  const { sendVoice, sendText, isPending } = useVoiceQueryUx();

  // Surface recording flips upward
  useEffect(() => {
    onRecordingChange?.(recorder.recording);
  }, [recorder.recording, onRecordingChange]);

  // Surface analyser ref every render so the parent can poll it
  useEffect(() => {
    onAnalyserChange?.(recorder.analyser.current);
  });

  const start = async () => {
    await recorder.start();
  };

  const stop = async () => {
    const blob = await recorder.stop();
    if (blob) await sendVoice(blob);
  };

  // Global push-to-talk: ⌥Space
  useEffect(() => {
    let active = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !e.altKey) return;
      e.preventDefault();
      if (e.type === "keydown" && !active) {
        active = true;
        void start();
      } else if (e.type === "keyup" && active) {
        active = false;
        void stop();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ConversationBar
      recording={recorder.recording}
      pending={isPending}
      mediaStream={recorder.mediaStream}
      onPressStart={start}
      onPressEnd={stop}
      onSubmitText={(t) => void sendText(t)}
    />
  );
}
