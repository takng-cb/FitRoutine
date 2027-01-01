import type { SQLiteDatabase } from 'expo-sqlite';
import { addDays } from './date';

export type BodyField = 'weight' | 'body_fat';

/** 期間内の1日ごとの値。記録が無い日は null */
export interface DailySeries {
  dates: string[];
  values: (number | null)[];
}

/** from〜to（両端を含む）の日別の値を返す */
export async function getDailySeries(
  db: SQLiteDatabase,
  field: BodyField,
  from: string,
  to: string
): Promise<DailySeries> {
  // field は上の型で2択に限っているので、列名の埋め込みは安全
  const rows = await db.getAllAsync<{ date: string; v: number | null }>(
    `SELECT date, ${field} AS v FROM body_logs WHERE date >= ? AND date <= ? AND ${field} IS NOT NULL`,
    [from, to]
  );
  const byDate = new Map(rows.map((r) => [r.date, r.v]));

  const dates: string[] = [];
  const values: (number | null)[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    dates.push(d);
    values.push(byDate.get(d) ?? null);
  }
  return { dates, values };
}

/** いちばん古い記録の日付。記録が無ければ null */
export async function firstBodyLogDate(db: SQLiteDatabase, field: BodyField): Promise<string | null> {
  const row = await db.getFirstAsync<{ d: string | null }>(
    `SELECT MIN(date) AS d FROM body_logs WHERE ${field} IS NOT NULL`
  );
  return row?.d ?? null;
}
