/**
 * UI-only types layered on top of the backend mission shape. Live in a
 * separate file so backend-shaped types stay free of presentation concerns
 * (mirrors core-ui's `types/<feature>.ts` ↔ `types/<feature>-ui.ts` split).
 */

import type { Mission, MissionStep } from "./missions";

/** Trigger icon for the mission card header. */
export type MissionTriggerGlyph = "bolt" | "mic" | "keyboard";

export interface MissionCardModel {
  mission: Mission;
  glyph: MissionTriggerGlyph;
  /** "iris" | "mint" | "cyan" — which accent stripe to render. */
  accent: "iris" | "mint" | "cyan";
}

export interface MissionStepRowModel {
  step: MissionStep;
  /** Whether to emphasize this row (e.g. user just clicked it). */
  highlighted?: boolean;
}
