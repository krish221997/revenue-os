import { api } from ".";

export interface SetupStatus {
  /** True when env-configured connection keys + relay are wired. */
  ready: boolean;
  missing: {
    secret: boolean;
    relay: boolean;
    voiceId: boolean;
    connections: string[];
  };
}

/**
 * GET /api/setup/status — report whether the demo is fully configured.
 *
 * Used by the dashboard to flash a setup banner when env vars are missing.
 */
export const getSetupStatusApi = async (): Promise<SetupStatus> => {
  const { data } = await api.get<SetupStatus>("/api/setup/status");
  return data;
};
