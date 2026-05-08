import { api } from ".";
import type { Mission } from "@/types/missions";

/**
 * GET /api/missions — list recent missions.
 */
export const listMissionsApi = async ({
  limit = 50,
  after,
}: { limit?: number; after?: string } = {}): Promise<Mission[]> => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (after) params.set("after", after);
  const { data } = await api.get<{ missions: Mission[] }>(
    `/api/missions?${params.toString()}`,
  );
  return data.missions;
};

/**
 * GET /api/missions/:id — fetch a single mission with its full step list.
 */
export const getMissionApi = async (missionId: string): Promise<Mission> => {
  const { data } = await api.get<Mission>(`/api/missions/${missionId}`);
  return data;
};
