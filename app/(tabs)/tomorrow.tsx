import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AddItemModal } from '../../src/components/AddItemModal';
import { PlanRow } from '../../src/components/PlanRow';
import { PRESETS } from '../../src/constants/schedule';
import { colors, radius, spacing } from '../../src/constants/theme';
import { formatDateJa } from '../../src/lib/date';
import { useDateKey } from '../../src/lib/useDateKey';
import { afterEdit, clearAfterReplace, confirmAndSchedule, ensureSafety } from '../../src/lib/planEdits';
import {
  addItem,
  applyPreset,
  deleteItem,
  ensurePlan,
  updateItemNotify,
  updateItemTime,
} from '../../src/lib/plans';
import { pickTime } from '../../src/lib/timePicker';
import type { PlanItem, TemplateItem } from '../../src/types';

export default function TomorrowScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const date = useDateKey(1);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [preset, setPreset] = useState<string>('normal');
  const [confirmed, setConfirmed] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const list = await ensurePlan(db, date);
    setItems(list);
    const row = await db.getFirstAsync<{ preset_id: string | null; confirmed: number }>(
      'SELECT preset_id, confirmed FROM daily_plans WHERE date = ?',
      [date]
    );
    setPreset(row?.preset_id ?? 'normal');
    setConfirmed(row?.confirmed === 1);
    // 確定忘れの保険（未確定なら、次の1件だけ通知）
    await ensureSafety(db, date);
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onPreset = async (id: string) => {
    const list = await applyPreset(db, date, id);
    // 差し替えると未確定に戻るので、古い項目の通知を取り消す
    await clearAfterReplace(db, date);
    setItems(list);
    setPreset(id);
    setConfirmed(false);
  };

  // 編集したら未確定に戻し、通知は「確定」を押し直したときに貼り直す
  const onDelete = async (item: PlanItem) => {
    await deleteItem(db, item.id);
    setItems(await afterEdit(db, date));
    setConfirmed(false);
  };

  const onPressTime = async (item: PlanItem) => {
    const t = await pickTime(item.time);
    if (t === undefined) return;
    await updateItemTime(db, item.id, t);
    setItems(await afterEdit(db, date));
    setConfirmed(false);
  };

  const onToggleNotify = async (item: PlanItem) => {
    await updateItemNotify(db, item.id, !item.notify);
    setItems(await afterEdit(db, date));
    setConfirmed(false);
  };

  const onAdd = async (tpl: TemplateItem) => {
    await addItem(db, date, tpl);
    setAdding(false);
    setItems(await afterEdit(db, date));
    setConfirmed(false);
  };

  const onConfirm = async () => {
    const count = await confirmAndSchedule(db, date, items);
    setConfirmed(true);
    Alert.alert('確定しました', `通知を${count}件セットしました。`);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.date}>{formatDateJa(date)}</Text>
      <Text style={styles.sub}>プリセットを選ぶと予定を丸ごと差し替えます</Text>
      <Pressable onPress={() => router.push('/day-templates')} hitSlop={8} accessibilityRole="button">
        <Text style={styles.templateLink}>曜日ごとの標準の予定を編集 ›</Text>
      </Pressable>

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
        <PlanRow
          key={item.id}
          item={item}
          onDelete={() => onDelete(item)}
          onPressTime={() => onPressTime(item)}
          onToggleNotify={() => onToggleNotify(item)}
        />
      ))}

      {items.length === 0 && <Text style={styles.empty}>予定がありません</Text>}

      <Pressable onPress={() => setAdding(true)} style={styles.add} accessibilityRole="button">
        <Text style={styles.addText}>＋ 予定を追加</Text>
      </Pressable>
      <Text style={styles.editHint}>時刻を押すと変更、ベルで通知のオン／オフ</Text>

      <Pressable
        onPress={onConfirm}
        style={[styles.confirm, confirmed && styles.confirmDone]}
      >
        <Text style={styles.confirmText}>
          {confirmed ? '確定済み（押すと通知を貼り直し）' : 'この内容で確定して通知をセット'}
        </Text>
      </Pressable>
      <AddItemModal visible={adding} onClose={() => setAdding(false)} onAdd={onAdd} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  templateLink: { color: colors.accent, fontSize: 13, marginTop: 6, marginBottom: 4 },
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
  confirmText: { color: '#fff', fontWeight: '600' },
});
