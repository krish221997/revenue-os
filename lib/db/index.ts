/**
 * Barrel export for all DB helpers. Consumers do
 *
 *   import { listConnectionsDb, getMissionDb, … } from "@/lib/db";
 *
 * and never reach into the per-feature submodules directly.
 */

export { getDb } from "./client";

export {
  listConnectionsDb,
  getConnectionByPlatform,
  upsertConnectionDb,
  deleteConnectionDb,
  disconnectPlatformDb,
} from "./connection";

export {
  listRelaysDb,
  getRelayByPlatform,
  upsertRelayDb,
  deactivateRelayDb,
} from "./relay";

export {
  createMissionDb,
  appendMissionStepDb,
  updateMissionStepDb,
  finishMissionDb,
  listMissionsDb,
  getTodayPaymentsDb,
  getMissionDb,
} from "./mission";

// Re-export types so consumers can `import type { MissionRow } from "@/lib/db"`
// without changing call sites.
export type {
  ConnectionRow,
  RelayRow,
  MissionRow,
  MissionStepRow,
  CreateMissionInput,
  AppendStepInput,
  UpsertConnectionInput,
  UpsertRelayInput,
} from "@/types/db";
