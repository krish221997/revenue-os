"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/endpoints";

export interface RelaySummary {
  id: string;
  platform: string;
  eventFilters: string[];
  active: boolean;
  createdAt: number;
}

export function useRelays() {
  return useQuery<RelaySummary[]>({
    queryKey: ["relays"],
    queryFn: async () => {
      const { data } = await api.get<{ relays: RelaySummary[] }>("/api/relays");
      return data.relays;
    },
    staleTime: 10_000,
  });
}
