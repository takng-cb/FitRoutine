/**
 * アプリの語彙。CLAUDE.md「設計の考え方」と対応する。
 *
 *   Domain（領域）
 *    └ Activity（活動）
 *        ├ Plan      予定への出方
 *        ├ Recorder  記録の入れ方
 *        ├ Guide     やり方の提示
 *        └ Trend     推移の見せ方
 *
 * Domain は滅多に増えない。増えるのは Activity。
 * 新しい活動は、既存の部品の組み合わせで宣言できるようにする。
 */

/** 領域。仕事（work）は何を測るか決まるまで保留 */
export type DomainId = 'fitness' | 'lifelog' | 'routine';

export interface Domain {
  id: DomainId;
  label: string;
}

/**
 * 記録の入れ方。
 * - check   完了だけ（カーテンを開ける）
 * - session やった時間と、あれば消費 kcal（フィットボクシング、ストレッチ）
 * - tally   回数・セット数だけ（ケーゲル 3セット）
 * - sets    重量×回数の列（筋トレ）
 * - measure 1日に1つの数値（体重、体脂肪、走行距離、スコア）
 * - entries 1日に複数足す（食事）
 */
export type RecorderKind = 'check' | 'session' | 'tally' | 'sets' | 'measure' | 'entries';

/**
 * やり方の提示。
 * - form  フォーム図（動きをループ表示）
 * - tempo テンポ誘導（締める/緩める。ケーゲル）
 * - timer 種目ごとの秒数で進むタイマー（ストレッチ）
 * - none  なし（ランニング、ゴルフ、生活の所作）
 */
export type GuideKind = 'form' | 'tempo' | 'timer' | 'none';

/**
 * 推移の見せ方。
 * - countdown 習慣化カウントダウン（やった日だけ減る「あと◯回」。src/lib/habit.ts）
 * - line      折れ線（＋7日移動平均）
 * - volume    総重量・推定1RM
 * - none      なし
 */
export type TrendKind = 'countdown' | 'line' | 'volume' | 'none';

export interface PlanSpec {
  /** 予定に並べられるか。false はライフログなど、予定に載らず記録だけするもの */
  schedulable: boolean;
  /** 予定の行の左端の色 */
  color: string;
  /** 行の右端に出す導線の文言（「記録する →」など） */
  action?: string;
}

export interface RecorderSpec {
  kind: RecorderKind;
  /** measure・tally の単位（kg、セット） */
  unit?: string;
  /** session で消費 kcal も記録するか（ゲームなど、kcal が表示されるもの） */
  kcal?: boolean;
}

export interface GuideSpec {
  kind: GuideKind;
}

export interface TrendSpec {
  kind: TrendKind;
}

export interface Activity {
  id: string;
  domain: DomainId;
  label: string;
  plan: PlanSpec;
  recorder: RecorderSpec;
  guide: GuideSpec;
  trend: TrendSpec;
}
