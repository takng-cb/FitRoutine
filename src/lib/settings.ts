import { useFocusEffect } from 'expo-router';
import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { NUTRITION_TARGET } from '../types';
import { addDays } from './date';

/** 設定（settings テーブル、値は JSON）。無いキーは既定値 */
export async function getSetting<T>(db: SQLiteDatabase, key: string, fallback: T): Promise<T> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  if (!row) return fallback;
  try {
    return { ...fallback, ...JSON.parse(row.value) } as T;
  } catch {
    return fallback;
  }
}

export async function setSetting(db: SQLiteDatabase, key: string, value: unknown): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)]
  );
}

// ---- 目標カロリー ----

export type NutritionTarget = {
  kcalMin: number;
  kcalMax: number;
  proteinMin: number;
  proteinMax: number;
  fatMin: number;
  fatMax: number;
  carbsMin: number;
  carbsMax: number;
};

/** 既定の目標。最初の要件の値（src/types.ts の NUTRITION_TARGET） */
export const DEFAULT_TARGET: NutritionTarget = { ...NUTRITION_TARGET };

export const getTarget = (db: SQLiteDatabase) => getSetting<NutritionTarget>(db, 'nutrition_target', DEFAULT_TARGET);
export const setTarget = (db: SQLiteDatabase, t: NutritionTarget) => setSetting(db, 'nutrition_target', t);

/** 画面で使う今の目標。画面に戻るたびに読み直す（設定を変えて戻ったときに反映するため） */
export function useNutritionTarget(): NutritionTarget {
  const db = useSQLiteContext();
  const [t, setT] = useState<NutritionTarget>(DEFAULT_TARGET);
  useFocusEffect(
    useCallback(() => {
      getTarget(db).then(setT);
    }, [db])
  );
  return t;
}

// ---- 体の情報と、目標の計算 ----

export type Sex = 'male' | 'female';
export type Activity = 'desk' | 'light' | 'moderate';
export type Goal = 'lose' | 'keep' | 'gain';

export type Profile = {
  heightCm: number | null;
  age: number | null;
  sex: Sex;
  activity: Activity;
  goal: Goal;
};

export const DEFAULT_PROFILE: Profile = { heightCm: null, age: null, sex: 'male', activity: 'desk', goal: 'lose' };

export const getProfile = (db: SQLiteDatabase) => getSetting<Profile>(db, 'profile', DEFAULT_PROFILE);
export const setProfile = (db: SQLiteDatabase, p: Profile) => setSetting(db, 'profile', p);

/** 活動量の係数（基礎代謝に掛けて1日の消費の目安にする。運動は別に記録するので、ふだんの生活の分だけ） */
export const ACTIVITY: Record<Activity, { label: string; factor: number; note: string }> = {
  desk: { label: 'ほぼ座り仕事', factor: 1.2, note: '在宅のデスクワーク中心' },
  light: { label: '少し動く', factor: 1.375, note: '通勤や家事で歩く' },
  moderate: { label: 'よく動く', factor: 1.55, note: '立ち仕事・外回り' },
};

export const GOAL: Record<Goal, { label: string; diff: number }> = {
  lose: { label: '減らす', diff: -500 },
  keep: { label: '保つ', diff: 0 },
  gain: { label: '増やす', diff: 300 },
};

/**
 * 基礎代謝（Mifflin-St Jeor の式）。男性 10×体重 + 6.25×身長 − 5×年齢 + 5、女性は最後が −161。
 * 体重 kg・身長 cm・年齢。どれかが無ければ null
 */
export function bmrOf(weightKg: number | null, p: Profile): number | null {
  if (!weightKg || !p.heightCm || !p.age) return null;
  return Math.round(10 * weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161));
}

export type BmrDetail = { kcal: number; method: 'katch' | 'mifflin' };

/**
 * 基礎代謝の計算の選び方（2027-01-02 利用者の希望「体脂肪率も計算式に入れてほしい」）。
 * 体脂肪率があれば Katch-McArdle の式（370 + 21.6 × 除脂肪体重 kg）。筋肉の多い・少ないでずれにくい。
 * 無ければ Mifflin-St Jeor（身長・年齢・性別が要る）
 */
export function bmrDetailOf(weightKg: number | null, p: Profile, bodyFatPct: number | null): BmrDetail | null {
  if (weightKg && bodyFatPct != null && bodyFatPct > 0 && bodyFatPct < 70) {
    const lbm = weightKg * (1 - bodyFatPct / 100);
    return { kcal: Math.round(370 + 21.6 * lbm), method: 'katch' };
  }
  const m = bmrOf(weightKg, p);
  return m == null ? null : { kcal: m, method: 'mifflin' };
}

/**
 * 体脂肪率の目安：最新の記録の日から7日間に入れた値の平均（家庭用の体組成計は日によって数%ぶれるため）。
 * 最新の記録が30日より前なら使わない（古い値で計算しないため）。無ければ null
 */
export async function recentBodyFat(db: SQLiteDatabase, todayKey: string): Promise<{ pct: number; date: string; days: number } | null> {
  const last = await db.getFirstAsync<{ date: string }>(
    'SELECT date FROM body_logs WHERE body_fat IS NOT NULL ORDER BY date DESC LIMIT 1'
  );
  if (!last || last.date < addDays(todayKey, -30)) return null;
  const row = await db.getFirstAsync<{ avg: number; n: number }>(
    'SELECT AVG(body_fat) AS avg, COUNT(*) AS n FROM body_logs WHERE body_fat IS NOT NULL AND date > ? AND date <= ?',
    [addDays(last.date, -7), last.date]
  );
  if (!row || row.avg == null) return null;
  return { pct: Math.round(row.avg * 10) / 10, date: last.date, days: row.n };
}

/**
 * 目標の案。1日の消費の目安（基礎代謝 × 活動量）に、目的の差（減らす −500 など）を足して kcal の中心にする（±50 の幅）。
 * ただし中心は基礎代謝より下げない。運動で使った分は別に記録して、その日の食べてよい量に足す（burn.ts）。
 * だから −500 は運動込みの収支の差になる（運動してもしなくても、消費 − 食べた量 ≒ 500）。
 * たんぱく質は体重 × 1.6〜2.0 g、脂質は kcal の 20〜25%、炭水化物は残り（1g＝たんぱく質4・脂質9・炭水化物4 kcal）
 */
export function suggestTarget(weightKg: number, bmr: number, p: Profile): NutritionTarget {
  // 減らすときも基礎代謝を下回らないようにする（下回る食事は続けにくく、体を壊しやすい）
  const center = Math.max(
    Math.round(bmr / 10) * 10,
    Math.round((bmr * ACTIVITY[p.activity].factor + GOAL[p.goal].diff) / 10) * 10
  );
  const kcalMin = center - 50;
  const kcalMax = center + 50;
  const proteinMin = Math.round(weightKg * 1.6);
  const proteinMax = Math.round(weightKg * 2.0);
  const fatMin = Math.round((kcalMin * 0.2) / 9);
  const fatMax = Math.round((kcalMax * 0.25) / 9);
  const carbsMin = Math.max(0, Math.round((kcalMin - proteinMax * 4 - fatMax * 9) / 4));
  const carbsMax = Math.max(0, Math.round((kcalMax - proteinMin * 4 - fatMin * 9) / 4));
  return { kcalMin, kcalMax, proteinMin, proteinMax, fatMin, fatMax, carbsMin, carbsMax };
}

// ---- Gem ----

/** 食事の写真を送る Gem の URL（Gem を「共有」したときのリンク）。食事の画面の「Gem を開く」で使う */
export const getGemUrl = async (db: SQLiteDatabase) => (await getSetting(db, 'gem', { url: '' })).url;
export const setGemUrl = (db: SQLiteDatabase, url: string) => setSetting(db, 'gem', { url });
