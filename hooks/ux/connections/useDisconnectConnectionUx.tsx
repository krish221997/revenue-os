"use client";

import { toast } from "sonner";
import { useDisconnectConnection } from "@/hooks/connections/useDisconnectConnection";

/**
 * UX wrapper around the disconnect mutation. Wires toast feedback so
 * the calling component (the integration row) only needs to call
 * `disconnect(platform)`.
 *
 * Behaviour:
 *   • On success                    — quiet toast confirming the platform name
 *   • Local row gone, vault failed  — warn that the upstream key may
 *                                     still be live; user might want to
 *                                     revoke OAuth on the platform's site
 *   • Total failure                 — surface the error message
 */
export function useDisconnectConnectionUx() {
  const mutation = useDisconnectConnection();

  return {
    disconnect: async (platform: string, displayName?: string) => {
      try {
        const res = await mutation.mutateAsync(platform);
        const label = displayName ?? platform;
        if (res.vaultDeleted) {
          toast(`${label} disconnected`);
        } else if (res.localDeleted) {
          toast.warning(
            `${label} removed locally — but One vault returned: ${res.vaultError ?? "unknown"}. You may need to revoke access on ${label} directly.`,
          );
        } else {
          toast.error(`Couldn't disconnect ${label}`);
        }
        return res;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        toast.error(`Couldn't disconnect — ${message}`);
        return null;
      }
    },
    isPending: mutation.isPending,
  };
}
