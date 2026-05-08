import { api } from ".";
import type { VitalSigns } from "@/types/vitals";

/**
 * GET /api/vitals — aggregate revenue + pipeline numbers.
 */
export const getVitalsApi = async (): Promise<VitalSigns> => {
  const { data } = await api.get<VitalSigns>("/api/vitals");
  return data;
};
