import type { SQLiteDatabase } from 'expo-sqlite';
import { PRESET_BY_ID, TEMPLATES } from '../constants/schedule';
import type { PlanItem, TemplateItem } from '../types';
import { addDays, dowOf } from './date';

type PlanItemRow = {
  id: number;
  date: string;
  time: string | null;
  kind: string;
  label: string;
  workout_day: string | null;
  notify: number;
  done: number;
  done_at: string | null;
  position: number;
};

function toPlanItem(r: PlanItemRow): PlanItem {
  return {
    id: r.id,
    date: r.date,
    time: r.time,
    kind: r.kind as PlanItem['kind'],
    label: r.label,
    workoutDay: r.workout_day as PlanItem['workoutDay'],
    notify: r.notify === 1,
    done: r.done === 1,
    doneAt: r.done_at,
    position: r.position,
  };
}

/** その日のプランを取得。なければ曜日テンプレートから生成する */
export async function ensurePlan(db: SQLiteDatabase, date: string): Promise<PlanItem[]> {
  const existing = await db.getFirstAsync<{ date: string }>(
    'SELECT date FROM daily_plans WHERE date = ?',
    [date]
  );

  if (!existing) {
    const items = templateItemsFor(date);
    await writePlan(db, date, null, items);
  }

  return getPlanItems(db, date);
}

export async function getPlanItems(db: SQLiteDatabase, date: string): Promise<PlanItem[]> {
  const rows = await db.getAllAsync<PlanItemRow>(
    `SELECT * FROM plan_items WHERE date = ?
     ORDER BY CASE WHEN time IS NULL THEN 1 ELSE 0 END, time, position`,
    [date]
  );
  return rows.map(toPlanItem);
}

/** プリセットを当てて、その日の項目を丸ごと差し替える */
export async function applyPreset(
  db: SQLiteDatabase,
  date: string,
  presetId: string
): Promise<PlanItem[]> {
  const preset = PRESET_BY_ID[presetId];
  const items =
    !preset || preset.items.length === 0 ? templateItemsFor(date) : preset.items;

  await writePlan(db, date, presetId === 'normal' ? null : presetId, items);
  return getPlanItems(db, date);
}

function templateItemsFor(date: string): TemplateItem[] {
  const dow = dowOf(date);
  return TEMPLATES.find((t) => t.dow === dow)?.items ?? [];
}

async function writePlan(
  db: SQLiteDatabase,
  date: string,
  presetId: string | null,
  items: TemplateItem[]
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO daily_plans (date, preset_id, confirmed) VALUES (?, ?, 0)
       ON CONFLICT(date) DO UPDATE SET preset_id = excluded.preset_id, confirmed = 0`,
      [date, presetId]
    );
    await db.runAsync('DELETE FROM plan_items WHERE date = ?', [date]);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      await db.runAsync(
        `INSERT INTO plan_items (date, time, kind, label, workout_day, notify, position)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [date, it.time, it.kind, it.label, it.workoutDay ?? null, it.notify ? 1 : 0, i]
      );
    }
  });
}

export async function toggleDone(
  db: SQLiteDatabase,
  itemId: number,
  done: boolean
): Promise<void> {
  await db.runAsync('UPDATE plan_items SET done = ?, done_at = ? WHERE id = ?', [
    done ? 1 : 0,
    done ? new Date().toISOString() : null,
    itemId,
  ]);
}

export async function addItem(
  db: SQLiteDatabase,
  date: string,
  item: TemplateItem
): Promise<void> {
  const max = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(position) AS m FROM plan_items WHERE date = ?',
    [date]
  );
  await db.runAsync(
    `INSERT INTO plan_items (date, time, kind, label, workout_day, notify, position)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [date, item.time, item.kind, item.label, item.workoutDay ?? null, item.notify ? 1 : 0, (max?.m ?? 0) + 1]
  );
}

export async function deleteItem(db: SQLiteDatabase, itemId: number): Promise<void> {
  await db.runAsync('DELETE FROM plan_items WHERE id = ?', [itemId]);
}

export async function updateItemTime(
  db: SQLiteDatabase,
  itemId: number,
  time: string | null
): Promise<void> {
  await db.runAsync('UPDATE plan_items SET time = ? WHERE id = ?', [time, itemId]);
}

export async function updateItemNotify(
  db: SQLiteDatabase,
  itemId: number,
  notify: boolean
): Promise<void> {
  await db.runAsync('UPDATE plan_items SET notify = ? WHERE id = ?', [notify ? 1 : 0, itemId]);
}

export async function confirmPlan(db: SQLiteDatabase, date: string): Promise<void> {
  await db.runAsync('UPDATE daily_plans SET confirmed = 1 WHERE date = ?', [date]);
}

export async function unconfirmPlan(db: SQLiteDatabase, date: string): Promise<void> {
  await db.runAsync('UPDATE daily_plans SET confirmed = 0 WHERE date = ?', [date]);
}

export async function isConfirmed(db: SQLiteDatabase, date: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ confirmed: number }>(
    'SELECT confirmed FROM daily_plans WHERE date = ?',
    [date]
  );
  return row?.confirmed === 1;
}

/** day で終わる連続日数。day を完了していなければ 0（currentStreak と違い、前日から数え直さない） */
export async function streakEndingAt(db: SQLiteDatabase, day: string): Promise<number> {
  const rows = await db.getAllAsync<{ date: string }>(
    `SELECT DISTINCT date FROM plan_items WHERE done = 1 AND date <= ? ORDER BY date DESC`,
    [day]
  );
  const set = new Set(rows.map((r) => r.date));
  let streak = 0;
  let d = day;
  while (set.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}

/** 連続日数。予定を1つでも完了した日を「やった日」とする */
export async function currentStreak(db: SQLiteDatabase, today: string): Promise<number> {
  const rows = await db.getAllAsync<{ date: string }>(
    `SELECT DISTINCT date FROM plan_items WHERE done = 1 AND date <= ? ORDER BY date DESC`,
    [today]
  );
  const set = new Set(rows.map((r) => r.date));

  // 今日がまだ未完了でも連続は切らさず、昨日から数える。
  // 日付は文字列のまま進める（new Date("2027-01-01") は UTC として読まれ、時差によって1日ずれるため）
  let streak = 0;
  let d = set.has(today) ? today : addDays(today, -1);
  while (set.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}
