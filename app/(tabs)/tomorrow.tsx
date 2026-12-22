import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PlanRow } from '../../src/components/PlanRow';
import { PRESETS } from '../../src/constants/schedule';
import { colors, radius, spacing } from '../../src/constants/theme';
import { formatDateJa, tomorrow } from '../../src/lib/date';
import { rescheduleDay } from '../../src/lib/notifications';
import {
  applyPreset,
  confirmPlan,
  deleteItem,
  ensurePlan,
  getPlanItems,
} from '../../src/lib/plans';
import type { PlanItem } from '../../src/types';

export default function TomorrowScreen() {
  const db = useSQLiteContext();
  const [date] = useState(tomorrow());
  const [items, setItems] = useState<PlanItem[]>([]);
  const [preset, setPreset] = useState<string>('normal');
  const [confirmed, setConfirmed] = useState(false);

  const load = useCallback(async () => {
    const list = await ensurePlan(db, date);
    setItems(list);
    const row = await db.getFirstAsync<{ preset_id: string | null; confirmed: number }>(
      'SELECT preset_id, confirmed FROM daily_plans WHERE date = ?',
      [date]
    );
    setPreset(row?.preset_id ?? 'normal');
    setConfirmed(row?.confirmed === 1);
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onPreset = async (id: string) => {
    const list = await applyPreset(db, date, id);
    setItems(list);
    setPreset(id);
    setConfirmed(false);
  };

  const onDelete = async (item: PlanItem) => {
    await deleteItem(db, item.id);
    setItems(await getPlanItems(db, date));
    setConfirmed(false);
  };

  const onConfirm = async () => {
    const count = await rescheduleDay(date, items);
    await confirmPlan(db, date);
    setConfirmed(true);
    Alert.alert('確定しました', `通知を${count}件セットしました。`);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.date}>{formatDateJa(date)}</Text>
      <Text style={styles.sub}>プリセットを選ぶと予定を丸ごと差し替えます</Text>

      <View style={styles.presets}>
        {PRESETS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => onPreset(p.id)}
            style={[styles.chip, preset === p.id && styles.chipActive]}
          >
            <Text style={[styles.chipText, preset === p.id && styles.chipTextActive]}>
              {p.name}
            </Text>
          </Pressable>
        ))}
      </View>

      {items.map((item) => (
        <PlanRow key={item.id} item={item} onDelete={() => onDelete(item)} />
      ))}

      {items.length === 0 && <Text style={styles.empty}>予定がありません</Text>}

      <Pressable
        onPress={onConfirm}
        style={[styles.confirm, confirmed && styles.confirmDone]}
      >
        <Text style={styles.confirmText}>
          {confirmed ? '確定済み（押すと通知を貼り直し）' : 'この内容で確定して通知をセット'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  date: { color: colors.text, fontSize: 22, fontWeight: '700' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: spacing.xs, marginBottom: spacing.lg },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 13 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  empty: { color: colors.textDim, marginVertical: spacing.lg },
  confirm: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  confirmDone: { backgroundColor: colors.cardAlt },
  confirmText: { color: '#fff', fontWeight: '600' },
});
