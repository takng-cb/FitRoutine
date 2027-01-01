import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { AddItemModal } from '../../src/components/AddItemModal';
import { PlanRow } from '../../src/components/PlanRow';
import { colors, radius, spacing } from '../../src/constants/theme';
import { activityOf } from '../../src/domain/activities';
import { formatDateJa } from '../../src/lib/date';
import { useDateKey } from '../../src/lib/useDateKey';
import { cancelItem, rescheduleDay } from '../../src/lib/notifications';
import { refreshAfterEdit } from '../../src/lib/planEdits';
import {
  addItem,
  currentStreak,
  deleteItem,
  ensurePlan,
  getPlanItems,
  toggleDone,
  updateItemTime,
} from '../../src/lib/plans';
import { pickTime } from '../../src/lib/timePicker';
import type { PlanItem, TemplateItem } from '../../src/types';

export default function TodayScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const date = useDateKey(0);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [streak, setStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const list = await ensurePlan(db, date);
    setItems(list);
    setStreak(await currentStreak(db, date));
  }, [db, date]);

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
    setStreak(await currentStreak(db, date));
    if (!next) await rescheduleDay(date, list);
  };

  const afterEdit = async () => {
    setItems(await refreshAfterEdit(db, date));
    setStreak(await currentStreak(db, date));
  };

  const onPressTime = async (item: PlanItem) => {
    const t = await pickTime(item.time);
    if (t === undefined) return;
    await updateItemTime(db, item.id, t);
    await afterEdit();
  };

  const onLongPress = (item: PlanItem) => {
    Alert.alert('予定から外しますか', item.label, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await deleteItem(db, item.id);
          await afterEdit();
        },
      },
    ]);
  };

  const onAdd = async (tpl: TemplateItem) => {
    await addItem(db, date, tpl);
    setAdding(false);
    await afterEdit();
  };

  const doneCount = items.filter((i) => i.done).length;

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
          {streak > 0 && <Text style={[styles.badge, styles.streak]}>連続 {streak}日</Text>}
        </View>
      </View>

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
      <Text style={styles.editHint}>時刻を押すと変更、行を長押しすると予定から外せます</Text>

      {items.length > 0 && doneCount === 0 && (
        <View style={styles.hint}>
          <Text style={styles.hintText}>
            何もできなかった日は、就寝前にフィットボクシング10分で連鎖を保つ。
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
  streak: { color: colors.done },
  empty: { color: colors.textDim, marginTop: spacing.lg },
  hint: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.cardAlt,
  },
  hintText: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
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
