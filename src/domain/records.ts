import type { Href } from 'expo-router';
import type { PlanItem } from '../types';
import { activityOf } from './activities';

/**
 * 予定の項目を押したときに開く記録画面。活動の宣言の recorder から決める（画面に kind の分岐を書かない）。
 * 記録画面を持たない活動（check）は undefined。その項目は完了チェックだけで記録する
 *
 * 2027-01-01 利用者の指摘「ログとしても使うなら、今日のスケジュールの各項目を押したら記録できるべき」
 */
export function recordRouteOf(item: PlanItem, date: string): Href | undefined {
  const activity = activityOf(item.kind);
  // やり方の提示を持つ活動は、その画面から始めて、終わったら記録する（ストレッチのタイマー）
  if (activity.guide.kind === 'timer') return { pathname: '/stretch/[id]', params: { id: String(item.id) } };
  // テンポ誘導（ケーゲル）
  if (activity.guide.kind === 'tempo') return { pathname: '/kegel/[id]', params: { id: String(item.id) } };
  switch (activity.recorder.kind) {
    case 'sets':
      // どのテンプレートをやるかは画面が決める（その日の記録、無ければ回す順番の次）
      return { pathname: '/workout/[date]', params: { date } };
    case 'entries':
      return { pathname: '/meal/[date]', params: { date, slot: item.mealSlot ?? 'snack' } };
    case 'session':
    case 'tally':
    case 'measure':
      // やった時間・消費 kcal・セット数（フィットボクシング、ストレッチ、ケーゲル）
      return { pathname: '/record/[id]', params: { id: String(item.id) } };
    default:
      return undefined;
  }
}
