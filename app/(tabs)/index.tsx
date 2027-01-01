import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { AddItemModal } from '../../src/components/AddItemModal';
import { PlanRow } from '../../src/components/PlanRow';
import { colors, radius, spacing } from '../../src/constants/theme';
import { activityOf } from '../../src/domain/activities';
import { addDays, formatDateJa } from '../../src/lib/date';
import { useDateKey } from '../../src/lib/useDateKey';
import { cancelItem, rescheduleDay } from '../../src/lib/notifications';
import {
  type HabitProgress,
  MINIMUM_LINE,
  doneDayCount,
  habitMessage,
  isComebackDay,
  progressOf,
} from '../../src/lib/habit';
import { afterEdit, confirmAndSchedule, ensureSafety, refreshMessages } from '../../src/lib/planEdits';
import {
  addItem,
  deleteItem,
  ensurePlan,
  getPlanItems,
  isConfirmed,
  toggleDone,
  updateItemNotify,
  updateItemTime,
} from '../../src/lib/plans';
import { pickTime } from '../../src/lib/timePicker';
import type { PlanItem, TemplateItem } from '../../src/types';

export default function TodayScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const date = useDateKey(0);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [progress, setProgress] = useState<HabitProgress>(progressOf(0));
  const [comeback, setComeback] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  /** 習慣化カウントダウンと、休んだ翌日かどうかを読み直す */
  const refreshHabit = useCallback(async () => {
    setProgress(progressOf(await doneDayCount(db, date, true)));
    setComeback(await isComebackDay(db, date));
  }, [db, date]);

  const load = useCallback(async () => {
    const list = await ensurePlan(db, date);
    setItems(list);
    await refreshHabit();
    setConfirmed(await isConfirmed(db, date));
    // 確定忘れの保険。明日の予定がまだ無ければ作ってから、今日と明日の分を用意する
    const tomorrow = addDays(date, 1);
    await ensurePlan(db, tomorrow);
    await ensureSafety(db, date);
    await ensureSafety(db, tomorrow);
  }, [db, date, refreshHabit]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onToggle = async (item: PlanItem) => {
    const next = !item.done;
    await toggleDone(db, item.id, next);
    if (next) await cancelItem(date, item.id);
    const list = await getPlanItems(db, date);
    setItems(list);
    await refreshHabit();
    // 完了を取り消したら、その項目の通知を戻す（確定済みの日だけ。未確定の日は通知を持たない）
    if (!next && confirmed) await rescheduleDay(date, list, await habitMessage(db, date));
    // 未確定の日は、保険の1件を次の未完了の項目に付け替える
    await ensureSafety(db, date);
    // 今日の完了が変わると明日の「あと◯回」が変わるので、明日の通知の2行目を更新
    await refreshMessages(db, addDays(date, 1));
  };

  const edited = async () => {
    setItems(await afterEdit(db, date));
    setConfirmed(false);
    await refreshHabit();
  };

  const onPressTime = async (item: PlanItem) => {
    const t = await pickTime(item.time);
    if (t === undefined) return;
    await updateItemTime(db, item.id, t);
    await edited();
  };

  const onToggleNotify = async (item: PlanItem) => {
    await updateItemNotify(db, item.id, !item.notify);
    await edited();
  };

  const onLongPress = (item: PlanItem) => {
    Alert.alert('予定から外しますか', item.label, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await deleteItem(db, item.id);
          await edited();
        },
      },
    ]);
  };

  const onAdd = async (tpl: TemplateItem) => {
    await addItem(db, date, tpl);
    setAdding(false);
    await edited();
  };

  const onConfirm = async () => {
    const count = await confirmAndSchedule(db, date, items);
    setConfirmed(true);
    Alert.alert('通知をセットしました', `${count}件`);
  };

  const doneCount = items.filter((i) => i.done).length;
  // 今日やったことで、ちょうど段階をクリアしたか
  const clearedToday = progress.justCleared && doneCount > 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.textDim}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.date}>{formatDateJa(date)}</Text>
        <View style={styles.badges}>
          <Text style={styles.badge}>
            {doneCount}/{items.length} 完了
          </Text>
          <Text style={[styles.badge, styles.countdown]}>
            {clearedToday
              ? `第${progress.stage - 1}段階クリア！`
              : `習慣化まで あと${progress.remaining}回（第${progress.stage}段階）`}
          </Text>
        </View>
      </View>

      {comeback && doneCount === 0 && (
        <View style={styles.comeback}>
          <Text style={styles.comebackTitle}>昨日はお休みでした。今日はこれだけでいい</Text>
          <Text style={styles.comebackBody}>{MINIMUM_LINE}。これで1回に数えます。</Text>
        </View>
      )}

      {comeback && doneCount > 0 && (
        <View style={[styles.comeback, styles.welcome]}>
          <Text style={styles.comebackTitle}>おかえり。1回休んでも大丈夫</Text>
          <Text style={styles.comebackBody}>
            {clearedToday
              ? `第${progress.stage - 1}段階クリア。次は第${progress.stage}段階、あと${progress.remaining}回`
              : `習慣化まで あと${progress.remaining}回`}
          </Text>
        </View>
      )}

      {!confirmed && items.some((i) => i.notify && i.time && !i.done) && (
        <Pressable onPress={onConfirm} style={styles.confirmBar} accessibilityRole="button">
          <Text style={styles.confirmBarText}>通知が未セットです。この内容で通知をセット</Text>
        </Pressable>
      )}

      {items.length === 0 && (
        <Text style={styles.empty}>今日の予定はありません。「明日」タブから組めます。</Text>
      )}

      {items.map((item) => {
        const activity = activityOf(item.kind);
        // 記録画面を持つのは今のところ sets（筋トレ）だけ
        const opensRecorder = activity.recorder.kind === 'sets';
        return (
          <PlanRow
            key={item.id}
            item={item}
            onToggle={() => onToggle(item)}
            onPressTime={() => onPressTime(item)}
            onLongPress={() => onLongPress(item)}
            onToggleNotify={() => onToggleNotify(item)}
            action={opensRecorder ? activity.plan.action : undefined}
            onPress={
              opensRecorder
                ? () =>
                    router.push({
                      pathname: '/workout/[date]',
                      params: { date, day: item.workoutDay ?? 'push' },
                    })
                : undefined
            }
          />
        );
      })}

      <Pressable onPress={() => setAdding(true)} style={styles.add} accessibilityRole="button">
        <Text style={styles.addText}>＋ 予定を追加</Text>
      </Pressable>
      <Text style={styles.editHint}>時刻を押すと変更、ベルで通知のオン／オフ、行を長押しすると予定から外せます</Text>

      {items.length > 0 && doneCount === 0 && !comeback && (
        <View style={styles.hint}>
          <Text style={styles.hintText}>
            何もできなかった日は、{MINIMUM_LINE}。それで1回に数えます。
          </Text>
        </View>
      )}
      <AddItemModal visible={adding} onClose={() => setAdding(false)} onAdd={onAdd} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  header: { marginBottom: spacing.lg },
  date: { color: colors.text, fontSize: 22, fontWeight: '700' },
  badges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  badge: {
    color: colors.textDim,
    fontSize: 12,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  countdown: { color: colors.done },
  comeback: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    borderLeftWidth: 0,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  welcome: { backgroundColor: '#14301f' },
  comebackTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  comebackBody: { color: colors.text, fontSize: 14, lineHeight: 20 },
  empty: { color: colors.textDim, marginTop: spacing.lg },
  hint: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.cardAlt,
  },
  hintText: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
  confirmBar: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    alignItems: 'center',
  },
  confirmBarText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  add: {
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  addText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  editHint: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm, textAlign: 'center' },
});
