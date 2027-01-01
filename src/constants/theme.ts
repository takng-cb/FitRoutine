/**
 * 見た目の土台（2027-01-01 画面案 v2 に合わせて整理）。
 * 色の役割：食事＝meal（黄）、筋トレ＝gym（紫）、完了＝done（緑）、操作・選択＝accent（青）。
 * 文字は text（本文）、textDim（補足。暗い地で 4.5:1 以上）、muted（さらに控えめ。飾りと消した項目だけ）
 */
export const colors = {
  bg: '#0f1115',
  card: '#181b21',
  cardAlt: '#22262e',
  border: '#2b303a',
  text: '#f2f4f8',
  textDim: '#a3acba',
  muted: '#7d8695',
  accent: '#4f8cff',
  done: '#34c77b',
  warn: '#f5a524',
  meal: '#f5a524',
  gym: '#9b7bff',
  fitbox: '#22b8cf',
  miss: '#f08c4a',
  tabBar: '#14171c',
} as const;

/** 色に透明度を足す（#rrggbb + 2桁）。薄い背景の帯やバッジに使う */
export function tint(hex: string, alpha: number): string {
  const a = Math.round(Math.min(Math.max(alpha, 0), 1) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}

// 活動ごとの色は src/domain/activities.ts の plan.color に移した

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 14, lg: 18 } as const;

/** 文字の大きさ。画面の見出し・数字・本文・補足 */
export const font = {
  title: 30,
  figure: 24,
  body: 15,
  small: 13,
  tiny: 12,
} as const;
