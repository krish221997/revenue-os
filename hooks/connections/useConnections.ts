"use client";

import { useQuery } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import { listConnectionsApi } from "@/endpoints/connections";
import type { Connection } from "@/types/connections";

export function useConnections() {
  return useQuery<Connection[]>({
    queryKey: [keys["list.connections"]],
    queryFn: listConnectionsApi,
    staleTime: 30_000,
  });
}
