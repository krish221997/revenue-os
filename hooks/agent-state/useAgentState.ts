"use client";

import { useMemo } from "react";
import type { Mission } from "@/types/missions";
import type { AgentLifecycleState, AgentState } from "@/types/agent-state";
import { humanizeStep } from "@/lib/humanize-step";

interface DerivationInputs {
  missions: Mission[] | undefined;
  recording: boolean;
  speaking: boolean;
}

/**
 * Pure derivation of agent lifecycle state from current dashboard signals.
 * Lives as a hook so we can co-locate the rules (and add memoization)
 * without sprinkling derivation logic across components.
 */
export function useAgentState({
  missions,
  recording,
  speaking,
}: DerivationInputs): AgentState {
  return useMemo<AgentState>(() => {
    if (recording) {
      return { state: "listening", detail: "release ⌥space to send" };
    }
    if (speaking) {
      return { state: "speaking", detail: "playing reply" };
    }

    const inFlight = missions?.find((m) => m.inFlight);
    if (inFlight) {
      const inFlightStep = inFlight.steps.find(
        (s) => s.status === "in_flight",
      );
      const detail = inFlightStep
        ? `thinking · ${humanizeStep({
            tool: inFlightStep.tool,
            label: inFlightStep.label,
          }).toLowerCase()}`
        : "thinking";
      return {
        state: "thinking" as AgentLifecycleState,
        detail,
        activeMissionId: inFlight.id,
      };
    }

    return { state: "idle", detail: "ready · ⌥space to talk" };
  }, [missions, recording, speaking]);
}
