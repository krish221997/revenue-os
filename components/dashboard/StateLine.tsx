"use client";

import type { AgentState } from "@/types/agent-state";

const HEADLINE: Record<AgentState["state"], string> = {
  idle: "awaiting input",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
};

/**
 * Lives directly under the orb. Two stacked rows: large headline (state)
 * and a smaller shimmering subtitle (detail). When detail collapses to
 * the same word as the headline (older state objects sometimes did this)
 * we suppress the second line — duplicate words read as a layout bug.
 */
export function StateLine({ state }: { state: AgentState }) {
  const headline = HEADLINE[state.state];
  const subtitle = state.detail ?? "";
  const showSubtitle =
    subtitle.length > 0 && subtitle.toLowerCase() !== headline.toLowerCase();

  return (
    <div className="mt-9 flex min-h-[46px] flex-col items-center gap-1.5">
      <p className="text-subhead text-text-secondary">{headline}</p>
      {showSubtitle && <p className="text-body text-shimmer">{subtitle}</p>}
    </div>
  );
}
