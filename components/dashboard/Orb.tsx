"use client";

import { useEffect, useRef } from "react";
import { Orb as ElevenLabsOrb } from "@/components/ui/orb";
import type { AgentLifecycleState } from "@/types/agent-state";
import { cn } from "@/lib/utils";

interface OrbProps {
  state: AgentLifecycleState;
  /** Optional 0-1 amplitude — drives the orb's volume reactivity in
   *  `manual` mode. Listening reads from a mic analyser, speaking from
   *  the playback analyser. */
  amplitude?: number;
}

/**
 * Hero orb wrapper. Translates our agent lifecycle state to the
 * ElevenLabs Orb's prop surface and supplies a state-driven palette.
 */
export function Orb({ state, amplitude = 0 }: OrbProps) {
  const inputVolumeRef = useRef(0);
  const outputVolumeRef = useRef(0);

  useEffect(() => {
    if (state === "listening") {
      inputVolumeRef.current = amplitude;
      outputVolumeRef.current = 0;
    } else if (state === "speaking") {
      inputVolumeRef.current = 0;
      outputVolumeRef.current = amplitude;
    } else {
      inputVolumeRef.current = 0;
      outputVolumeRef.current = 0;
    }
  }, [state, amplitude]);

  // Map our lifecycle to the ElevenLabs Orb's narrower API
  const elAgentState: "thinking" | "listening" | "talking" | null =
    state === "thinking"
      ? "thinking"
      : state === "listening"
        ? "listening"
        : state === "speaking"
          ? "talking"
          : null;

  // Two-tone palette per state — drawn from the One brand colors
  // (brand-yellow #F3C747, focus-blue #62A9F1) plus the semantic
  // success/warning hues. Keeps the orb visually anchored to the rest
  // of the design system.
  const palette: [string, string] =
    state === "listening"
      ? ["#62A9F1", "#F3C747"]   // focus + yellow
      : state === "thinking"
        ? ["#F3C747", "#62A9F1"] // yellow forward, focus back
        : state === "speaking"
          ? ["#22C55E", "#62A9F1"] // success forward
          : ["#F3C747", "#62A9F1"]; // idle — warm brand mix

  return (
    <div
      data-state={state}
      className="relative grid h-[560px] w-[560px] place-items-center"
    >
      {/* Hero backdrop glow — color shifts with state */}
      <div
        className={cn(
          "pointer-events-none absolute h-[680px] w-[680px] rounded-full",
          "blur-[60px] transition-all duration-smooth",
          // idle — soft brand-yellow + focus-blue mix
          "bg-[radial-gradient(circle_at_center,hsl(var(--brand-yellow)/0.10),hsl(var(--brand-focus)/0.10),transparent_60%)]",
          state === "thinking" &&
            "bg-[radial-gradient(circle_at_center,hsl(var(--warning)/0.20),transparent_55%)]",
          state === "speaking" &&
            "bg-[radial-gradient(circle_at_center,hsl(var(--success)/0.22),transparent_55%)]",
          state === "listening" &&
            "bg-[radial-gradient(circle_at_center,hsl(var(--brand-focus)/0.28),transparent_55%)]",
        )}
        aria-hidden
      />

      <div className="relative aspect-square w-full max-w-[440px]">
        <ElevenLabsOrb
          colors={palette}
          agentState={elAgentState}
          /* `auto` lets the orb self-animate when idle so it never feels
             frozen. Listening + speaking states still drive amplitude
             from the analyser refs via the agentState transitions. */
          volumeMode="auto"
          inputVolumeRef={inputVolumeRef}
          outputVolumeRef={outputVolumeRef}
          className="h-full w-full"
        />
      </div>
    </div>
  );
}
