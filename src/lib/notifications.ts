import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { PlanItem } from '../types';
import { timeToDate } from './date';

export const CHANNEL_ID = 'fitroutine-schedule';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** 通知権限とAndroidチャンネルの初期化。アプリ起動時に1回 */
export async function initNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: '予定のリマインド',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 100, 250],
      lightColor: '#2563eb',
      // ウォッチに振動で届かせるため、サイレントにはしない
      sound: null,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * 指定日の通知を貼り直す。
 * その日の既存通知を消してから、未完了かつ時刻のある項目だけ登録する。
 */
export async function rescheduleDay(
  date: string,
  items: PlanItem[],
  /** 通知の2行目。渡さなければ時刻 */
  body?: string
): Promise<number> {
  await cancelDay(date);

  const now = Date.now();
  let count = 0;

  for (const item of items) {
    if (!item.notify || item.done || !item.time) continue;
    const when = timeToDate(date, item.time);
    if (when.getTime() <= now) continue;

    await Notifications.scheduleNotificationAsync({
      identifier: notificationId(date, item.id),
      content: {
        title: item.label,
        body: body ?? item.time,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        data: { date, itemId: item.id, kind: item.kind },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: when,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    });
    count++;
  }

  return count;
}

/** 指定日の予約済み通知をすべて取り消す */
export async function cancelDay(date: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.identifier.startsWith(`${date}#`)) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }
}

const safetyId = (date: string) => `${date}#safety`;

/**
 * 確定忘れの保険。未確定の日でも、次の1件だけは通知する。
 * id は `${date}#safety` なので、確定して rescheduleDay が cancelDay を呼ぶと一緒に消える
 */
export async function scheduleSafety(date: string, item: PlanItem): Promise<boolean> {
  if (!item.time) return false;
  const when = timeToDate(date, item.time);
  if (when.getTime() <= Date.now()) return false;
  await cancelSafety(date);
  await Notifications.scheduleNotificationAsync({
    identifier: safetyId(date),
    content: {
      title: item.label,
      body: '予定が未確定です。この1件だけ通知しています',
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      data: { date, itemId: item.id, kind: item.kind, safety: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: when,
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
    },
  });
  return true;
}

export async function cancelSafety(date: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(safetyId(date)).catch(() => {});
}

/** 1項目だけ取り消す（完了チェック時） */
export async function cancelItem(date: string, itemId: number): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId(date, itemId));
}

function notificationId(date: string, itemId: number): string {
  return `${date}#${itemId}`;
}
