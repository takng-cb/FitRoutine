import type { SQLiteDatabase } from 'expo-sqlite';
import { TEMPLATES } from '../constants/schedule';
import type { ItemKind, MealSlot, TemplateItem, WorkoutDay } from '../types';

/**
 * 曜日ごとの標準の予定（day_templates）。予定を新しく作るときの元（src/lib/plans.ts）。
 * 最初は src/constants/schedule.ts の TEMPLATES を入れ、その後はアプリの「曜日ごとの予定」で直す（2027-01-01）
 */
export type DayTemplateItem = TemplateItem & { id: number; dow: number };

type Row = {
  id: number;
  dow: number;
  time: string | null;
  kind: string;
  label: string;
  workout_day: string | null;
  meal_slot: string | null;
  notify: number;
};

const toItem = (r: Row): DayTemplateItem => ({
  id: r.id,
  dow: r.dow,
  time: r.time,
  kind: r.kind as ItemKind,
  label: r.label,
  workoutDay: (r.workout_day as WorkoutDay | null) ?? undefined,
  mealSlot: (r.meal_slot as MealSlot | null) ?? undefined,
  notify: r.notify === 1,
});

/** 表が空なら schedule.ts の TEMPLATES を入れる。起動のたびに呼ぶ（2回目以降は何もしない） */
export async function ensureDayTemplates(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM day_templates');
  if ((row?.n ?? 0) > 0) return;
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const t of TEMPLATES) {
      for (let i = 0; i < t.items.length; i++) {
        const it = t.items[i];
        await tx.runAsync(
          `INSERT INTO day_templates (dow, time, kind, label, workout_day, meal_slot, notify, position)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [t.dow, it.time, it.kind, it.label, it.workoutDay ?? null, it.mealSlot ?? null, it.notify ? 1 : 0, i]
        );
      }
    }
  });
}

/** その曜日の標準の予定（時刻順、時刻の無いものは最後） */
export async function dayTemplateItems(db: SQLiteDatabase, dow: number): Promise<DayTemplateItem[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT * FROM day_templates WHERE dow = ?
     ORDER BY CASE WHEN time IS NULL THEN 1 ELSE 0 END, time, position`,
    [dow]
  );
  return rows.map(toItem);
}

export async function addDayTemplateItem(db: SQLiteDatabase, dow: number, it: TemplateItem): Promise<void> {
  const max = await db.getFirstAsync<{ m: number | null }>('SELECT MAX(position) AS m FROM day_templates WHERE dow = ?', [
    dow,
  ]);
  await db.runAsync(
    `INSERT INTO day_templates (dow, time, kind, label, workout_day, meal_slot, notify, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [dow, it.time, it.kind, it.label, it.workoutDay ?? null, it.mealSlot ?? null, it.notify ? 1 : 0, (max?.m ?? -1) + 1]
  );
}

export async function updateDayTemplateItem(
  db: SQLiteDatabase,
  id: number,
  v: { time?: string | null; notify?: boolean }
): Promise<void> {
  if (v.time !== undefined) await db.runAsync('UPDATE day_templates SET time = ? WHERE id = ?', [v.time, id]);
  if (v.notify !== undefined) await db.runAsync('UPDATE day_templates SET notify = ? WHERE id = ?', [v.notify ? 1 : 0, id]);
}

export async function deleteDayTemplateItem(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM day_templates WHERE id = ?', [id]);
}

/** ある曜日の予定を、別の曜日に丸ごと写す（写し先は置き換わる） */
export async function copyDayTemplate(db: SQLiteDatabase, from: number, to: number): Promise<void> {
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM day_templates WHERE dow = ?', [to]);
    await tx.runAsync(
      `INSERT INTO day_templates (dow, time, kind, label, workout_day, meal_slot, notify, position)
       SELECT ?, time, kind, label, workout_day, meal_slot, notify, position FROM day_templates WHERE dow = ?`,
      [to, from]
    );
  });
}
