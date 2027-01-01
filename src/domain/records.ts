import type { Href } from 'expo-router';
import type { PlanItem } from '../types';
import { activityOf } from './activities';

/**
 * 予定の項目を押したときに開く記録画面。活動の宣言の recorder から決める（画面に kind の分岐を書かない）。
 * 記録画面を持たない活動（check など）は undefined。その項目は完了チェックだけで記録する
 *
 * 2027-01-01 利用者の指摘「ログとしても使うなら、今日のスケジュールの各項目を押したら記録できるべき」
 */
export function recordRouteOf(item: PlanItem, date: string): Href | undefined {
  switch (activityOf(item.kind).recorder.kind) {
    case 'sets':
      return { pathname: '/workout/[date]', params: { date, day: item.workoutDay ?? 'push' } };
    case 'entries':
      return {
        pathname: '/meal/[date]',
        params: { date, slot: item.mealSlot ?? 'snack', itemId: String(item.id) },
      };
    default:
      return undefined;
  }
}
