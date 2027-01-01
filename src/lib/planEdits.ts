import type { SQLiteDatabase } from 'expo-sqlite';
import type { PlanItem } from '../types';
import { cancelDay, rescheduleDay } from './notifications';
import { getPlanItems, isConfirmed } from './plans';

/**
 * 予定を編集（追加・削除・時刻変更）した後に呼ぶ。
 * 確定済みの日なら、その場で通知を貼り直す（確定は維持する）。
 * 未確定の日は通知を持たないので、何もしない。
 *
 * 以前は編集で画面だけ未確定に戻し、DB と予約済みの通知は古いまま残っていた。
 * 再確定を忘れると、消した項目の通知が届いていた。
 */
export async function refreshAfterEdit(db: SQLiteDatabase, date: string): Promise<PlanItem[]> {
  const list = await getPlanItems(db, date);
  if (await isConfirmed(db, date)) {
    await rescheduleDay(date, list);
  }
  return list;
}

/**
 * プリセットで丸ごと差し替えた後に呼ぶ。差し替えると未確定に戻る（applyPreset が DB を未確定にする）ので、
 * 古い項目の予約済み通知を取り消して「未確定＝通知なし」にそろえる。
 */
export async function clearAfterReplace(date: string): Promise<void> {
  await cancelDay(date);
}
