import "server-only";

import { getDb } from "./client";
import type {
  AppendStepInput,
  CreateMissionInput,
  MissionDbRow,
  MissionRow,
  MissionStepDbRow,
  MissionStepRow,
} from "@/types/db";

function rowToStep(r: MissionStepDbRow): MissionStepRow {
  return {
    id: r.id,
    ord: r.ord,
    tool: r.tool,
    label: r.label,
    result: r.result,
    error: r.error,
    status: r.status as MissionStepRow["status"],
    integrationId: r.integration_id,
    startedAt: r.started_at,
    endedAt: r.ended_at,
  };
}

function rowToMission(r: MissionDbRow, steps: MissionStepRow[]): MissionRow {
  return {
    id: r.id,
    trigger: r.trigger as MissionRow["trigger"],
    triggerLabel: r.trigger_label,
    title: r.title,
    customerName: r.customer_name,
    amountCents: r.amount_cents,
    finalText: r.final_text,
    audioUrl: r.audio_url,
    inFlight: r.in_flight === 1,
    createdAt: r.created_at,
    steps,
  };
}

/** Insert a fresh mission, in-flight by default. */
export function createMissionDb(input: CreateMissionInput): void {
  getDb()
    .prepare(
      `INSERT INTO mission (id, trigger, trigger_label, title, customer_name, amount_cents, in_flight, payload)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
    )
    .run(
      input.id,
      input.trigger,
      input.triggerLabel,
      input.title,
      input.customerName ?? null,
      input.amountCents ?? null,
      input.payload === undefined ? null : JSON.stringify(input.payload),
    );
}

/** Insert a step row at a specific ordinal. */
export function appendMissionStepDb(input: AppendStepInput): void {
  const now = Math.floor(Date.now() / 1000);
  getDb()
    .prepare(
      `INSERT INTO mission_step (id, mission_id, ord, tool, label, result, error, status, integration_id, started_at, ended_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.missionId,
      input.ord,
      input.tool,
      input.label,
      input.result ?? null,
      input.error ?? null,
      input.status,
      input.integrationId ?? null,
      input.startedAt ?? now,
      input.endedAt ?? (input.status === "in_flight" ? null : now),
    );
}

/** Patch a step row by id with new status / result / error / endedAt. */
export function updateMissionStepDb(
  id: string,
  patch: Partial<
    Pick<MissionStepRow, "status" | "result" | "error" | "endedAt">
  >,
): void {
  const now = Math.floor(Date.now() / 1000);
  getDb()
    .prepare(
      `UPDATE mission_step
       SET status   = COALESCE(?, status),
           result   = COALESCE(?, result),
           error    = COALESCE(?, error),
           ended_at = COALESCE(?, ended_at)
       WHERE id = ?`,
    )
    .run(
      patch.status ?? null,
      patch.result ?? null,
      patch.error ?? null,
      patch.endedAt ??
        (patch.status && patch.status !== "in_flight" ? now : null),
      id,
    );
}

export function finishMissionDb(args: {
  missionId: string;
  finalText?: string;
  audioUrl?: string;
}): void {
  getDb()
    .prepare(
      `UPDATE mission
       SET in_flight  = 0,
           final_text = COALESCE(?, final_text),
           audio_url  = COALESCE(?, audio_url)
       WHERE id = ?`,
    )
    .run(args.finalText ?? null, args.audioUrl ?? null, args.missionId);
}

export function listMissionsDb(limit = 50): MissionRow[] {
  const missionRows = getDb()
    .prepare<[number], MissionDbRow>(
      `SELECT * FROM mission ORDER BY created_at DESC LIMIT ?`,
    )
    .all(limit);

  if (missionRows.length === 0) return [];

  const ids = missionRows.map((m) => m.id);
  const placeholders = ids.map(() => "?").join(",");
  const stepRows = getDb()
    .prepare<string[], MissionStepDbRow>(
      `SELECT * FROM mission_step WHERE mission_id IN (${placeholders}) ORDER BY mission_id, ord`,
    )
    .all(...ids);

  const stepsByMission = new Map<string, MissionStepRow[]>();
  for (const r of stepRows) {
    const list = stepsByMission.get(r.mission_id) ?? [];
    list.push(rowToStep(r));
    stepsByMission.set(r.mission_id, list);
  }

  return missionRows.map((m) =>
    rowToMission(m, stepsByMission.get(m.id) ?? []),
  );
}

/**
 * Aggregate today's payment activity from local missions. Anything with
 * an `amount_cents` value is a Stripe-driven webhook mission. We bucket
 * by *local-day* — single-operator demo, server clock matches user clock.
 */
export function getTodayPaymentsDb(): {
  count: number;
  totalCents: number;
} {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  // mission.created_at is stored in **seconds** (sqlite unixepoch()),
  // not milliseconds — the API layer multiplies by 1000 on the way out.
  const startSec = Math.floor(startOfDay.getTime() / 1000);
  const row = getDb()
    .prepare<
      [number],
      { count: number; total: number | null }
    >(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount_cents), 0) AS total
       FROM mission
       WHERE amount_cents IS NOT NULL AND created_at >= ?`,
    )
    .get(startSec);
  return {
    count: row?.count ?? 0,
    totalCents: row?.total ?? 0,
  };
}

export function getMissionDb(missionId: string): MissionRow | null {
  const m = getDb()
    .prepare<[string], MissionDbRow>(`SELECT * FROM mission WHERE id = ?`)
    .get(missionId);
  if (!m) return null;
  const steps = getDb()
    .prepare<[string], MissionStepDbRow>(
      `SELECT * FROM mission_step WHERE mission_id = ? ORDER BY ord`,
    )
    .all(missionId)
    .map(rowToStep);
  return rowToMission(m, steps);
}
