import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * 予定の項目ごとの記録（activity_logs）。session（分・消費 kcal）と tally（セット数）に使う。
 * 1つの予定の項目に1行。保存すると予定の項目を完了にし、消すと未完了に戻す（呼び出し側で）
 */
export interface ActivityLog {
  id: number;
  date: string;
  planItemId: number | null;
  kind: string;
  minutes: number | null;
  kcal: number | null;
  count: number | null;
  note: string | null;
}

type Row = {
  id: number;
  date: string;
  plan_item_id: number | null;
  kind: string;
  minutes: number | null;
  kcal: number | null;
  count: number | null;
  note: string | null;
};

const toLog = (r: Row): ActivityLog => ({
  id: r.id,
  date: r.date,
  planItemId: r.plan_item_id,
  kind: r.kind,
  minutes: r.minutes,
  kcal: r.kcal,
  count: r.count,
  note: r.note,
});

export async function getLogForItem(db: SQLiteDatabase, planItemId: number): Promise<ActivityLog | null> {
  const r = await db.getFirstAsync<Row>('SELECT * FROM activity_logs WHERE plan_item_id = ?', [planItemId]);
  return r ? toLog(r) : null;
}

/** その日の記録（予定の項目 id → 記録）。今日の画面の右の状態に使う */
export async function logsOfDate(db: SQLiteDatabase, date: string): Promise<Record<number, ActivityLog>> {
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM activity_logs WHERE date = ? AND plan_item_id IS NOT NULL',
    [date]
  );
  return Object.fromEntries(rows.map((r) => [r.plan_item_id as number, toLog(r)]));
}

export async function saveLog(
  db: SQLiteDatabase,
  v: { date: string; planItemId: number; kind: string; minutes?: number | null; kcal?: number | null; count?: number | null }
): Promise<void> {
  await db.runAsync(
    `INSERT INTO activity_logs (date, plan_item_id, kind, minutes, kcal, count) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(plan_item_id) DO UPDATE SET
       date = excluded.date, kind = excluded.kind, minutes = excluded.minutes,
       kcal = excluded.kcal, count = excluded.count`,
    [v.date, v.planItemId, v.kind, v.minutes ?? null, v.kcal ?? null, v.count ?? null]
  );
}

export async function deleteLogForItem(db: SQLiteDatabase, planItemId: number): Promise<void> {
  await db.runAsync('DELETE FROM activity_logs WHERE plan_item_id = ?', [planItemId]);
}

/** 予定の名前から初期値を読む（「フィットボクシング 10分」→ 10、「ケーゲル 3セット」→ 3） */
export function numberIn(label: string, unit: '分' | 'セット'): number | null {
  const m = label.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).match(
    new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}`)
  );
  return m ? Number(m[1]) : null;
}

/** 今日の画面の右に出す短い文（「10分・120kcal」「3セット」） */
export function logSummary(log: ActivityLog, unit?: string): string {
  const parts: string[] = [];
  if (log.minutes != null) parts.push(`${log.minutes}分`);
  if (log.kcal != null) parts.push(`${Math.round(log.kcal)}kcal`);
  if (log.count != null) parts.push(`${log.count}${unit ?? ''}`);
  return parts.join('・');
}
