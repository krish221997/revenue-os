"use client";

import { Trash } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import {
  INTEGRATION_CATALOG,
  type Connection,
  type IntegrationDotState,
} from "@/types/connections";

interface IntegrationsHeatProps {
  connections: Connection[] | undefined;
  states: Record<string, IntegrationDotState>;
  /** Open the auth widget pre-selected for the given display name. */
  onConnect: (displayName: string) => void;
  /** Open the subscribe-events modal for the given platform. */
  onSubscribe: (platform: string) => void;
  /** Open the disconnect-confirmation modal for the given platform. */
  onDisconnect: (platform: string, displayName: string) => void;
  /** Set of platforms that already have an active webhook subscription. */
  subscribedPlatforms: Set<string>;
  /** Set of platforms that support webhook subscription via the relay. */
  subscribablePlatforms: Set<string>;
  /** True while any persist mutation is in flight (disable buttons). */
  pending?: boolean;
}

/**
 * Left-rail integrations row. Each row always has a status affordance
 * on the right so the column reads as a coherent table — never an
 * empty cell. Three terminal states per platform:
 *
 *   • Not connected            → [Connect] button (neutral chip)
 *   • Connected, can subscribe → [Subscribe] button (yellow chip)
 *   • Connected, no subscribe  → [✓ Active] pill (mint chip)
 *
 * Live mission activity overrides the rightmost slot with a brighter
 * pulsing dot — but the row never renders an empty area on the right.
 */
export function IntegrationsHeat({
  connections,
  states,
  onConnect,
  onSubscribe,
  onDisconnect,
  subscribedPlatforms,
  subscribablePlatforms,
  pending = false,
}: IntegrationsHeatProps) {
  const connectedByPlatform = new Map(
    (connections ?? []).map((c) => [c.platform, c]),
  );

  return (
    <section className="flex flex-col">
      <p className="mb-2.5 text-label uppercase text-text-muted">
        Integrations
      </p>
      <div className="flex flex-col gap-0.5">
        {INTEGRATION_CATALOG.map((entry) => {
          const conn = connectedByPlatform.get(entry.platform);
          const state = states[entry.platform] ?? "idle";
          const subscribed = subscribedPlatforms.has(entry.platform);
          const subscribable = subscribablePlatforms.has(entry.platform);
          // Per design: only two terminal states — Connect (no row) or
          // Live (connected). Mid-flight pulse / error red-dot were noisy
          // and got stuck on stale state. Removed.

          return (
            <div
              key={entry.platform}
              data-state={state}
              className="group relative flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-card-hover/30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://assets.picaos.com/connectors/${entry.platform}.svg`}
                alt=""
                className="h-[22px] w-[22px] flex-shrink-0 rounded-full object-cover"
                loading="lazy"
                decoding="async"
              />

              <div className="flex min-w-0 flex-1 flex-col">
                <span
                  className={cn(
                    "truncate text-body transition-colors",
                    conn ? "text-foreground" : "text-text-secondary",
                  )}
                >
                  {entry.displayName}
                </span>
                {!conn && (
                  <span className="truncate text-micro text-text-muted">
                    {entry.blurb}
                  </span>
                )}
              </div>

              {/* Right-edge affordance — always something. When the
                  platform is connected, the disconnect trash sits next to
                  whichever action chip is showing (Subscribe pill OR
                  LIVE pill) so revoking is reachable in every state. */}
              {!conn ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => onConnect(entry.displayName)}
                  className={cn(
                    "h-7 rounded-full px-3.5",
                    "border-border bg-card-elevated text-foreground",
                    "shadow-[inset_0_1px_0_hsl(var(--highlight-inner)/0.04)]",
                    "text-[11px] font-medium tracking-tight",
                    "transition-all duration-quick",
                    "hover:border-brand-yellow/50 hover:bg-brand-yellow/[0.08] hover:text-brand-yellow",
                    "[&_svg]:hidden",
                  )}
                >
                  Connect
                </Button>
              ) : (
                <div className="inline-flex items-center gap-1.5">
                  {subscribable && !subscribed ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onSubscribe(entry.platform)}
                      className={cn(
                        "h-7 rounded-full px-3.5",
                        "border-brand-yellow/40 bg-brand-yellow/[0.10] text-brand-yellow",
                        "text-[11px] font-medium tracking-tight",
                        "transition-all duration-quick",
                        "hover:border-brand-yellow/70 hover:bg-brand-yellow/[0.16]",
                        "[&_svg]:hidden",
                      )}
                    >
                      Subscribe
                    </Button>
                  ) : (
                    <ActivePill subscribed={subscribed} />
                  )}
                  <DisconnectTrash
                    onClick={() =>
                      onDisconnect(entry.platform, entry.displayName)
                    }
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Tiny ghost trash button rendered next to whichever connection-state
 * affordance is showing (Subscribe pill OR LIVE pill). Click opens
 * the destructive confirmation modal. Always visible whenever a
 * platform is connected, so disconnect is reachable in every state.
 */
function DisconnectTrash({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label="Disconnect"
      className={cn(
        "grid h-5 w-5 place-items-center rounded-full",
        "text-text-muted transition-colors duration-quick",
        "hover:bg-destructive/[0.10] hover:text-destructive",
        "focus-visible:outline-none focus-visible:bg-destructive/[0.10] focus-visible:text-destructive",
      )}
    >
      <Trash size={12} weight="regular" />
    </button>
  );
}

/**
 * Status pill for connected integrations — always reads as **LIVE**.
 *
 * For subscribable platforms (Stripe), "live" means the relay is firing.
 * For outbound integrations (HubSpot / Gmail / Slack / ElevenLabs),
 * "live" means the connection is valid and the agent can invoke any
 * action on it at any moment. Both states are equally "ready" from
 * the operator's perspective, so we collapse them into one pulsing
 * pill.
 */
function ActivePill({ subscribed }: { subscribed: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5",
        "border border-success/30 bg-success/[0.10] text-success",
      )}
      data-subscribed={subscribed ? "true" : "false"}
    >
      <span className="relative grid h-2 w-2 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-success/40" />
        <span className="absolute inset-0 rounded-full bg-success shadow-[0_0_8px_hsl(var(--success)/0.7)]" />
      </span>
      <span className="text-[10px] font-medium uppercase tracking-[0.10em]">
        Live
      </span>
    </span>
  );
}

