"use client";

import { useEffect, useState } from "react";
import { useOneAuth } from "@withone/auth";
import { toast } from "sonner";
import { usePersistConnection } from "./usePersistConnection";

/**
 * Wraps `@withone/auth`'s `useOneAuth` and persists the resulting
 * connection via `/api/connections/persist`.
 *
 * Configuration:
 *   • Default `authWindow` ("same"): OAuth provider opens via top-level
 *     redirect, returning to this page when done. Avoids popup blockers
 *     and works cleanly across mobile.
 *   • NO `appTheme` prop — letting the widget render in its own
 *     native chrome avoids the gray-backdrop-on-dark-page contrast.
 *     Both folio-web and the One dashboard production apps omit it.
 *
 * Per-click pre-selection is driven by state: setting `pendingOpen`
 * flips the `selectedConnection` prop, the effect below fires `open()`
 * once the widget has been rebuilt with the new pre-selection.
 */
export function useOpenAuthWidget() {
  const persist = usePersistConnection();

  const [pendingOpen, setPendingOpen] = useState<string | null>(null);

  const tokenUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/one-auth`
      : "/api/one-auth";

  const { open } = useOneAuth({
    token: { url: tokenUrl, headers: { "x-user-id": "revenue-os-operator" } },
    title: "Connect to Revenue OS",
    companyName: "Revenue OS",
    selectedConnection: pendingOpen ?? undefined,
    onSuccess: (connection) => {
      persist.mutate(
        {
          platform: String(connection.platform ?? "").toLowerCase(),
          connectionKey: String(connection.key ?? ""),
          connectionId: String(connection._id ?? ""),
          displayName: String(connection.name ?? connection.platform ?? ""),
        },
        {
          onSuccess: () => toast.success("Connected!"),
          onError: (err) =>
            toast.error(
              err instanceof Error ? err.message : "Failed to save connection",
            ),
        },
      );
    },
    onError: (error) => {
      toast.error(
        typeof error === "string"
          ? error
          : "Connection failed — please try again",
      );
    },
  });

  // After `pendingOpen` flips, the widget has been re-built with the
  // new selectedConnection. Fire `open()` and clear the trigger so we
  // can reopen for the same platform later.
  useEffect(() => {
    if (pendingOpen !== null) {
      open();
      setPendingOpen(null);
    }
    // intentionally exclude `open` — its identity changes every render
    // because `useOneAuth` returns a fresh closure; depending on it
    // would loop. The effect already runs after render so `open` is
    // up to date here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOpen]);

  return {
    /** Open the auth widget pre-selected to a specific platform. */
    openFor: (displayName: string) => setPendingOpen(displayName),
    isPersisting: persist.isPending,
  };
}
