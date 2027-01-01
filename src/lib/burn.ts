import type { SQLiteDatabase } from 'expo-sqlite';
import { activityOf } from '../domain/activities';

/**
 * 運動で使ったカロリーの目安（2027-01-01 利用者の希望「運動の消費と収支」）。
 *
 * - フィットボクシング：記録した消費 kcal（ゲームの表示）があればそれ。無ければ時間から推定
 * - ストレッチ：時間から推定
 * - ジム：記録したセット数 × 約3分（休憩込み）を筋トレとして推定。1セットでもあれば、往復40分の歩きも足す
 *
 * 推定は METs × 体重 × 時間。ただし安静の分（1 MET）は目標カロリー（基礎代謝 × 活動量）に入っているので、
 * 二重に数えないよう (METs − 1) で計算する。METs は「身体活動のメッツ表」の一般的な値
 */
const MET = {
  boxing: 5.5, // エクササイズゲーム（ボクシング）、中くらいの強さ
  stretch: 2.3, // ストレッチ
  strength: 3.5, // 筋トレ（マシン・ダンベル、中くらい）
  walk: 3.5, // 歩く（時速4.5km 程度）
};
const SET_MINUTES = 3;
const GYM_WALK_MINUTES = 40;

export type BurnPart = { label: string; kcal: number; estimated: boolean };

const net = (met: number, kg: number, minutes: number) => Math.round((met - 1) * kg * (minutes / 60));

/** 最新の体重。無ければ 70kg として計算し、weightKnown=false */
export async function latestWeight(db: SQLiteDatabase): Promise<{ kg: number; known: boolean }> {
  const row = await db.getFirstAsync<{ weight: number }>(
    'SELECT weight FROM body_logs WHERE weight IS NOT NULL ORDER BY date DESC LIMIT 1'
  );
  return row ? { kg: row.weight, known: true } : { kg: 70, known: false };
}

export async function exerciseBurn(
  db: SQLiteDatabase,
  date: string
): Promise<{ total: number; parts: BurnPart[]; weightKnown: boolean }> {
  const { kg, known } = await latestWeight(db);
  const parts: BurnPart[] = [];

  // 予定の項目ごとの記録（時間・消費 kcal）
  const logs = await db.getAllAsync<{ kind: string; minutes: number | null; kcal: number | null }>(
    'SELECT kind, minutes, kcal FROM activity_logs WHERE date = ?',
    [date]
  );
  for (const l of logs) {
    const a = activityOf(l.kind);
    if (a.recorder.kind !== 'session') continue;
    if (l.kcal != null) {
      parts.push({ label: a.label, kcal: Math.round(l.kcal), estimated: false });
    } else if (l.minutes) {
      const met = a.recorder.kcal ? MET.boxing : MET.stretch;
      parts.push({ label: a.label, kcal: net(met, kg, l.minutes), estimated: true });
    }
  }

  // 筋トレのセット数
  const sets = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM workout_logs WHERE date = ?', [date]);
  const n = sets?.n ?? 0;
  if (n > 0) {
    parts.push({ label: `筋トレ ${n}セット`, kcal: net(MET.strength, kg, n * SET_MINUTES), estimated: true });
    parts.push({ label: 'ジムへの往復', kcal: net(MET.walk, kg, GYM_WALK_MINUTES), estimated: true });
  }

  return { total: parts.reduce((a, p) => a + p.kcal, 0), parts, weightKnown: known };
}
