"use client";

import {
  isServer,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { ReactNode, useState } from "react";
import { makeQueryClient } from "@/lib/query-client";

let browserQueryClient: QueryClient | undefined;

/**
 * Resolve the QueryClient appropriately for the current rendering context.
 * On the server we always create a fresh client (per-request isolation);
 * in the browser we re-use a single client across renders so caches survive.
 */
function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  // useState ensures the client survives Strict Mode double-invokes.
  const [client] = useState(() => getQueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
