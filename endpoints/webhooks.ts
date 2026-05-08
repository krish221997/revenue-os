import { api } from ".";

export interface RelayEventType {
  eventType: string;
  category?: string;
  description?: string;
}

/**
 * GET /api/webhooks/event-types
 */
export const listEventTypesApi = async (args: {
  platform: string;
  connectionKey?: string;
}): Promise<RelayEventType[]> => {
  const params = new URLSearchParams({ platform: args.platform });
  if (args.connectionKey) params.set("connectionKey", args.connectionKey);
  const { data } = await api.get<{ eventTypes: RelayEventType[] }>(
    `/api/webhooks/event-types?${params.toString()}`,
  );
  return data.eventTypes;
};

export interface SubscribeRelayPayload {
  platform: string;
  connectionKey: string;
  eventFilters: string[];
}

export interface SubscribeRelayResponse {
  relayId: string;
  url: string;
  eventFilters: string[];
}

/**
 * POST /api/setup/relay
 */
export const subscribeRelayApi = async (
  payload: SubscribeRelayPayload,
): Promise<SubscribeRelayResponse> => {
  const { data } = await api.post<SubscribeRelayResponse>(
    "/api/setup/relay",
    payload,
  );
  return data;
};
