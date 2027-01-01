import type { SQLiteDatabase } from 'expo-sqlite';

type Seed = {
  name: string;
  workoutDay: 'push' | 'pull' | 'legs';
  muscle: string;
  step: number;
  perHand: boolean;
};

/**
 * 種目マスタ。position は配列順。
 * step はジムの刻み幅（マシン5kg、ダンベル1〜2.5kg）。
 * perHand はダンベル片手あたりの重量で記録する種目。
 */
const EXERCISES: Seed[] = [
  // Push
  { name: 'チェストプレス', workoutDay: 'push', muscle: '大胸筋', step: 5, perHand: false },
  { name: 'ショルダープレス', workoutDay: 'push', muscle: '三角筋前部', step: 5, perHand: false },
  { name: 'ペックフライ', workoutDay: 'push', muscle: '大胸筋内側', step: 5, perHand: false },
  { name: 'リアデルト', workoutDay: 'push', muscle: '三角筋後部', step: 5, perHand: false },
  { name: 'インクラインダンベルプレス', workoutDay: 'push', muscle: '大胸筋上部', step: 2.5, perHand: true },
  { name: 'ダンベルプルオーバー', workoutDay: 'push', muscle: '大胸筋・前鋸筋', step: 1, perHand: false },
  { name: 'サイドレイズ', workoutDay: 'push', muscle: '三角筋中部', step: 1, perHand: true },
  { name: 'ダンベルフレンチプレス', workoutDay: 'push', muscle: '上腕三頭筋', step: 1, perHand: false },

  // Pull
  { name: 'ラットプルダウン', workoutDay: 'pull', muscle: '広背筋', step: 5, perHand: false },
  { name: 'プーリーロー', workoutDay: 'pull', muscle: '背中中部', step: 5, perHand: false },
  { name: 'ナローラットプルダウン', workoutDay: 'pull', muscle: '広背筋下部', step: 5, perHand: false },
  { name: 'リアデルト（Pull）', workoutDay: 'pull', muscle: '三角筋後部', step: 5, perHand: false },
  { name: 'ダンベルワンハンドロウ', workoutDay: 'pull', muscle: '広背筋', step: 2.5, perHand: true },
  { name: 'ダンベルカール', workoutDay: 'pull', muscle: '上腕二頭筋', step: 1, perHand: true },
  { name: 'ハンマーカール', workoutDay: 'pull', muscle: '上腕二頭筋・前腕', step: 1, perHand: true },

  // Legs
  { name: 'レッグプレス', workoutDay: 'legs', muscle: '大腿四頭筋・臀筋', step: 5, perHand: false },
  { name: 'レッグカール', workoutDay: 'legs', muscle: 'ハムストリング', step: 5, perHand: false },
  { name: 'レッグエクステンション', workoutDay: 'legs', muscle: '大腿四頭筋', step: 5, perHand: false },
  { name: 'アダクター', workoutDay: 'legs', muscle: '内転筋', step: 5, perHand: false },
  { name: 'アブダクション', workoutDay: 'legs', muscle: '中臀筋', step: 5, perHand: false },
  { name: 'アブドミナル', workoutDay: 'legs', muscle: '腹直筋', step: 5, perHand: false },
];

/** 直近の実績。初回から「前回値」が表示されるように入れておく */
const PAST_LOGS: { date: string; sets: [string, number, number][] }[] = [
  {
    date: '2026-11-30',
    sets: [
      ['チェストプレス', 55, 10],
      ['チェストプレス', 55, 10],
      ['チェストプレス', 55, 10],
      ['ショルダープレス', 40, 10],
      ['ショルダープレス', 35, 10],
      ['ショルダープレス', 35, 10],
      ['リアデルト', 25, 10],
      ['リアデルト', 25, 10],
      ['リアデルト', 25, 10],
      ['インクラインダンベルプレス', 12.5, 12],
      ['インクラインダンベルプレス', 12.5, 12],
      ['インクラインダンベルプレス', 12.5, 12],
      ['ダンベルプルオーバー', 15, 10],
      ['ダンベルプルオーバー', 15, 10],
      ['ダンベルプルオーバー', 15, 10],
      ['サイドレイズ', 7, 10],
      ['サイドレイズ', 7, 10],
      ['サイドレイズ', 7, 10],
      ['ダンベルフレンチプレス', 15, 10],
      ['ダンベルフレンチプレス', 15, 10],
      ['ダンベルフレンチプレス', 15, 10],
    ],
  },
  {
    date: '2026-12-08',
    sets: [
      ['ラットプルダウン', 55, 10],
      ['ラットプルダウン', 55, 10],
      ['ラットプルダウン', 55, 10],
      ['プーリーロー', 55, 10],
      ['プーリーロー', 55, 10],
      ['プーリーロー', 55, 10],
      ['ナローラットプルダウン', 45, 10],
      ['ナローラットプルダウン', 45, 10],
      ['ナローラットプルダウン', 45, 10],
      ['リアデルト（Pull）', 30, 10],
      ['リアデルト（Pull）', 30, 10],
      ['リアデルト（Pull）', 30, 10],
      ['アブドミナル', 45, 10],
      ['アブドミナル', 45, 10],
      ['アブドミナル', 45, 10],
      ['レッグプレス', 120, 10],
      ['レッグプレス', 120, 10],
      ['レッグプレス', 120, 10],
    ],
  },
  {
    date: '2026-10-25',
    sets: [
      ['ダンベルワンハンドロウ', 17.5, 12],
      ['ダンベルワンハンドロウ', 17.5, 12],
      ['ダンベルワンハンドロウ', 17.5, 12],
      ['ダンベルカール', 8, 10],
      ['ダンベルカール', 8, 10],
      ['ダンベルカール', 8, 10],
      ['ハンマーカール', 8, 10],
      ['ハンマーカール', 8, 10],
      ['ハンマーカール', 8, 10],
    ],
  },
  {
    date: '2026-08-25',
    sets: [
      ['レッグカール', 50, 10],
      ['レッグカール', 50, 10],
      ['レッグカール', 50, 10],
      ['レッグエクステンション', 70, 10],
      ['アダクター', 50, 10],
      ['アダクター', 50, 10],
      ['アダクター', 50, 10],
      ['アブダクション', 60, 10],
    ],
  },
];

/** よく食べるものの初期登録 */
const MY_FOODS: [string, number, number, number, number][] = [
  // 名前, kcal, たんぱく質g, 脂質g, 炭水化物g（炭水化物は一般的な値の目安）
  ['サラダチキン 1個', 62, 11.5, 1.7, 0.5],
  ['納豆 1パック', 100, 8, 5, 5.5],
  ['豆腐 半丁(150g)', 80, 7, 4.5, 2.5],
  ['ご飯 150g', 234, 3.8, 0.5, 55.7],
  ['ご飯 200g', 312, 5, 0.7, 74.2],
  ['卵 1個', 80, 6, 5, 0.2],
  ['ピザトースト(6枚切り)', 230, 10, 8.5, 28],
  ['プロテイン 1杯', 120, 22, 1.5, 3],
  ['鶏むね肉 100g', 110, 23, 1.5, 0],
  ['春雨スープ', 85, 1.5, 1, 17],
];

export async function seedIfEmpty(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM exercises');
  if (row && row.c > 0) return;

  await db.withTransactionAsync(async () => {
    for (let i = 0; i < EXERCISES.length; i++) {
      const e = EXERCISES[i];
      await db.runAsync(
        `INSERT INTO exercises (name, workout_day, muscle, step, per_hand, position)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [e.name, e.workoutDay, e.muscle, e.step, e.perHand ? 1 : 0, i]
      );
    }

    for (const day of PAST_LOGS) {
      const counter: Record<string, number> = {};
      for (const [name, weight, reps] of day.sets) {
        counter[name] = (counter[name] ?? 0) + 1;
        await db.runAsync(
          `INSERT INTO workout_logs (date, exercise_id, set_no, weight, reps)
           SELECT ?, id, ?, ?, ? FROM exercises WHERE name = ?`,
          [day.date, counter[name], weight, reps, name]
        );
      }
    }

    for (const [name, kcal, protein, fat, carbs] of MY_FOODS) {
      await db.runAsync(
        `INSERT OR IGNORE INTO my_foods (name, kcal, protein, fat, carbs) VALUES (?, ?, ?, ?, ?)`,
        [name, kcal, protein, fat, carbs]
      );
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO body_logs (date, weight, body_fat) VALUES (?, ?, ?)`,
      ['2026-10-26', 72.95, 21.5]
    );
  });
}
