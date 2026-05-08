"use client";

import { Pause, Play } from "@phosphor-icons/react/dist/ssr";
import { BarVisualizer } from "@/components/ui/bar-visualizer";
import { cn } from "@/lib/utils";

interface MissionAudioStripProps {
  /** True when *this* mission's audio is currently playing on the
   *  shared <audio> element. Drives bar animation + play/pause icon. */
  playing?: boolean;
}

/**
 * Compact audio playback affordance attached to the bottom of each
 * mission card.
 *
 *   • Idle  → static SVG waveform (looks like a recorded audio file's
 *             silhouette — varied bar heights, no animation)
 *   • Playing → ElevenLabs <BarVisualizer> in demo mode, brand-yellow
 *
 * Why two modes: at idle, BarVisualizer's demo state renders flat
 * 20%-height bars. With our narrow widths that degenerates into a row
 * of vertical dashes — looks broken. The static waveform fixes the
 * idle look while keeping the energetic feel during playback.
 */
export function MissionAudioStrip({ playing = false }: MissionAudioStripProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-full border px-3 py-2",
        "transition-colors duration-quick",
        playing
          ? "border-brand-yellow/40 bg-brand-yellow/[0.06]"
          : "border-border bg-card-elevated/50 hover:border-border-active/40 hover:bg-card-elevated/70",
      )}
    >
      <span
        aria-label={playing ? "Pause voice reply" : "Play voice reply"}
        role="img"
        className={cn(
          "grid h-7 w-7 flex-shrink-0 place-items-center rounded-full transition-colors",
          playing
            ? "bg-brand-yellow text-background shadow-[0_0_14px_hsl(var(--brand-yellow)/0.5)]"
            : "bg-foreground text-background shadow-[0_0_12px_hsl(var(--foreground)/0.3)]",
        )}
      >
        {playing ? (
          <Pause size={11} weight="fill" />
        ) : (
          <Play size={11} weight="fill" className="translate-x-[1px]" />
        )}
      </span>

      <div className="relative flex h-7 flex-1 items-center justify-center">
        {playing ? (
          <BarVisualizer
            state="speaking"
            barCount={32}
            demo
            centerAlign
            minHeight={20}
            maxHeight={92}
            className={cn(
              "h-7 w-full bg-transparent p-0 gap-[2px]",
              "[&>div]:!min-w-[2px] [&>div]:!max-w-[2.5px]",
              // Light mode tones the yellow down — solid full-saturation
              // yellow on white reads aggressive. Dark mode keeps full
              // intensity so the bars glow against charcoal.
              "[&>div]:!bg-brand-yellow/70 dark:[&>div]:!bg-brand-yellow",
              "[&>div[data-highlighted='true']]:!bg-brand-yellow",
            )}
          />
        ) : (
          <StaticWaveform />
        )}
      </div>

      <span
        className={cn(
          "font-mono text-micro uppercase tracking-[0.12em] transition-colors",
          playing ? "text-brand-yellow" : "text-text-muted",
        )}
      >
        {playing ? "playing" : "replay"}
      </span>
    </div>
  );
}

/**
 * Pseudo-random but deterministic bar heights that look like a real
 * recorded audio file's preview — varied amplitudes, smooth envelope,
 * with some local clusters of louder/softer regions. Same on every
 * render so the strip doesn't twitch.
 */
const STATIC_HEIGHTS = (() => {
  const N = 38;
  const heights: number[] = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    // global envelope: rises in the middle, tapers at edges
    const env = Math.sin(t * Math.PI) * 0.55 + 0.25;
    // local detail: faster oscillations to break the smoothness
    const detail =
      Math.sin(i * 1.7) * 0.18 + Math.sin(i * 0.43) * 0.12 + Math.sin(i * 3.1) * 0.06;
    heights.push(Math.max(0.12, Math.min(1, env + detail)));
  }
  return heights;
})();

function StaticWaveform() {
  return (
    <div
      className="flex h-full w-full items-center justify-between gap-[2px]"
      aria-hidden
    >
      {STATIC_HEIGHTS.map((h, i) => (
        <div
          key={i}
          className="w-[2px] flex-shrink-0 rounded-full bg-text-secondary/40 transition-[background-color] duration-quick group-hover:bg-text-secondary/60"
          style={{ height: `${Math.max(12, h * 100)}%` }}
        />
      ))}
    </div>
  );
}
