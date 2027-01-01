import type { SQLiteDatabase } from 'expo-sqlite';
import { addDays, fromDateKey, toDateKey } from './date';

/** カレンダーの1日分。予定の行が無い日は plan=false */
export interface DayMark {
  date: string;
  plan: boolean;
  /** 自己判定。null＝未回答 */
  selfDone: boolean | null;
  total: number;
  done: number;
}

/** 月の表に並べる日付。日曜始まりで、前後の空きは null。month は "2027-01" */
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const days = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = Array(first.getDay()).fill(null);
  for (let d = 1; d <= days; d++) cells.push(toDateKey(new Date(y, m - 1, d)));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function monthOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

/** 前後の月。delta は -1 か 1 */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  return toDateKey(new Date(y, m - 1 + delta, 1)).slice(0, 7);
}

export function monthLabel(month: string): string {
  const d = fromDateKey(`${month}-01`);
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

/** その月の各日の印（自己判定と予定の完了数） */
export async function monthMarks(db: SQLiteDatabase, month: string): Promise<Record<string, DayMark>> {
  const from = `${month}-01`;
  const to = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const rows = await db.getAllAsync<{ date: string; self_done: number | null; total: number; done: number | null }>(
    `SELECT p.date, p.self_done,
            (SELECT COUNT(*) FROM plan_items i WHERE i.date = p.date) AS total,
            (SELECT SUM(i.done) FROM plan_items i WHERE i.date = p.date) AS done
     FROM daily_plans p WHERE p.date BETWEEN ? AND ?`,
    [from, to]
  );
  const out: Record<string, DayMark> = {};
  for (const r of rows) {
    out[r.date] = {
      date: r.date,
      plan: true,
      selfDone: r.self_done == null ? null : r.self_done === 1,
      total: r.total,
      done: r.done ?? 0,
    };
  }
  return out;
}

/**
 * 振り返りの数字。今日より前で予定のある日について、「できた」の日数と、予定の完了率の平均。
 * 予定の項目が0件の日は完了率に入れない
 */
export function summarize(marks: Record<string, DayMark>, today: string) {
  const past = Object.values(marks).filter((m) => m.date < today);
  const doneDays = past.filter((m) => m.selfDone === true).length;
  const withItems = past.filter((m) => m.total > 0);
  const rate =
    withItems.length > 0
      ? Math.round((withItems.reduce((a, m) => a + m.done / m.total, 0) / withItems.length) * 100)
      : null;
  return { doneDays, pastDays: past.length, rate };
}
