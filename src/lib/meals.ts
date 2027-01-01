import type { SQLiteDatabase } from 'expo-sqlite';
import type { MealSlot } from '../types';

/** 食事の区分の表示名。並びは1日の順 */
export const MEAL_SLOTS: { id: MealSlot; label: string }[] = [
  { id: 'breakfast', label: '朝食' },
  { id: 'lunch', label: '昼食' },
  { id: 'dinner', label: '夕食' },
  { id: 'snack', label: '間食' },
];

export function slotLabel(slot: string): string {
  return MEAL_SLOTS.find((s) => s.id === slot)?.label ?? '間食';
}

export type MealEntry = {
  id: number;
  slot: MealSlot;
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  /** 炭水化物 g。null＝不明（以前の記録など） */
  carbs: number | null;
};

export type Food = { id: number; name: string; kcal: number; protein: number; fat: number; carbs: number | null };

/** 記録する1品（保存前） */
export type MealDraft = {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number | null;
  source?: string;
};

export async function getMeals(db: SQLiteDatabase, date: string): Promise<MealEntry[]> {
  return db.getAllAsync<MealEntry>(
    'SELECT id, slot, name, kcal, protein, fat, carbs FROM meal_logs WHERE date = ? ORDER BY id',
    [date]
  );
}

export async function getFoods(db: SQLiteDatabase, limit = 24): Promise<Food[]> {
  return db.getAllAsync<Food>(
    'SELECT id, name, kcal, protein, fat, carbs FROM my_foods ORDER BY use_count DESC, id LIMIT ?',
    [limit]
  );
}

/**
 * よく食べるものを、その区分（朝食など）でよく記録した順に並べる。同じ回数なら全体でよく使う順。
 * 画面案 v2：「朝食によく食べるもの」
 */
export async function getFoodsForSlot(db: SQLiteDatabase, slot: MealSlot, limit = 8): Promise<Food[]> {
  return db.getAllAsync<Food>(
    `SELECT f.id, f.name, f.kcal, f.protein, f.fat, f.carbs FROM my_foods f
     ORDER BY (SELECT COUNT(*) FROM meal_logs m WHERE m.name = f.name AND m.slot = ?) DESC,
              f.use_count DESC, f.id
     LIMIT ?`,
    [slot, limit]
  );
}

/** その日の食事の予定の項目（区分 → 項目の id）。記録したら予定を完了にするのに使う */
export async function mealItemIds(
  db: SQLiteDatabase,
  date: string
): Promise<Partial<Record<MealSlot, number>>> {
  const rows = await db.getAllAsync<{ id: number; meal_slot: MealSlot }>(
    "SELECT id, meal_slot FROM plan_items WHERE date = ? AND kind = 'meal' AND meal_slot IS NOT NULL ORDER BY position",
    [date]
  );
  const map: Partial<Record<MealSlot, number>> = {};
  for (const r of rows) map[r.meal_slot] ??= r.id;
  return map;
}

export async function addMeal(
  db: SQLiteDatabase,
  date: string,
  slot: MealSlot,
  d: MealDraft
): Promise<void> {
  await db.runAsync(
    'INSERT INTO meal_logs (date, slot, name, kcal, protein, fat, carbs) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [date, slot, d.name, d.kcal, d.protein, d.fat, d.carbs]
  );
}

/** よく食べるものから記録する。使った回数を数えて、よく使うものを先に並べる */
export async function addFromFood(
  db: SQLiteDatabase,
  date: string,
  slot: MealSlot,
  f: Food
): Promise<void> {
  await addMeal(db, date, slot, f);
  await db.runAsync('UPDATE my_foods SET use_count = use_count + 1 WHERE id = ?', [f.id]);
}

/** よく食べるものに登録する。同じ名前があれば値を上書きする */
export async function saveFood(db: SQLiteDatabase, d: MealDraft): Promise<void> {
  await db.runAsync(
    `INSERT INTO my_foods (name, kcal, protein, fat, carbs) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(name) DO UPDATE SET kcal = excluded.kcal, protein = excluded.protein, fat = excluded.fat,
       carbs = excluded.carbs`,
    [d.name, d.kcal, d.protein, d.fat, d.carbs]
  );
}

export async function removeMeal(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM meal_logs WHERE id = ?', [id]);
}

/** 合計。炭水化物が不明な品は carbs に足さず、carbsUnknown に数える */
export type Totals = { kcal: number; protein: number; fat: number; carbs: number; carbsUnknown: number };

export function totalOf(entries: { kcal: number; protein: number; fat: number; carbs?: number | null }[]): Totals {
  return entries.reduce<Totals>(
    (a, m) => ({
      kcal: a.kcal + m.kcal,
      protein: a.protein + m.protein,
      fat: a.fat + m.fat,
      carbs: a.carbs + (m.carbs ?? 0),
      carbsUnknown: a.carbsUnknown + (m.carbs == null ? 1 : 0),
    }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0, carbsUnknown: 0 }
  );
}

/**
 * Gemini の Gem に登録しておく質問文（2027-01-01 利用者と決定。API は使わず、答えを貼り付ける）。
 * 答えの形は parseGemAnswer と対応させること
 */
export const GEM_PROMPT = `あなたは食事の栄養を見積もるアシスタントです。
送られた写真や文章から、食べたものを1品ずつ見積もってください。

- 写真に栄養成分表示が写っていれば、その値を使い「表示」と書く
- チェーン店の公式の値が分かれば、その値を使い「公式」と書く
- それ以外は見た目と一般的な量から推定し「推定」と書く
- 量が分からないときは一般的な1人前で見積もる。添えられた一言（例：ご飯はお茶碗1杯）があれば従う
- 写真が無く文章だけでも、同じように見積もる

答えの最後に、必ず次の形で書いてください。目印の行（#FITROUTINE と #END）は変えないこと。
1行に1品、「品名と量 | kcal | たんぱく質g | 脂質g | 炭水化物g | 表示/公式/推定」。数字は単位を付けない。

#FITROUTINE
ご飯 お茶碗1杯 150g | 234 | 3.8 | 0.5 | 55.7 | 推定
#END`;

/**
 * Gem の答えから、目印の行に挟まれた部分を読む。目印が無ければ全体から「|」区切りの行を探す。
 * 列は「品名 | kcal | P | F | 炭水化物 | 根拠」。炭水化物の無い以前の形（5列目が根拠）も読む。
 * 全角の「｜」、数字の後ろの単位（kcal、g）、カンマ区切りの千の位にも対応する。読めない行は飛ばす
 */
export function parseGemAnswer(text: string): MealDraft[] {
  const normalized = text.replace(/｜/g, '|').replace(/\r/g, '');
  const start = normalized.indexOf('#FITROUTINE');
  let body = normalized;
  if (start >= 0) {
    const after = normalized.slice(start + '#FITROUTINE'.length);
    const end = after.indexOf('#END');
    body = end >= 0 ? after.slice(0, end) : after;
  }
  const num = (s: string | undefined): number | null => {
    if (s == null) return null;
    const m = s.replace(/,/g, '').replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).match(/-?\d+(\.\d+)?/);
    return m ? Number(m[0]) : null;
  };
  const out: MealDraft[] = [];
  for (const raw of body.split('\n')) {
    const line = raw.trim().replace(/^[-*・]\s*/, '').replace(/^\|/, '').replace(/\|$/, '');
    if (!line.includes('|')) continue;
    const cols = line.split('|').map((c) => c.trim());
    const name = cols[0];
    const kcal = num(cols[1]);
    if (!name || kcal == null || /^-+$/.test(name) || name === '品名') continue;
    // 5列目が数字なら炭水化物、文字なら以前の形の根拠
    const carbs = num(cols[4]);
    out.push({
      name,
      kcal,
      protein: num(cols[2]) ?? 0,
      fat: num(cols[3]) ?? 0,
      carbs,
      source: (carbs != null ? cols[5] : cols[4]) || undefined,
    });
  }
  return out;
}

// ---- よく食べるものの一覧と編集（2027-01-01 利用者の希望「登録や削除はどこから？一覧で見たい」） ----

export type FoodWithUse = Food & { useCount: number };

/** よく食べるものを全部。よく使う順 */
export async function listAllFoods(db: SQLiteDatabase): Promise<FoodWithUse[]> {
  return db.getAllAsync<FoodWithUse>(
    'SELECT id, name, kcal, protein, fat, carbs, use_count AS useCount FROM my_foods ORDER BY use_count DESC, name'
  );
}

/** 新しく登録する。同じ名前があれば false（上書きはしない） */
export async function createFood(db: SQLiteDatabase, d: MealDraft): Promise<boolean> {
  const dup = await db.getFirstAsync<{ id: number }>('SELECT id FROM my_foods WHERE name = ?', [d.name]);
  if (dup) return false;
  await db.runAsync('INSERT INTO my_foods (name, kcal, protein, fat, carbs) VALUES (?, ?, ?, ?, ?)', [
    d.name,
    d.kcal,
    d.protein,
    d.fat,
    d.carbs,
  ]);
  return true;
}

/** 直す。名前がほかの品と同じになるときは false */
export async function updateFood(db: SQLiteDatabase, id: number, d: MealDraft): Promise<boolean> {
  const dup = await db.getFirstAsync<{ id: number }>('SELECT id FROM my_foods WHERE name = ? AND id <> ?', [
    d.name,
    id,
  ]);
  if (dup) return false;
  await db.runAsync('UPDATE my_foods SET name = ?, kcal = ?, protein = ?, fat = ?, carbs = ? WHERE id = ?', [
    d.name,
    d.kcal,
    d.protein,
    d.fat,
    d.carbs,
    id,
  ]);
  return true;
}

/** 消す。これまでの食事の記録は、品名と数字を写して持っているので残る */
export async function deleteFood(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM my_foods WHERE id = ?', [id]);
}
