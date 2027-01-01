import type { SQLiteDatabase } from 'expo-sqlite';
import { PRESET_BY_ID } from '../constants/schedule';
import { dayTemplateItems } from './dayTemplates';
import type { PlanItem, TemplateItem } from '../types';
import { dowOf } from './date';

type PlanItemRow = {
  id: number;
  date: string;
  time: string | null;
  kind: string;
  label: string;
  workout_day: string | null;
  meal_slot: string | null;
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
    mealSlot: r.meal_slot as PlanItem['mealSlot'],
    notify: r.notify === 1,
    done: r.done === 1,
    doneAt: r.done_at,
    position: r.position,
  };
}

/** 同じ日の ensurePlan が同時に走ったときに、予定を二重に作らないための待ち合わせ */
const creating = new Map<string, Promise<void>>();

/**
 * その日のプランを取得。なければ曜日テンプレートから生成する。
 * 画面を開いた直後などに同じ日で2回同時に呼ばれることがあるので、作成は1回にまとめる
 * （以前は両方が作成に入り、片方のトランザクションがもう片方を巻き戻していた。2027-01-01 点検で発見）
 */
export async function ensurePlan(db: SQLiteDatabase, date: string): Promise<PlanItem[]> {
  let job = creating.get(date);
  if (!job) {
    job = (async () => {
      const existing = await db.getFirstAsync<{ date: string }>(
        'SELECT date FROM daily_plans WHERE date = ?',
        [date]
      );
      if (!existing) await writePlan(db, date, null, await templateItemsFor(db, date));
    })().finally(() => creating.delete(date));
    creating.set(date, job);
  }
  await job;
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
    !preset || preset.items.length === 0 ? await templateItemsFor(db, date) : preset.items;

  await writePlan(db, date, presetId === 'normal' ? null : presetId, items);
  return getPlanItems(db, date);
}

/** その日の曜日の標準の予定（day_templates。アプリの「曜日ごとの予定」で直せる） */
async function templateItemsFor(db: SQLiteDatabase, date: string): Promise<TemplateItem[]> {
  return dayTemplateItems(db, dowOf(date));
}

async function writePlan(
  db: SQLiteDatabase,
  date: string,
  presetId: string | null,
  items: TemplateItem[]
): Promise<void> {
  // 他の書き込みと混ざらないよう、専用の接続で排他的に書く
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync(
      `INSERT INTO daily_plans (date, preset_id, confirmed) VALUES (?, ?, 0)
       ON CONFLICT(date) DO UPDATE SET preset_id = excluded.preset_id, confirmed = 0`,
      [date, presetId]
    );
    await tx.runAsync('DELETE FROM plan_items WHERE date = ?', [date]);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      await tx.runAsync(
        `INSERT INTO plan_items (date, time, kind, label, workout_day, meal_slot, notify, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [date, it.time, it.kind, it.label, it.workoutDay ?? null, it.mealSlot ?? null, it.notify ? 1 : 0, i]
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
    `INSERT INTO plan_items (date, time, kind, label, workout_day, meal_slot, notify, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      date,
      item.time,
      item.kind,
      item.label,
      item.workoutDay ?? null,
      item.mealSlot ?? null,
      item.notify ? 1 : 0,
      (max?.m ?? 0) + 1,
    ]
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

