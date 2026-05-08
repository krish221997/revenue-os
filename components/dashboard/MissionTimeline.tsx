"use client";

import { LayoutGroup, motion } from "motion/react";
import {
  Lightning,
  Microphone,
  ArrowRight,
} from "@phosphor-icons/react/dist/ssr";
import { ScrollArea } from "@/components/ui/ScrollArea";
import { cn } from "@/lib/utils";
import { MissionCard } from "./MissionCard";
import type { Mission } from "@/types/missions";

interface MissionTimelineProps {
  missions: Mission[] | undefined;
  loading: boolean;
  /** Mission whose audio is currently playing (drives card highlight). */
  playingMissionId?: string | null;
  onPlayAudio?: (audioUrl: string, missionId?: string) => void;
  onSelect?: (missionId: string) => void;
  /** Surface the conversation bar / focus the mic. */
  onTryVoice?: () => void;
}

export function MissionTimeline({
  missions,
  loading,
  playingMissionId,
  onPlayAudio,
  onSelect,
  onTryVoice,
}: MissionTimelineProps) {
  return (
    <aside className="flex h-full min-w-0 flex-col gap-4 overflow-hidden px-6 py-8">
      <header className="flex items-baseline justify-between">
        <h2 className="text-label uppercase text-text-muted">
          Today&apos;s Missions
        </h2>
        <span className="font-mono text-label normal-case text-text-muted">
          {missions?.length ?? 0}
        </span>
      </header>

      {/* Persistent fire-buttons strip — visible even after first mission
          so the demo loop (fire → watch → fire) doesn't require leaving
          the empty state. Hidden when there are no missions yet because
          the EmptyState shows richer affordances below. */}

      <ScrollArea className="-mr-4 flex-1 pr-4">
        {loading && <TimelineSkeleton />}
        {!loading && missions && missions.length === 0 && (
          <EmptyState onTryVoice={onTryVoice} />
        )}
        {!loading && missions && missions.length > 0 && (
          <LayoutGroup>
            <div className="flex flex-col gap-3">
              {missions.map((m) => (
                <MissionCard
                  key={m.id}
                  mission={m}
                  playing={playingMissionId === m.id}
                  onPlayAudio={(url) => onPlayAudio?.(url, m.id)}
                  onClick={onSelect}
                />
              ))}
            </div>
          </LayoutGroup>
        )}
      </ScrollArea>
    </aside>
  );
}

function TimelineSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-32 animate-pulse rounded-lg bg-card/60"
        />
      ))}
    </div>
  );
}

/**
 * Empty state for the mission timeline.
 *
 * Three layered surfaces:
 *   1. Hero glyph — pulsing concentric rings around a Lightning bolt.
 *      Reads as "ready, listening" without being noisy.
 *   2. Heading + subhead — what is this column.
 *   3. Two distinct affordances:
 *        a) Fire a mock event (instant feedback)
 *        b) Try a voice query (engages the agent)
 *   4. A small "tip strip" of sample prompts the operator can click.
 */
function EmptyState({ onTryVoice }: { onTryVoice?: () => void }) {
  return (
    <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-6 px-2 text-center">
      <HeroGlyph />

      <div className="flex flex-col gap-1.5">
        <h3 className="text-[15px] font-medium tracking-[-0.01em] text-foreground">
          No missions yet
        </h3>
        <p className="mx-auto max-w-[280px] text-[12.5px] leading-relaxed text-text-muted">
          Missions land here when Stripe events fire or when you talk to
          the agent. Each one shows the live action chain end to end.
        </p>
      </div>

      <div className="flex w-full flex-col gap-2">
        <ActionRow
          icon={<Microphone size={13} weight="fill" className="text-foreground" />}
          label="Ask the agent something"
          hint="hold ⌥Space to talk"
          onClick={onTryVoice}
        />
      </div>

      <div className="flex w-full flex-col gap-1.5 pt-1">
        <p className="text-[10px] uppercase tracking-[0.10em] text-text-subtle">
          Try saying
        </p>
        <div className="flex flex-wrap justify-center gap-1.5">
          <PromptChip text="What's our revenue this week?" onClick={onTryVoice} />
          <PromptChip text="Show me top customers today" onClick={onTryVoice} />
          <PromptChip text="Did Beta Inc churn?" onClick={onTryVoice} />
        </div>
      </div>
    </div>
  );
}

function HeroGlyph() {
  return (
    <div className="relative grid h-20 w-20 place-items-center">
      {/* Outer ring */}
      <motion.span
        aria-hidden
        className="absolute h-20 w-20 rounded-full border border-border-strong/60"
        animate={{ scale: [1, 1.12, 1], opacity: [0.5, 0.2, 0.5] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Middle ring */}
      <motion.span
        aria-hidden
        className="absolute h-14 w-14 rounded-full border border-border-strong"
        animate={{ scale: [1, 1.08, 1], opacity: [0.7, 0.4, 0.7] }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 0.4,
        }}
      />
      {/* Core disc with bolt */}
      <span className="relative grid h-10 w-10 place-items-center rounded-full border border-border bg-card-elevated shadow-[inset_0_1px_0_hsl(var(--highlight-inner)/0.06)]">
        <Lightning size={16} weight="fill" className="text-foreground" />
      </span>
    </div>
  );
}

function ActionRow({
  icon,
  label,
  hint,
  onClick,
  accent = false,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  onClick?: () => void;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "group flex items-center gap-2.5 rounded-lg border p-2.5",
        "text-left transition-colors duration-quick",
        "disabled:cursor-not-allowed disabled:opacity-60",
        accent
          ? "border-brand-yellow/35 bg-brand-yellow/[0.06] hover:border-brand-yellow/60 hover:bg-brand-yellow/[0.12]"
          : "border-border bg-card hover:border-border-strong hover:bg-card-hover",
      )}
    >
      <span
        className={cn(
          "grid h-7 w-7 flex-shrink-0 place-items-center rounded-md border",
          accent
            ? "border-brand-yellow/30 bg-brand-yellow/[0.10]"
            : "border-border bg-background",
        )}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[12.5px] font-medium text-foreground">
          {label}
        </span>
        <span className="truncate font-mono text-[10px] text-text-muted">
          {hint}
        </span>
      </div>
      <ArrowRight
        size={12}
        weight="bold"
        className="flex-shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
      />
    </button>
  );
}

function PromptChip({
  text,
  onClick,
}: {
  text: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "rounded-full border border-border bg-card-subtle px-2.5 py-1",
        "text-[10.5px] text-text-secondary",
        "transition-all duration-quick",
        "hover:-translate-y-0.5 hover:border-brand-yellow/45 hover:bg-brand-yellow/[0.06] hover:text-brand-yellow",
        "hover:shadow-[0_4px_16px_-6px_hsl(var(--brand-yellow)/0.35)]",
        "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:border-border disabled:hover:bg-card-subtle disabled:hover:text-text-secondary disabled:hover:shadow-none",
      )}
    >
      &ldquo;{text}&rdquo;
    </button>
  );
}
