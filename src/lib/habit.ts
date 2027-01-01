import type { SQLiteDatabase } from 'expo-sqlite';
import { addDays } from './date';

/**
 * 習慣化カウントダウン（2027-01-01 利用者と決定）。
 *
 * - 「やった日」＝予定を1つでも完了した日。やった日だけ1回減り、休んだ日は減らない（増えもしない）
 * - 30回で1段階クリア。クリアしたら次の段階として、また30回から
 *
 * 根拠: 1回休んでも習慣づくりにほぼ影響しない（Lally ほか 2010）。
 * 連続日数のように1日で0に戻る数え方は、途切れたときにやめるきっかけになりやすい（Silverman & Barasch 2023）。
 */
export const HABIT_GOAL = 30;

/**
 * 最低ライン。何もできなかった日・休んだ翌日に出す。これをやれば1回に数える。
 * CLAUDE.md「利用者の生活リズム」の「最低ライン（就寝前のフィットボクシング10分）」
 */
export const MINIMUM_LINE = '寝る前にフィットボクシング10分';

export interface HabitProgress {
  /** 今の段階（1から） */
  stage: number;
  /** この段階のクリアまで、あと何回 */
  remaining: number;
  /** ちょうど段階をクリアした直後か（やった日数が30の倍数） */
  justCleared: boolean;
}

/** やった日数から段階と残り回数を出す */
export function progressOf(doneDays: number): HabitProgress {
  const justCleared = doneDays > 0 && doneDays % HABIT_GOAL === 0;
  return {
    stage: Math.floor(doneDays / HABIT_GOAL) + 1,
    remaining: HABIT_GOAL - (doneDays % HABIT_GOAL),
    justCleared,
  };
}

/** until までのやった日数。inclusive=false なら until の日は含めない */
export async function doneDayCount(
  db: SQLiteDatabase,
  until: string,
  inclusive: boolean
): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(DISTINCT date) AS n FROM plan_items WHERE done = 1 AND date ${inclusive ? '<=' : '<'} ?`,
    [until]
  );
  return row?.n ?? 0;
}

/** その日に1つでも完了しているか */
export async function isDoneDay(db: SQLiteDatabase, date: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM plan_items WHERE done = 1 AND date = ?',
    [date]
  );
  return (row?.n ?? 0) > 0;
}

/**
 * 休んだ翌日か。前日に何も完了しておらず、それより前にやった日がある（＝始めてから休んだ）。
 * 始めたばかりで過去に1日もやっていないときは「休み」とは扱わない
 */
export async function isComebackDay(db: SQLiteDatabase, date: string): Promise<boolean> {
  const yesterday = addDays(date, -1);
  if (await isDoneDay(db, yesterday)) return false;
  return (await doneDayCount(db, yesterday, false)) > 0;
}

/** 通知の2行目。その日の前までの回数で出す（その日にやれば1回減る） */
export async function habitMessage(db: SQLiteDatabase, date: string): Promise<string> {
  const p = progressOf(await doneDayCount(db, date, false));
  return `習慣化まであと${p.remaining}回（第${p.stage}段階）`;
}
