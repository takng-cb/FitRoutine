import type { SQLiteDatabase } from 'expo-sqlite';
import { addDays } from './date';

/**
 * 習慣化カウントダウン（2027-01-01 利用者と決定）。
 *
 * - 「やった日」＝利用者が自分で「できた」と判定した日。毎朝「昨日はできた？」と聞き、
 *   「できた」の日だけ1回減る。できなかった日・答えなかった日は減らない（増えもしない）
 * - 聞くのは昨日の分だけ。何日も開かなかったときの、それより前の未回答の日は数えない
 * - 30回で1段階クリア。クリアしたら次の段階として、また30回から
 *
 * 以前は「予定を1つでも完了した日」を自動で数えていたが、自分の基準で判定したいという利用者の希望で変えた。
 *
 * 根拠: 1回休んでも習慣づくりにほぼ影響しない（Lally ほか 2010）。
 * 連続日数のように1日で0に戻る数え方は、途切れたときにやめるきっかけになりやすい（Silverman & Barasch 2023）。
 */
export const HABIT_GOAL = 30;

/**
 * 最低ライン。何もできなかった日・休んだ翌日に出す。これをやれたら「できた」と答えてよい。
 * CLAUDE.md「利用者の生活リズム」の「最低ライン（就寝前のフィットボクシング10分）」
 */
export const MINIMUM_LINE = '寝る前にフィットボクシング10分';

/** 自己判定の答え。null＝未回答 */
export type SelfJudgment = boolean | null;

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

/** until までの「できた」の日数。inclusive=false なら until の日は含めない */
export async function doneDayCount(
  db: SQLiteDatabase,
  until: string,
  inclusive: boolean
): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM daily_plans WHERE self_done = 1 AND date ${inclusive ? '<=' : '<'} ?`,
    [until]
  );
  return row?.n ?? 0;
}

/** その日の自己判定。答えていない日、予定の行が無い日は null */
export async function getSelfJudgment(db: SQLiteDatabase, date: string): Promise<SelfJudgment> {
  const row = await db.getFirstAsync<{ self_done: number | null }>(
    'SELECT self_done FROM daily_plans WHERE date = ?',
    [date]
  );
  if (row?.self_done == null) return null;
  return row.self_done === 1;
}

/** 自己判定を保存する。null で未回答に戻す。予定の行が無い日でも保存できる */
export async function setSelfJudgment(
  db: SQLiteDatabase,
  date: string,
  value: SelfJudgment
): Promise<void> {
  const v = value === null ? null : value ? 1 : 0;
  await db.runAsync(
    `INSERT INTO daily_plans (date, confirmed, self_done) VALUES (?, 0, ?)
     ON CONFLICT(date) DO UPDATE SET self_done = excluded.self_done`,
    [date, v]
  );
}

/**
 * 今朝「昨日はできた？」を聞くか。昨日の予定の行があり（＝昨日の時点でアプリを使っていた）、まだ答えていない日。
 * 使い始めた初日は昨日の行が無いので聞かない
 */
export async function shouldAskYesterday(db: SQLiteDatabase, date: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ self_done: number | null }>(
    'SELECT self_done FROM daily_plans WHERE date = ?',
    [addDays(date, -1)]
  );
  return row != null && row.self_done == null;
}

/** 答えるときの材料。昨日の予定の完了数 */
export async function yesterdaySummary(
  db: SQLiteDatabase,
  date: string
): Promise<{ done: number; total: number }> {
  const row = await db.getFirstAsync<{ done: number | null; total: number }>(
    'SELECT SUM(done) AS done, COUNT(*) AS total FROM plan_items WHERE date = ?',
    [addDays(date, -1)]
  );
  return { done: row?.done ?? 0, total: row?.total ?? 0 };
}


/** 通知の2行目。その日の前までの「できた」の回数で出す */
export async function habitMessage(db: SQLiteDatabase, date: string): Promise<string> {
  const p = progressOf(await doneDayCount(db, date, false));
  return `習慣化まであと${p.remaining}回（第${p.stage}段階）`;
}
