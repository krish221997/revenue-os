"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { IntegrationsHeat } from "@/components/dashboard/IntegrationsHeat";
import { useConnections } from "@/hooks/connections/useConnections";
import { useOpenAuthWidget } from "@/hooks/connections/useOpenAuthWidget";
import { useRelays } from "@/hooks/webhooks/useRelays";
import { SubscribeStripeEventsModal } from "@/controlled-modals/SubscribeStripeEventsModal";
import { DisconnectConfirmModal } from "@/controlled-modals/DisconnectConfirmModal";
import type { IntegrationDotState } from "@/types/connections";
import type { Mission } from "@/types/missions";

interface ControlledIntegrationsHeatProps {
  missions: Mission[] | undefined;
}

/**
 * Platforms Revenue OS wants to CONSUME webhook events FROM. One's relay
 * supports many more (every entry in `/v1/webhooks/relay/platforms`),
 * but for this dashboard we only react to revenue-shaped events:
 *
 *   • stripe — payments, invoices, subscription lifecycle
 *
 * Outbound integrations we only CALL (HubSpot writes, Gmail drafts,
 * Slack posts, ElevenLabs TTS/STT) do NOT belong here even though some
 * of them technically expose webhooks. Subscribing to them would create
 * relays that never feed the Revenue OS narrative.
 */
const SUBSCRIBABLE_PLATFORMS = new Set(["stripe"]);

export function ControlledIntegrationsHeat({
  missions,
}: ControlledIntegrationsHeatProps) {
  const { data: connections } = useConnections();
  const { data: relays } = useRelays();
  const { openFor, isPersisting } = useOpenAuthWidget();

  const [states, setStates] = useState<Record<string, IntegrationDotState>>({});
  const successTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const [subscribePlatform, setSubscribePlatform] = useState<string | null>(
    null,
  );
  const [disconnectTarget, setDisconnectTarget] = useState<{
    platform: string;
    displayName: string;
  } | null>(null);

  // Derive dot liveness from the mission stream
  const liveness = useMemo<Record<string, IntegrationDotState>>(() => {
    const next: Record<string, IntegrationDotState> = {};
    if (!missions) return next;
    for (const m of missions) {
      for (const step of m.steps) {
        if (!step.integrationId) continue;
        if (step.status === "in_flight") {
          next[step.integrationId] = "active";
        } else if (step.status === "error") {
          if (next[step.integrationId] !== "active") {
            next[step.integrationId] = "error";
          }
        } else if (step.status === "success") {
          if (!next[step.integrationId]) {
            next[step.integrationId] = "success";
          }
        }
      }
    }
    return next;
  }, [missions]);

  useEffect(() => {
    setStates((prev) => {
      const merged = { ...prev };
      for (const [k, v] of Object.entries(liveness)) {
        merged[k] = v;
        if (v === "success") {
          const existing = successTimers.current.get(k);
          if (existing) clearTimeout(existing);
          successTimers.current.set(
            k,
            setTimeout(() => {
              setStates((s) => ({ ...s, [k]: "idle" }));
            }, 1_500),
          );
        }
      }
      return merged;
    });
  }, [liveness]);

  const subscribedPlatforms = useMemo(
    () =>
      new Set(
        (relays ?? []).filter((r) => r.active).map((r) => r.platform),
      ),
    [relays],
  );

  const subscribePlatformConnectionKey = useMemo(() => {
    if (!subscribePlatform) return null;
    return (
      connections?.find((c) => c.platform === subscribePlatform)?.key ?? null
    );
  }, [connections, subscribePlatform]);

  return (
    <>
      <IntegrationsHeat
        connections={connections}
        states={states}
        onConnect={openFor}
        onSubscribe={(platform) => setSubscribePlatform(platform)}
        onDisconnect={(platform, displayName) =>
          setDisconnectTarget({ platform, displayName })
        }
        subscribedPlatforms={subscribedPlatforms}
        subscribablePlatforms={SUBSCRIBABLE_PLATFORMS}
        pending={isPersisting}
      />
      {subscribePlatform === "stripe" && subscribePlatformConnectionKey && (
        <SubscribeStripeEventsModal
          open
          onOpenChange={(o) => {
            if (!o) setSubscribePlatform(null);
          }}
          connectionKey={subscribePlatformConnectionKey}
        />
      )}
      {disconnectTarget && (
        <DisconnectConfirmModal
          open
          onOpenChange={(o) => {
            if (!o) setDisconnectTarget(null);
          }}
          platform={disconnectTarget.platform}
          displayName={disconnectTarget.displayName}
        />
      )}
    </>
  );
}
