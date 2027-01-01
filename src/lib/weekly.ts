import type { SQLiteDatabase } from 'expo-sqlite';
import { exerciseBurn } from './burn';
import { addDays, dowOf } from './date';

/**
 * 週のまとめ（2027-01-01 利用者の希望。AI は使わず、記録を集計するだけ）。週は月曜〜日曜。
 * 振り返りの数字は「今日より前の日」だけで数える（今日はまだ終わっていないので）
 */
export interface WeekSummary {
  start: string;
  end: string;
  /** 今日より前で、この週に含まれる日数 */
  pastDays: number;
  doneDays: number;
  /** 予定の完了率の平均（%）。予定の無い週は null */
  completion: number | null;
  /** 食事を記録した日の平均 */
  avgKcal: number | null;
  avgProtein: number | null;
  mealDays: number;
  /** 週の最初と最後の体重の記録 */
  weightFrom: number | null;
  weightTo: number | null;
  gymDays: number;
  fitboxMinutes: number;
  burnTotal: number;
}

/** その日を含む週の月曜 */
export function mondayOf(date: string): string {
  const dow = dowOf(date); // 0=日曜
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}

export async function weekSummary(db: SQLiteDatabase, start: string, today: string): Promise<WeekSummary> {
  const end = addDays(start, 6);
  // 今日より前の最後の日（週の途中なら昨日まで）
  const lastPast = end < today ? end : addDays(today, -1);
  const hasPast = lastPast >= start;

  const days = hasPast
    ? await db.getAllAsync<{ date: string; self_done: number | null; total: number; done: number | null }>(
        `SELECT p.date, p.self_done,
                (SELECT COUNT(*) FROM plan_items i WHERE i.date = p.date) AS total,
                (SELECT SUM(i.done) FROM plan_items i WHERE i.date = p.date) AS done
         FROM daily_plans p WHERE p.date BETWEEN ? AND ?`,
        [start, lastPast]
      )
    : [];
  const withItems = days.filter((d) => d.total > 0);

  const meals = hasPast
    ? await db.getAllAsync<{ date: string; kcal: number; protein: number }>(
        `SELECT date, SUM(kcal) AS kcal, SUM(protein) AS protein FROM meal_logs
         WHERE date BETWEEN ? AND ? GROUP BY date`,
        [start, lastPast]
      )
    : [];

  const weights = await db.getAllAsync<{ weight: number }>(
    'SELECT weight FROM body_logs WHERE weight IS NOT NULL AND date BETWEEN ? AND ? ORDER BY date',
    [start, end < today ? end : today]
  );

  const gym = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(DISTINCT date) AS n FROM workout_logs WHERE date BETWEEN ? AND ?',
    [start, end]
  );
  const fitbox = await db.getFirstAsync<{ m: number | null }>(
    "SELECT SUM(minutes) AS m FROM activity_logs WHERE kind = 'fitbox' AND date BETWEEN ? AND ?",
    [start, end]
  );

  let burnTotal = 0;
  for (let d = start; d <= end && d <= today; d = addDays(d, 1)) burnTotal += (await exerciseBurn(db, d)).total;

  let pastDays = 0;
  if (hasPast) for (let d = start; d <= lastPast; d = addDays(d, 1)) pastDays++;

  return {
    start,
    end,
    pastDays,
    doneDays: days.filter((d) => d.self_done === 1).length,
    completion:
      withItems.length > 0
        ? Math.round((withItems.reduce((a, d) => a + (d.done ?? 0) / d.total, 0) / withItems.length) * 100)
        : null,
    avgKcal: meals.length > 0 ? Math.round(meals.reduce((a, m) => a + m.kcal, 0) / meals.length) : null,
    avgProtein: meals.length > 0 ? Math.round(meals.reduce((a, m) => a + m.protein, 0) / meals.length) : null,
    mealDays: meals.length,
    weightFrom: weights[0]?.weight ?? null,
    weightTo: weights.length > 1 ? weights[weights.length - 1].weight : null,
    gymDays: gym?.n ?? 0,
    fitboxMinutes: Math.round(fitbox?.m ?? 0),
    burnTotal,
  };
}
