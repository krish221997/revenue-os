"use client";

import { Microphone, Keyboard } from "@phosphor-icons/react/dist/ssr";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { formatRelativeTime, formatUsd } from "@/lib/format";
import type { Mission } from "@/types/missions";
import { MissionStepRow } from "./MissionStepRow";
import { MissionAudioStrip } from "./MissionAudioStrip";

interface MissionCardProps {
  mission: Mission;
  /** True when this specific mission's audio is currently playing. */
  playing?: boolean;
  onPlayAudio?: (audioUrl: string) => void;
  onClick?: (missionId: string) => void;
}

/**
 * Pull the platform slug out of a trigger label like
 * `"stripe · payment_intent.succeeded"`. Returns `null` for non-webhook
 * triggers; callers use the mic/keyboard fallback in that case.
 */
function platformFromTriggerLabel(label: string): string | null {
  const [first] = label.split("·").map((s) => s.trim().toLowerCase());
  if (!first || /you|user/.test(first)) return null;
  return first;
}

/**
 * Mission card — glassy, premium, brand-aware. The platform brand chip
 * on the top-left replaces the generic Lightning icon and immediately
 * tells the operator which integration triggered this mission.
 */
export function MissionCard({
  mission,
  playing = false,
  onPlayAudio,
  onClick,
}: MissionCardProps) {
  const platform = platformFromTriggerLabel(mission.triggerLabel);
  const isUserOriginated =
    mission.trigger === "voice" || mission.trigger === "text";

  return (
    <motion.div
      role="button"
      tabIndex={0}
      onClick={() => onClick?.(mission.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick?.(mission.id);
      }}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2 }}
      className={cn(
        "group relative w-full min-w-0 max-w-full cursor-pointer overflow-hidden rounded-lg p-5 text-left",
        "border border-border bg-card backdrop-blur-glass-strong",
        // Resting elevation — stacked shadows so cards visibly hover above
        // the page in light mode (paper-white needs real lift) and read
        // as glass in dark mode.
        "shadow-[inset_0_1px_0_hsl(var(--highlight-inner)/0.05),0_1px_2px_-1px_hsl(0_0%_0%/0.06),0_8px_32px_-16px_hsl(0_0%_0%/0.18)]",
        "transition-[box-shadow,border-color,background-color] duration-quick ease-smooth",
        "hover:border-brand-yellow/35",
        "hover:shadow-[inset_0_1px_0_hsl(var(--highlight-inner)/0.08),0_0_0_1px_hsl(var(--brand-yellow)/0.28),0_2px_4px_-1px_hsl(0_0%_0%/0.06),0_22px_48px_-20px_hsl(var(--brand-yellow)/0.22),0_18px_44px_-18px_hsl(0_0%_0%/0.22)]",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-focus",
      )}
    >
      {/* HEADER */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TriggerGlyph
            platform={platform}
            isUser={isUserOriginated}
            triggerKind={mission.trigger}
          />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label uppercase tracking-[0.08em] text-text-muted">
              {mission.triggerLabel}
            </span>
            <span className="font-mono text-micro text-text-subtle">
              {formatRelativeTime(mission.createdAt)}
            </span>
          </div>
        </div>

        {mission.amountUsdCents !== undefined && (
          <div className="flex flex-col items-end gap-1">
            <span className="font-mono text-[26px] font-medium leading-[1] tracking-[-0.02em] text-foreground">
              {formatUsd(mission.amountUsdCents / 100)}
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-success">
              received
            </span>
          </div>
        )}
      </div>

      {/* TITLE */}
      {mission.customerName ? (
        <h3 className="mb-4 text-[17px] font-medium tracking-[-0.015em] text-foreground">
          {mission.customerName}
        </h3>
      ) : (
        <p className="mb-4 line-clamp-2 text-body italic text-text-secondary">
          “{mission.title}”
        </p>
      )}

      {/* STEPS */}
      <div className="flex flex-col gap-0">
        {mission.steps.map((step, i) => (
          <MissionStepRow
            key={step.id}
            step={step}
            isLast={i === mission.steps.length - 1}
          />
        ))}
      </div>

      {/* VOICE PLAYBACK STRIP */}
      {mission.audioUrl && (
        <div
          className="mt-4"
          onClick={(e) => {
            e.stopPropagation();
            if (mission.audioUrl) onPlayAudio?.(mission.audioUrl);
          }}
        >
          <MissionAudioStrip playing={playing} />
        </div>
      )}
    </motion.div>
  );
}

/**
 * Renders the brand logo for webhook missions, or a phosphor mic/keyboard
 * for user-originated ones. Always sized to a 36px brand chip with a soft
 * inner border, so platform colors read clearly even on dark glass.
 */
function TriggerGlyph({
  platform,
  isUser,
  triggerKind,
}: {
  platform: string | null;
  isUser: boolean;
  triggerKind: Mission["trigger"];
}) {
  if (isUser) {
    const Icon = triggerKind === "voice" ? Microphone : Keyboard;
    return (
      <div className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full border border-border bg-card-elevated">
        <Icon size={15} weight="duotone" className="text-text-secondary" />
      </div>
    );
  }
  return (
    <div className="grid h-9 w-9 flex-shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://assets.picaos.com/connectors/${platform}.svg`}
        alt={platform ?? ""}
        className="h-full w-full object-cover"
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
