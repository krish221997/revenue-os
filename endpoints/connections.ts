import { api } from ".";
import type { Connection } from "@/types/connections";

/**
 * GET /api/connections — list platforms the operator has connected.
 */
export const listConnectionsApi = async (): Promise<Connection[]> => {
  const { data } = await api.get<{ connections: Connection[] }>(
    "/api/connections",
  );
  return data.connections;
};

/**
 * POST /api/connections/persist — write a freshly created connection
 * (called from the @withone/auth widget's `onSuccess` callback).
 */
export interface PersistConnectionPayload {
  platform: string;
  connectionKey: string;
  connectionId?: string;
  displayName?: string;
}

export const persistConnectionApi = async (
  payload: PersistConnectionPayload,
): Promise<{ connection: Connection }> => {
  const { data } = await api.post<{ connection: Connection }>(
    "/api/connections/persist",
    payload,
  );
  return data;
};

/**
 * DELETE /api/connections/{platform} — disconnect a platform from
 * both the One vault and our local mirror.
 */
export interface DisconnectConnectionResult {
  ok: boolean;
  platform: string;
  vaultDeleted: boolean;
  vaultError?: string;
  localDeleted: boolean;
}

export const disconnectConnectionApi = async (
  platform: string,
): Promise<DisconnectConnectionResult> => {
  const { data } = await api.delete<DisconnectConnectionResult>(
    `/api/connections/${encodeURIComponent(platform)}`,
  );
  return data;
};
