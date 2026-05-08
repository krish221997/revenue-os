"use client";

import { useQuery } from "@tanstack/react-query";
import { keys } from "@/endpoints";
import { getSetupStatusApi, type SetupStatus } from "@/endpoints/setup";

export function useSetupStatus() {
  return useQuery<SetupStatus>({
    queryKey: [keys["get.setup.status"]],
    queryFn: getSetupStatusApi,
    staleTime: 60_000,
  });
}
