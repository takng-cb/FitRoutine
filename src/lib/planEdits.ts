import type { SQLiteDatabase } from 'expo-sqlite';
import type { PlanItem } from '../types';
import { addDays } from './date';
import { cancelDay, rescheduleDay } from './notifications';
import { confirmPlan, getPlanItems, isConfirmed, streakEndingAt, unconfirmPlan } from './plans';

/**
 * 予定を編集（追加・削除・時刻変更）した後に呼ぶ。
 * 確定済みの日なら未確定に戻し、予約済みの通知を取り消す（未確定＝通知なし）。
 * 通知は「確定」ボタンを押し直したときに貼り直す（2027-01-01 利用者の判断）。
 *
 * 以前は画面だけ未確定に戻し、DB と予約済みの通知が古いまま残っていたため、
 * 押し直しを忘れると消した項目の通知が届いていた。
 */
export async function afterEdit(db: SQLiteDatabase, date: string): Promise<PlanItem[]> {
  if (await isConfirmed(db, date)) {
    await unconfirmPlan(db, date);
    await cancelDay(date);
  }
  return getPlanItems(db, date);
}

/**
 * プリセットで丸ごと差し替えた後に呼ぶ。差し替えると未確定に戻る（applyPreset が DB を未確定にする）ので、
 * 古い項目の予約済み通知を取り消して「未確定＝通知なし」にそろえる。
 */
export async function clearAfterReplace(date: string): Promise<void> {
  await cancelDay(date);
}

/**
 * 通知の2行目。その日に何か1つ完了すると、連続何日目になるか。
 * 前日で終わる連続日数 +1 を出す（前日を完了していなければ「スタート」）。
 */
export async function chainMessage(db: SQLiteDatabase, date: string): Promise<string> {
  const s = await streakEndingAt(db, addDays(date, -1));
  return s > 0 ? `今日で連続${s + 1}日目` : '今日から連続記録をスタート';
}

/** 確定して通知をセットする。セットした件数を返す */
export async function confirmAndSchedule(
  db: SQLiteDatabase,
  date: string,
  items: PlanItem[]
): Promise<number> {
  const count = await rescheduleDay(date, items, await chainMessage(db, date));
  await confirmPlan(db, date);
  return count;
}

/**
 * 確定済みの日の通知を、最新の連続日数で貼り直す（確定は変えない）。
 * 今日の完了状態が変わると「明日で連続何日目か」が変わるので、明日の分に使う。
 */
export async function refreshMessages(db: SQLiteDatabase, date: string): Promise<void> {
  if (!(await isConfirmed(db, date))) return;
  await rescheduleDay(date, await getPlanItems(db, date), await chainMessage(db, date));
}
