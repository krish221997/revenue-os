"use client";

import { useRef, useState } from "react";
import { Atmosphere } from "@/components/dashboard/Atmosphere";
import { TopBar } from "@/components/dashboard/TopBar";
import { StateLine } from "@/components/dashboard/StateLine";
import { useMissions } from "@/hooks/missions/useMissions";
import { useAgentState } from "@/hooks/agent-state/useAgentState";
import { ControlledVitalSigns } from "./ControlledVitalSigns";
import { ControlledIntegrationsHeat } from "./ControlledIntegrationsHeat";
import { ControlledOrb } from "./ControlledOrb";
import { ControlledConversationBar } from "./ControlledConversationBar";
import { ControlledMissionTimeline } from "./ControlledMissionTimeline";

/**
 * Top-level controlled component for the Revenue OS dashboard. Composes the
 * three columns + atmosphere + top bar, and orchestrates the orb state from
 * recording / speaking / mission-stream signals.
 *
 * No business logic happens deeper than this — every child receives data
 * and callbacks and renders.
 */
export function ControlledRevenueDashboard() {
  const { data: missions, isLoading: missionsLoading } = useMissions();
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Refs to analyser nodes — passed down to orb so it can read live amplitude
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const playbackAnalyserRef = useRef<AnalyserNode | null>(null);

  const agentState = useAgentState({
    missions,
    recording,
    speaking,
  });

  const working =
    agentState.state === "thinking" || agentState.state === "speaking";

  /**
   * Same-tab redirect to Stripe Checkout. Backend picks a HubSpot
   * lead/opportunity contact via passthrough so each click cycles a
   * different customer through the demo loop.
   */
  const openCheckout = async () => {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: "pro" }),
    });
    const json = (await res.json()) as { url?: string };
    if (json.url) window.location.href = json.url;
  };

  return (
    <>
      {/* Atmosphere is `position: fixed` — keep it OUT of the grid so it
          doesn't claim a row track and push everything else down. */}
      <Atmosphere scanning={agentState.state === "listening"} />

      <div className="grid h-screen grid-rows-[56px_1fr] overflow-x-hidden">
      <TopBar working={working} onSubscribe={openCheckout} />

      <div className="grid grid-cols-[320px_1fr_480px] overflow-hidden">
        {/* LEFT — vitals + integrations
            One source of truth for the column divider — neither child
            renders its own border. */}
        <div className="flex flex-col overflow-hidden border-r border-border">
          <ControlledVitalSigns />
          <div className="px-6 pb-8">
            <div className="my-4 h-px bg-border" aria-hidden />
            <ControlledIntegrationsHeat missions={missions} />
          </div>
        </div>

        {/* CENTER — orb + state + conversation bar */}
        <main className="relative flex flex-col items-center justify-center overflow-hidden px-8 py-6">
          <ControlledOrb
            state={agentState}
            micAnalyserRef={micAnalyserRef}
            playbackAnalyserRef={playbackAnalyserRef}
          />
          <StateLine state={agentState} />
          <ControlledConversationBar
            onRecordingChange={setRecording}
            onAnalyserChange={(a) => {
              micAnalyserRef.current = a;
            }}
          />
        </main>

        {/* RIGHT — mission timeline (single border-l, no nested column dividers) */}
        <div className="overflow-hidden border-l border-border">
          <ControlledMissionTimeline
            missions={missions}
            loading={missionsLoading}
            onSpeakingChange={setSpeaking}
            onPlaybackAnalyserChange={(a) => {
              playbackAnalyserRef.current = a;
            }}
            onTryVoice={() => {
              const input = document.querySelector<HTMLInputElement>(
                'input[placeholder*="ask the agent"]',
              );
              input?.focus();
            }}
          />
        </div>
      </div>
      </div>
    </>
  );
}

