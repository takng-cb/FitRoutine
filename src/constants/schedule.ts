import type { Preset, Template, TemplateItem } from '../types';

/** 起床から運動までの朝ルーティン。ジム日・オフ日で共通 */
const MORNING: TemplateItem[] = [
  { time: '07:31', kind: 'routine', label: 'カーテンを開ける', notify: true },
  { time: '07:33', kind: 'routine', label: '水を飲む', notify: true },
  // 押すと体重・体脂肪を入れる。通知は増やさない（2027-01-01）
  { time: '07:35', kind: 'weigh', label: '体重を測る', notify: false },
  { time: '07:40', kind: 'routine', label: '着替える', notify: true },
];

/** 夜の共通項目。通知は既定でオフ（2027-01-01 利用者の判断。各行のベルでその日だけオンにできる） */
const NIGHT: TemplateItem[] = [
  { time: '22:00', kind: 'stretch', label: 'ストレッチ 5分', notify: false },
  { time: '22:10', kind: 'kegel', label: 'ケーゲル 3セット', notify: false },
  { time: '23:00', kind: 'plan', label: '明日の予定を決める', notify: false },
];

/**
 * 食事。押すとその食事の記録画面が開く（2027-01-01 利用者の指摘で予定の項目にした）。通知はなし。
 * 朝はフィットボクシングの後、昼は昼休み。夕食はジムの日は帰宅後（20:05 出発＋往復40分＋トレーニング）
 */
const meals = (dinner: string): TemplateItem[] => [
  { time: '08:20', kind: 'meal', label: '朝食', mealSlot: 'breakfast', notify: false },
  { time: '12:00', kind: 'meal', label: '昼食', mealSlot: 'lunch', notify: false },
  { time: dinner, kind: 'meal', label: '夕食', mealSlot: 'dinner', notify: false },
];
const MEALS = meals('20:15');
const MEALS_GYM = meals('21:30');

const fitbox = (minutes: number): TemplateItem => ({
  time: '07:45',
  kind: 'fitbox',
  label: `フィットボクシング ${minutes}分`,
  notify: true,
});

/**
 * ジム。何をやるかはトレーニングのテンプレートを順番に回して決める（2027-01-01 利用者の希望）ので、
 * 予定には曜日ごとの分割を書かない。ジムに行く曜日（月・水・金）だけをここで決める
 */
const gym = (): TemplateItem => ({
  time: '20:05',
  kind: 'gym',
  label: 'ジム',
  notify: true,
});

/**
 * 曜日別テンプレート。dow は 0=日曜。
 * 月水金が終業後ジム、土は予備日、日は完全休養。
 */
export const TEMPLATES: Template[] = [
  { dow: 0, items: [...MORNING, fitbox(30), ...MEALS, ...NIGHT] }, // 日: 完全休養
  { dow: 1, items: [...MORNING, fitbox(10), gym(), ...MEALS_GYM, ...NIGHT] },
  { dow: 2, items: [...MORNING, fitbox(30), ...MEALS, ...NIGHT] },
  { dow: 3, items: [...MORNING, fitbox(10), gym(), ...MEALS_GYM, ...NIGHT] },
  { dow: 4, items: [...MORNING, fitbox(30), ...MEALS, ...NIGHT] },
  { dow: 5, items: [...MORNING, fitbox(10), gym(), ...MEALS_GYM, ...NIGHT] },
  {
    dow: 6, // 土: 予備日。平日に飛んだ分を回収する
    items: [
      ...MORNING,
      fitbox(30),
      { time: null, kind: 'gym', label: 'ジム（予備枠・任意）', notify: false },
      ...MEALS,
      ...NIGHT,
    ],
  },
];

/** 差し替え用プリセット */
export const PRESETS: Preset[] = [
  {
    id: 'normal',
    name: '通常（平日）',
    items: [], // 空＝曜日テンプレートをそのまま使う
  },
  {
    id: 'trip',
    name: '出張',
    items: [...MORNING, ...MEALS, ...NIGHT],
  },
  {
    id: 'rest',
    name: '休息日',
    items: [
      ...MEALS,
      { time: '22:00', kind: 'stretch', label: 'ストレッチ 5分', notify: false },
      { time: '22:10', kind: 'kegel', label: 'ケーゲル 3セット', notify: false },
      { time: '23:00', kind: 'plan', label: '明日の予定を決める', notify: false },
    ],
  },
  {
    id: 'holiday',
    name: '休日',
    items: [
      ...MORNING,
      { time: '07:45', kind: 'fitbox', label: 'フィットボクシング 30分', notify: true },
      { time: null, kind: 'gym', label: 'ジム（時間は任意）', notify: false },
      ...MEALS,
      ...NIGHT,
    ],
  },
];

export const PRESET_BY_ID = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
