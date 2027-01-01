import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, font, radius, spacing } from '../../src/constants/theme';
import { activityOf } from '../../src/domain/activities';
import { deleteLogForItem, getLogForItem, numberIn, saveLog } from '../../src/lib/activityLogs';
import { formatDateJa } from '../../src/lib/date';
import { cancelItem } from '../../src/lib/notifications';
import { toggleDone } from '../../src/lib/plans';
import type { PlanItem } from '../../src/types';

/**
 * 予定の項目の記録画面（2027-01-01 利用者の指摘「フィットボクシングなどが記録できない」）。
 * 記録の形は活動の宣言の recorder で決める：
 * - session … やった時間（分）。recorder.kcal なら消費 kcal も（フィットボクシングはゲームの表示を写す）
 * - tally   … セット数（ケーゲル）
 * 初期値は予定の名前の数字（「10分」「3セット」）。保存するとその項目を完了にする。記録を消すと未完了に戻す
 */
export default function RecordScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);

  const [item, setItem] = useState<PlanItem | null>(null);
  const [minutes, setMinutes] = useState(0);
  const [kcal, setKcal] = useState('');
  const [count, setCount] = useState(0);
  const [hasLog, setHasLog] = useState(false);

  useEffect(() => {
    (async () => {
      const row = await db.getFirstAsync<{
        id: number;
        date: string;
        time: string | null;
        kind: string;
        label: string;
        done: number;
      }>('SELECT id, date, time, kind, label, done FROM plan_items WHERE id = ?', [itemId]);
      if (!row) return;
      setItem({
        id: row.id,
        date: row.date,
        time: row.time,
        kind: row.kind as PlanItem['kind'],
        label: row.label,
        workoutDay: null,
        mealSlot: null,
        notify: false,
        done: row.done === 1,
        doneAt: null,
        position: 0,
      });
      const log = await getLogForItem(db, itemId);
      setHasLog(!!log);
      setMinutes(log?.minutes ?? numberIn(row.label, '分') ?? 10);
      setKcal(log?.kcal != null ? String(log.kcal) : '');
      setCount(log?.count ?? numberIn(row.label, 'セット') ?? 3);
    })();
  }, [db, itemId]);

  useLayoutEffect(() => {
    if (item) navigation.setOptions({ title: `${item.label}　${formatDateJa(item.date)}` });
  }, [navigation, item]);

  if (!item) return <View style={styles.screen} />;

  const recorder = activityOf(item.kind).recorder;
  const color = activityOf(item.kind).plan.color;

  const save = async () => {
    await saveLog(db, {
      date: item.date,
      planItemId: item.id,
      kind: item.kind,
      minutes: recorder.kind === 'session' ? minutes : null,
      kcal: recorder.kind === 'session' && recorder.kcal && kcal.trim() !== '' ? Number(kcal) || 0 : null,
      count: recorder.kind === 'tally' ? count : null,
    });
    await toggleDone(db, item.id, true);
    await cancelItem(item.date, item.id);
    router.back();
  };

  const remove = async () => {
    await deleteLogForItem(db, item.id);
    await toggleDone(db, item.id, false);
    router.back();
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {recorder.kind === 'session' && (
        <View style={styles.card}>
          <Text style={styles.label}>やった時間</Text>
          <Stepper value={minutes} unit="分" step={5} min={1} onChange={setMinutes} />
          <View style={styles.quick}>
            {[5, 10, 15, 20, 30].map((m) => (
              <Pressable
                key={m}
                onPress={() => setMinutes(m)}
                style={[styles.quickBtn, minutes === m && { backgroundColor: color, borderColor: color }]}
                accessibilityRole="button"
                accessibilityLabel={`${m}分`}
              >
                <Text style={[styles.quickText, minutes === m && { color: '#0f1115' }]}>{m}分</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {recorder.kind === 'session' && recorder.kcal && (
        <View style={styles.card}>
          <Text style={styles.label}>消費 kcal（ゲームの終わりの表示）</Text>
          <View style={styles.kcalRow}>
            <TextInput
              value={kcal}
              onChangeText={setKcal}
              keyboardType="number-pad"
              placeholder="例：120"
              placeholderTextColor={colors.muted}
              style={styles.input}
              accessibilityLabel="消費 kcal"
            />
            <Text style={styles.unit}>kcal</Text>
          </View>
          <Text style={styles.note}>分からなければ空のままでよい</Text>
        </View>
      )}

      {recorder.kind === 'tally' && (
        <View style={styles.card}>
          <Text style={styles.label}>やった{recorder.unit ?? '回数'}</Text>
          <Stepper value={count} unit={recorder.unit ?? '回'} step={1} min={1} onChange={setCount} />
        </View>
      )}

      <Pressable onPress={save} style={[styles.primary, { backgroundColor: color }]} accessibilityRole="button">
        <Text style={styles.primaryText}>記録して完了にする</Text>
      </Pressable>
      {(hasLog || item.done) && (
        <Pressable onPress={remove} style={styles.secondary} accessibilityRole="button">
          <Text style={styles.secondaryText}>記録を消して未完了に戻す</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function Stepper({
  value,
  unit,
  step,
  min,
  onChange,
}: {
  value: number;
  unit: string;
  step: number;
  min: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => onChange(Math.max(min, value - step))}
        style={styles.stepBtn}
        accessibilityRole="button"
        accessibilityLabel={`${step}${unit}減らす`}
      >
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <Text style={styles.value}>
        {value}
        <Text style={styles.valueUnit}> {unit}</Text>
      </Text>
      <Pressable
        onPress={() => onChange(value + step)}
        style={styles.stepBtn}
        accessibilityRole="button"
        accessibilityLabel={`${step}${unit}増やす`}
      >
        <Text style={styles.stepText}>＋</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xs, gap: spacing.md },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  label: { color: colors.textDim, fontSize: font.small },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: colors.text, fontSize: 26, fontWeight: '600' },
  value: { color: colors.text, fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'] },
  valueUnit: { color: colors.textDim, fontSize: 16, fontWeight: '400' },
  quick: { flexDirection: 'row', gap: spacing.xs },
  quickBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  kcalRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  unit: { color: colors.textDim, fontSize: 16 },
  note: { color: colors.muted, fontSize: font.tiny },
  primary: { height: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  primaryText: { color: '#0f1115', fontSize: 16, fontWeight: '700' },
  secondary: { height: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.textDim, fontSize: font.small, textDecorationLine: 'underline' },
});
