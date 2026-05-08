"use client";

import { useQuery } from "@tanstack/react-query";
import { listEventTypesApi, type RelayEventType } from "@/endpoints/webhooks";

export function useEventTypes(args: {
  platform: string;
  connectionKey?: string;
  enabled?: boolean;
}) {
  return useQuery<RelayEventType[]>({
    queryKey: ["webhook.event-types", args.platform, args.connectionKey],
    queryFn: () =>
      listEventTypesApi({
        platform: args.platform,
        connectionKey: args.connectionKey,
      }),
    enabled: args.enabled !== false,
    staleTime: 5 * 60_000,
  });
}
