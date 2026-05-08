"use client";

import { useEffect, useState, type RefObject } from "react";
import { Orb } from "@/components/dashboard/Orb";
import type { AgentState } from "@/types/agent-state";

interface ControlledOrbProps {
  state: AgentState;
  /** Active mic analyser (null when not recording). Drives "listening" amp. */
  micAnalyserRef: RefObject<AnalyserNode | null>;
  /** Active playback analyser (null when not speaking). Drives "speaking" amp. */
  playbackAnalyserRef: RefObject<AnalyserNode | null>;
}

/**
 * Translates analyser data into a 0–1 amplitude that feeds the Orb's core
 * pulse. Listening reads from the mic analyser; speaking from the playback
 * analyser; idle/thinking get a synthetic gentle drift.
 */
export function ControlledOrb({
  state,
  micAnalyserRef,
  playbackAnalyserRef,
}: ControlledOrbProps) {
  const [amp, setAmp] = useState(0);

  useEffect(() => {
    const buf = new Uint8Array(64);
    let rafId: number | null = null;

    const tick = () => {
      const analyser =
        state.state === "listening"
          ? micAnalyserRef.current
          : state.state === "speaking"
            ? playbackAnalyserRef.current
            : null;

      if (analyser) {
        analyser.getByteFrequencyData(buf);
        // mean energy in low-mid frequencies → 0..1 amplitude
        let sum = 0;
        for (let i = 0; i < 32; i++) sum += buf[i];
        setAmp(Math.min(1, sum / (32 * 200)));
      } else if (state.state === "thinking") {
        // gentle synthetic pulse so the orb feels alive while reasoning
        const t = performance.now() / 800;
        setAmp(0.2 + Math.sin(t) * 0.1);
      } else {
        setAmp((a) => a * 0.9);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [state.state, micAnalyserRef, playbackAnalyserRef]);

  return <Orb state={state.state} amplitude={amp} />;
}
