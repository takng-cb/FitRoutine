import { colors } from '../constants/theme';
import type { ItemKind } from '../types';
import type { Activity, Domain, DomainId } from './types';

export const DOMAINS: Domain[] = [
  { id: 'fitness', label: 'フィットネス' },
  { id: 'lifelog', label: 'ライフログ' },
  { id: 'routine', label: '生活' },
];

/**
 * 予定に並ぶ活動。キーは plan_items.kind に保存される値なので、
 * 既存のキーは変えないこと（変えるとマイグレーションが要る）。
 *
 * ItemKind を1つ足したら、ここに宣言がないと型チェックで落ちる。
 *
 * 現時点で画面が実装しているのは recorder の check と sets だけ。
 * tally / guide / trend の line・volume は宣言のみで、画面はまだ無い
 * （CLAUDE.md「未実装」）。未実装の recorder は完了チェックとして振る舞う。
 */
export const PLAN_ACTIVITIES = {
  routine: {
    id: 'routine',
    domain: 'routine',
    label: '朝のルーティン',
    plan: { schedulable: true, color: colors.textDim },
    recorder: { kind: 'check' },
    guide: { kind: 'none' },
    trend: { kind: 'countdown' },
  },
  plan: {
    id: 'plan',
    domain: 'routine',
    label: '翌日の予定決め',
    plan: { schedulable: true, color: colors.warn },
    recorder: { kind: 'check' },
    guide: { kind: 'none' },
    trend: { kind: 'countdown' },
  },
  fitbox: {
    id: 'fitbox',
    domain: 'fitness',
    label: 'フィットボクシング',
    plan: { schedulable: true, color: colors.fitbox, action: '記録する →' },
    // やった時間と、ゲームの終わりに出る消費 kcal（2027-01-01 利用者の希望）
    recorder: { kind: 'session', kcal: true },
    // ゲーム側が動きを見せるので、アプリでは出さない
    guide: { kind: 'none' },
    trend: { kind: 'countdown' },
  },
  gym: {
    id: 'gym',
    domain: 'fitness',
    label: 'ジム',
    plan: { schedulable: true, color: colors.gym, action: '記録する →' },
    recorder: { kind: 'sets' },
    guide: { kind: 'form' },
    trend: { kind: 'volume' },
  },
  stretch: {
    id: 'stretch',
    domain: 'fitness',
    label: 'ストレッチ',
    plan: { schedulable: true, color: colors.accent, action: '記録する →' },
    recorder: { kind: 'session' },
    // 種目ごとの秒数で進むタイマー（2027-01-01 利用者の希望。src/domain/stretches.ts）
    guide: { kind: 'timer' },
    trend: { kind: 'countdown' },
  },
  kegel: {
    id: 'kegel',
    domain: 'fitness',
    label: 'ケーゲル',
    plan: { schedulable: true, color: colors.accent, action: '記録する →' },
    recorder: { kind: 'tally', unit: 'セット' },
    // 動きが外から見えないので、図ではなくテンポで誘導する
    guide: { kind: 'tempo' },
    trend: { kind: 'countdown' },
  },
  meal: {
    id: 'meal',
    domain: 'lifelog',
    label: '食事',
    // 予定に並べ、押すとその食事の記録画面が開く（2027-01-01 以前は記録タブからだけ入力していた）
    plan: { schedulable: true, color: colors.meal, action: '記録する →' },
    recorder: { kind: 'entries' },
    guide: { kind: 'none' },
    trend: { kind: 'none' },
  },
  weigh: {
    id: 'weigh',
    domain: 'lifelog',
    label: '体重を測る',
    // 朝の所作に入れ、押すと体重・体脂肪を入れる（2027-01-01 利用者の希望。以前は記録タブからだけ）
    plan: { schedulable: true, color: colors.textDim, action: '記録する →' },
    recorder: { kind: 'measure', unit: 'kg' },
    guide: { kind: 'none' },
    trend: { kind: 'line' },
  },
  other: {
    id: 'other',
    domain: 'routine',
    label: 'その他',
    plan: { schedulable: true, color: colors.textDim },
    recorder: { kind: 'check' },
    guide: { kind: 'none' },
    trend: { kind: 'none' },
  },
} satisfies Record<ItemKind, Activity>;

/**
 * 予定に載らず、記録だけする活動。
 * 保存先は今のテーブル（body_logs / meal_logs）のまま。汎用テーブルへの統合は、
 * measure の種類が3つ目まで増えたら検討する。
 */
export const LOG_ACTIVITIES = {
  weight: {
    id: 'weight',
    domain: 'lifelog',
    label: '体重',
    plan: { schedulable: false, color: colors.textDim },
    recorder: { kind: 'measure', unit: 'kg' },
    guide: { kind: 'none' },
    trend: { kind: 'line' },
  },
  bodyFat: {
    id: 'bodyFat',
    domain: 'lifelog',
    label: '体脂肪',
    plan: { schedulable: false, color: colors.textDim },
    recorder: { kind: 'measure', unit: '%' },
    guide: { kind: 'none' },
    trend: { kind: 'line' },
  },
} satisfies Record<string, Activity>;

export const ALL_ACTIVITIES: Activity[] = [
  ...Object.values(PLAN_ACTIVITIES),
  ...Object.values(LOG_ACTIVITIES),
];

/**
 * 予定に追加できる活動の一覧。追加画面の選択肢に使う。kind は plan_items.kind に入る値。
 * 並びは DOMAINS の順（フィットネスが先）。同じ領域の中は宣言順
 */
export const SCHEDULABLE_ACTIVITIES: { kind: ItemKind; activity: Activity }[] = (
  Object.entries(PLAN_ACTIVITIES) as [ItemKind, Activity][]
)
  .filter(([, a]) => a.plan.schedulable)
  .map(([kind, activity]) => ({ kind, activity }))
  .sort(
    (x, y) =>
      DOMAINS.findIndex((d) => d.id === x.activity.domain) -
      DOMAINS.findIndex((d) => d.id === y.activity.domain)
  );

/** 予定項目の kind から活動を引く。未知の値は「その他」扱い */
export function activityOf(kind: string): Activity {
  return (PLAN_ACTIVITIES as Record<string, Activity>)[kind] ?? PLAN_ACTIVITIES.other;
}

export function activitiesIn(domain: DomainId): Activity[] {
  return ALL_ACTIVITIES.filter((a) => a.domain === domain);
}
