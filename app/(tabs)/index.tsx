import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { PlanRow } from '../../src/components/PlanRow';
import { colors, radius, spacing } from '../../src/constants/theme';
import { activityOf } from '../../src/domain/activities';
import { formatDateJa, today } from '../../src/lib/date';
import { cancelItem, rescheduleDay } from '../../src/lib/notifications';
import { currentStreak, ensurePlan, getPlanItems, toggleDone } from '../../src/lib/plans';
import type { PlanItem } from '../../src/types';

export default function TodayScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [date] = useState(today());
  const [items, setItems] = useState<PlanItem[]>([]);
  const [streak, setStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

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

      {items.length > 0 && doneCount === 0 && (
        <View style={styles.hint}>
          <Text style={styles.hintText}>
            何もできなかった日は、就寝前にフィットボクシング10分で連鎖を保つ。
          </Text>
        </View>
      )}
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
});
