/** 予定項目の種別 */
export type ItemKind =
  | 'routine' // 朝のルーティン（カーテン、水、着替えなど）
  | 'fitbox' // フィットボクシング
  | 'gym' // ジム
  | 'stretch' // ストレッチ
  | 'kegel' // ケーゲル
  | 'plan' // 翌日の予定決め
  | 'meal' // 食事（朝食・昼食・夕食・間食。押すとその食事の記録画面）
  | 'weigh' // 体重を測る（押すと体重・体脂肪の入力）
  | 'other';

/** ジムの分割 */
export type WorkoutDay = 'push' | 'pull' | 'legs';

/** 食事の区分 */
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** 曜日テンプレートやプリセットが持つ1項目 */
export interface TemplateItem {
  /** "07:45" 形式。プリセットによっては未指定（休日など） */
  time: string | null;
  kind: ItemKind;
  label: string;
  /** ジム項目のみ */
  workoutDay?: WorkoutDay;
  /** 食事項目のみ */
  mealSlot?: MealSlot;
  /** 通知を出すか */
  notify: boolean;
}

/** 曜日別テンプレート。dow は 0=日曜 */
export interface Template {
  dow: number;
  items: TemplateItem[];
}

/** 差し替え用プリセット */
export interface Preset {
  id: string;
  name: string;
  items: TemplateItem[];
}

/** 日次プラン（daily_plans） */
export interface DailyPlan {
  /** "2026-12-23" */
  date: string;
  presetId: string | null;
  confirmed: boolean;
}

/** 日次プランの1項目（plan_items） */
export interface PlanItem {
  id: number;
  date: string;
  time: string | null;
  kind: ItemKind;
  label: string;
  workoutDay: WorkoutDay | null;
  /** 食事項目のみ */
  mealSlot: MealSlot | null;
  notify: boolean;
  done: boolean;
  doneAt: string | null;
  /** 並び順 */
  position: number;
}

/** 種目マスタ（exercises） */
export interface Exercise {
  id: number;
  name: string;
  workoutDay: WorkoutDay;
  /** 部位。表示用 */
  muscle: string;
  /** 重量の刻み（kg）。マシンは5、ダンベルは1〜2.5 */
  step: number;
  /** 1=ダンベルなど片手重量、0=総重量 */
  perHand: boolean;
  /** メニュー内の推奨順。小さいほど先 */
  position: number;
  archived: boolean;
}

/** 筋トレ記録1セット（workout_logs） */
export interface WorkoutLog {
  id: number;
  date: string;
  exerciseId: number;
  setNo: number;
  weight: number;
  reps: number;
}

/** 体重・体脂肪（body_logs） */
export interface BodyLog {
  date: string;
  weight: number | null;
  bodyFat: number | null;
}

/** 食事記録（meal_logs） */
export interface MealLog {
  id: number;
  date: string;
  slot: MealSlot;
  name: string;
  kcal: number;
  protein: number;
  fat: number;
}

/** よく食べるものの登録（my_foods） */
export interface MyFood {
  id: number;
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  /** よく使う順に並べるための使用回数 */
  useCount: number;
}

/** 1日の栄養目標 */
export const NUTRITION_TARGET = {
  kcalMin: 1950,
  kcalMax: 2050,
  proteinMin: 110,
  proteinMax: 130,
  /**
   * 炭水化物は、kcal・たんぱく質・脂質の目標の残りから計算した値（1g＝4kcal）。
   * 下限 (1950 − 130×4 − 50×9) ÷ 4 ≒ 245、上限 (2050 − 110×4 − 45×9) ÷ 4 ≒ 300
   */
  carbsMin: 245,
  carbsMax: 300,
  fatMin: 45,
  fatMax: 50,
} as const;
