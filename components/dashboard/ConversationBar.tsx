"use client";

import { Microphone } from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { BarVisualizer } from "@/components/ui/bar-visualizer";

interface ConversationBarProps {
  recording: boolean;
  pending: boolean;
  /** Live mic stream — fed into ElevenLabs <BarVisualizer> while recording. */
  mediaStream: MediaStream | null;
  onPressStart: () => void;
  onPressEnd: () => void;
  onSubmitText: (text: string) => void;
}

/**
 * Voice + text conversation bar. Hold the mic button (or ⌥Space, wired by
 * the controlled component) to speak; type and Enter to send text.
 *
 * Recording state replaces the input with an ElevenLabs BarVisualizer
 * driven by the real mic stream — same waveform aesthetic as mission
 * audio playback. One waveform system across the whole dashboard.
 */
export function ConversationBar({
  recording,
  pending,
  mediaStream,
  onPressStart,
  onPressEnd,
  onSubmitText,
}: ConversationBarProps) {
  const [text, setText] = useState("");

  return (
    <div
      className={cn(
        "mt-6 flex w-[520px] items-center gap-3 px-4 py-2.5",
        "overflow-hidden rounded-full border",
        "backdrop-blur-glass",
        "shadow-[inset_0_1px_0_hsl(var(--highlight-inner)/0.05)]",
        "transition-colors duration-quick",
        recording
          ? "border-info/50 bg-info/[0.04]"
          : "border-border bg-card/70 focus-within:border-border-active",
      )}
    >
      <button
        type="button"
        aria-label={recording ? "Release to send" : "Hold to speak"}
        onMouseDown={onPressStart}
        onMouseUp={onPressEnd}
        onMouseLeave={recording ? onPressEnd : undefined}
        onTouchStart={(e) => {
          e.preventDefault();
          onPressStart();
        }}
        onTouchEnd={(e) => {
          e.preventDefault();
          onPressEnd();
        }}
        className={cn(
          "relative grid h-8 w-8 flex-shrink-0 place-items-center rounded-full",
          "border bg-background/60 text-text-secondary",
          "transition-colors duration-quick",
          "hover:text-foreground hover:border-border-active",
          recording
            ? "border-info bg-info/15 text-info shadow-[0_0_14px_hsl(var(--info)/0.55)]"
            : "border-border",
        )}
      >
        {/* Pulse halo while held */}
        {recording && (
          <span
            aria-hidden
            className="absolute inset-0 -z-0 animate-ping rounded-full bg-info/30"
          />
        )}
        <Microphone size={14} weight="fill" className="relative" />
      </button>

      {recording ? (
        <div className="h-8 flex-1 overflow-hidden">
          <BarVisualizer
            state="listening"
            mediaStream={mediaStream}
            barCount={32}
            centerAlign
            minHeight={18}
            maxHeight={92}
            className={cn(
              "h-8 w-full bg-transparent p-0 gap-[3px]",
              "[&>div]:!min-w-[2px] [&>div]:!max-w-[3px]",
              "[&>div]:!bg-info/35",
              "[&>div[data-highlighted='true']]:!bg-info",
            )}
          />
        </div>
      ) : (
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !pending && text.trim()) {
              onSubmitText(text);
              setText("");
            }
          }}
          placeholder="ask the agent — or hold ⌥Space to talk"
          disabled={pending}
          className={cn(
            "flex-1 bg-transparent text-body text-foreground outline-none",
            "placeholder:text-text-muted disabled:opacity-50",
          )}
        />
      )}

      <kbd
        className={cn(
          "rounded-md border bg-background/60",
          "px-1.5 py-0.5 font-mono text-micro transition-colors duration-quick",
          recording
            ? "border-info/40 text-info"
            : "border-border text-text-muted",
        )}
      >
        ⌥ Space
      </kbd>
    </div>
  );
}
