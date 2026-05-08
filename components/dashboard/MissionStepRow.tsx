"use client";

import { Check, X } from "@phosphor-icons/react/dist/ssr";
import { ShimmeringText } from "@/components/ui/shimmering-text";
import { cn } from "@/lib/utils";
import type { MissionStep } from "@/types/missions";

interface MissionStepRowProps {
  step: MissionStep;
  /** True when this row is the last one — hides the connecting guide after it. */
  isLast?: boolean;
}

/**
 * One row inside a mission card's body. Three indicator modes:
 *
 *   • Generic step (no integrationId)         → dot + status icon
 *   • Platform step (stripe/hubspot/gmail/...)→ platform logo + status badge
 *
 * Platform logos come from One's CDN — the same assets the integrations
 * tile on the left rail uses, so the dashboard reads as one visual system.
 * The status badge sits bottom-right on the logo: mint check on success,
 * rose × on error, amber pulse on in-flight.
 */
export function MissionStepRow({ step, isLast = false }: MissionStepRowProps) {
  const hasPlatform = !!step.integrationId && KNOWN_PLATFORMS.has(step.integrationId);

  return (
    <div className="relative flex gap-3 pb-3 last:pb-0">
      {!isLast && (
        <div
          className="absolute left-[10px] top-[24px] h-full w-px bg-border"
          aria-hidden
        />
      )}
      {hasPlatform ? (
        <PlatformIndicator
          platform={step.integrationId!}
          status={step.status}
        />
      ) : (
        <StatusDot status={step.status} />
      )}
      <div className="min-w-0 flex-1 pb-0.5 pt-[1px]">
        {step.status === "in_flight" ? (
          <ShimmeringText
            text={step.label}
            className="text-body"
            duration={2.4}
          />
        ) : (
          <p className="text-body text-foreground">{step.label}</p>
        )}
        {step.result && (
          <p className="mt-1 truncate font-mono text-micro text-text-muted">
            {step.result}
          </p>
        )}
        {step.error && (
          <p className="mt-1 line-clamp-2 [overflow-wrap:anywhere] text-label normal-case text-destructive">
            {step.error}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Platforms we have first-class CDN logos for via `assets.picaos.com`.
 * Anything outside this set falls back to the generic dot indicator.
 */
const KNOWN_PLATFORMS = new Set([
  "stripe",
  "hubspot",
  "gmail",
  "slack",
  "elevenlabs",
  "notion",
  "github",
  "linear",
  "google-calendar",
]);

function PlatformIndicator({
  platform,
  status,
}: {
  platform: string;
  status: MissionStep["status"];
}) {
  return (
    <span
      className="relative grid h-[22px] w-[22px] flex-shrink-0 place-items-center"
      aria-label={`${platform} ${status}`}
    >
      {/* Resting / pulsing ring while in flight */}
      {status === "in_flight" && (
        <span className="absolute inset-0 animate-ping rounded-full bg-warning/30" />
      )}
      {/* Platform avatar */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://assets.picaos.com/connectors/${platform}.svg`}
        alt=""
        className={cn(
          "h-[22px] w-[22px] flex-shrink-0 rounded-full object-cover ring-1 ring-border",
          status === "in_flight" && "animate-pulse",
          status === "error" && "opacity-60",
        )}
        loading="lazy"
        decoding="async"
      />
      {/* Tiny status badge bottom-right */}
      <span
        className={cn(
          "absolute -bottom-0.5 -right-0.5 grid h-3 w-3 place-items-center rounded-full ring-2 ring-card",
          status === "success" && "bg-success",
          status === "error" && "bg-destructive",
          status === "in_flight" && "bg-warning",
        )}
        aria-hidden
      >
        {status === "success" && (
          <Check size={7} weight="bold" className="text-background" />
        )}
        {status === "error" && (
          <X size={7} weight="bold" className="text-background" />
        )}
      </span>
    </span>
  );
}

function StatusDot({ status }: { status: MissionStep["status"] }) {
  const base =
    "relative mt-[3px] grid h-[14px] w-[14px] flex-shrink-0 place-items-center rounded-full";

  if (status === "in_flight") {
    return (
      <span
        className={cn(base, "bg-warning-muted")}
        aria-label="in flight"
      >
        <span className="h-[6px] w-[6px] rounded-full bg-warning shadow-[0_0_8px_hsl(var(--warning)/0.7)]" />
        <span className="absolute inset-0 animate-ping rounded-full bg-warning/30" />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span
        className={cn(
          base,
          "bg-destructive shadow-[0_0_8px_hsl(var(--destructive)/0.5)]",
        )}
        aria-label="error"
      >
        <X size={9} weight="bold" className="text-background" />
      </span>
    );
  }
  return (
    <span className={cn(base, "bg-success-muted")} aria-label="success">
      <Check size={9} weight="bold" className="text-success" />
    </span>
  );
}
