import type { SQLiteDatabase } from 'expo-sqlite';
import type { PlanItem } from '../types';
import { timeToDate } from './date';
import { habitMessage } from './habit';
import { cancelDay, cancelItem, cancelSafety, rescheduleDay, scheduleSafety } from './notifications';
import { confirmPlan, getPlanItems, isConfirmed, toggleDone, unconfirmPlan } from './plans';

/**
 * 予定を編集（追加・削除・時刻変更・通知の切り替え）した後に呼ぶ。
 * 確定済みの日なら未確定に戻し、予約済みの通知を取り消す（未確定＝通知なし）。
 * 通知は「確定」ボタンを押し直したときに貼り直す（2027-01-01 利用者の判断）。
 * 未確定の間も、確定忘れの保険として次の1件だけは通知する（ensureSafety）。
 */
export async function afterEdit(db: SQLiteDatabase, date: string): Promise<PlanItem[]> {
  if (await isConfirmed(db, date)) {
    await unconfirmPlan(db, date);
    await cancelDay(date);
  }
  await ensureSafety(db, date);
  return getPlanItems(db, date);
}

/**
 * 項目の完了を変える（今日の画面の丸、記録画面、食事・筋トレの画面で共通）。
 * 完了にしたらその項目の通知を取り消し、未完了に戻したら確定済みの日だけ通知を貼り直す。
 * どちらの場合も、確定忘れの保険を次の未完了の項目に付け替える
 */
export async function setItemDone(db: SQLiteDatabase, date: string, itemId: number, done: boolean): Promise<void> {
  await toggleDone(db, itemId, done);
  if (done) await cancelItem(date, itemId);
  else if (await isConfirmed(db, date)) {
    await rescheduleDay(date, await getPlanItems(db, date), await habitMessage(db, date));
  }
  await ensureSafety(db, date);
}

/**
 * プリセットで丸ごと差し替えた後に呼ぶ。差し替えると未確定に戻る（applyPreset が DB を未確定にする）ので、
 * 古い項目の予約済み通知を取り消し、保険の1件だけを貼り直す。
 */
export async function clearAfterReplace(db: SQLiteDatabase, date: string): Promise<void> {
  await cancelDay(date);
  await ensureSafety(db, date);
}

/**
 * 確定忘れの保険（2027-01-01 利用者と決定）。未確定の日は、これから来る項目のうち
 * 通知ありの最初の1件だけを通知する。確定済みの日なら何もしない（通常の通知がある）。
 *
 * 予約はアプリを開いている間にしかできないので、アプリを一度も開かない日が続くと保険も効かない。
 */
export async function ensureSafety(db: SQLiteDatabase, date: string): Promise<void> {
  if (await isConfirmed(db, date)) return;
  const now = Date.now();
  const next = (await getPlanItems(db, date)).find(
    (i) => i.notify && i.time && !i.done && timeToDate(date, i.time).getTime() > now
  );
  if (next) await scheduleSafety(date, next);
  else await cancelSafety(date);
}

/** 確定して通知をセットする。セットした件数を返す */
export async function confirmAndSchedule(
  db: SQLiteDatabase,
  date: string,
  items: PlanItem[]
): Promise<number> {
  const count = await rescheduleDay(date, items, await habitMessage(db, date));
  await confirmPlan(db, date);
  return count;
}

/**
 * 確定済みの日の通知を、最新の残り回数で貼り直す（確定は変えない）。
 * 今日の完了状態が変わると明日の「あと◯回」が変わるので、明日の分に使う。
 */
export async function refreshMessages(db: SQLiteDatabase, date: string): Promise<void> {
  if (!(await isConfirmed(db, date))) return;
  await rescheduleDay(date, await getPlanItems(db, date), await habitMessage(db, date));
}
