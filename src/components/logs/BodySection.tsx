import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';
import { LOG_ACTIVITIES } from '../../domain/activities';
import { type BodyField, type DailySeries, firstBodyLogDate, getDailySeries } from '../../lib/bodyLogs';
import { addDays } from '../../lib/date';
import { TrendLine } from '../TrendLine';
import { logStyles } from './styles';

/** 推移を出す項目。宣言で trend が line の活動と、その保存先の列 */
const METRICS: { label: string; unit: string; field: BodyField }[] = [
  { activity: LOG_ACTIVITIES.weight, field: 'weight' as const },
  { activity: LOG_ACTIVITIES.bodyFat, field: 'body_fat' as const },
]
  .filter((m) => m.activity.trend.kind === 'line')
  .map((m) => ({ label: m.activity.label, unit: m.activity.recorder.unit ?? '', field: m.field }));

const PERIODS = [
  { id: '30', label: '1か月', days: 30 },
  { id: '90', label: '3か月', days: 90 },
  { id: 'all', label: '全期間', days: null },
] as const;
type PeriodId = (typeof PERIODS)[number]['id'];

/** 記録タブの「からだ」：今日の体重・体脂肪の入力と、その推移 */
export function BodySection({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [avg7, setAvg7] = useState<number | null>(null);
  const [metric, setMetric] = useState<BodyField>('weight');
  const [period, setPeriod] = useState<PeriodId>('30');
  const [series, setSeries] = useState<DailySeries | null>(null);

  const load = useCallback(async () => {
    const body = await db.getFirstAsync<{ weight: number | null; body_fat: number | null }>(
      'SELECT weight, body_fat FROM body_logs WHERE date = ?',
      [date]
    );
    setWeight(body?.weight != null ? String(body.weight) : '');
    setBodyFat(body?.body_fat != null ? String(body.body_fat) : '');

    // 7日移動平均＝直近7日間（今日を含む）の記録の平均
    const week = await getDailySeries(db, 'weight', addDays(date, -6), date);
    const vals = week.values.filter((v): v is number => v != null);
    setAvg7(vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null);
  }, [db, date]);

  const loadTrend = useCallback(async () => {
    const days = PERIODS.find((p) => p.id === period)!.days;
    const from =
      days === null ? ((await firstBodyLogDate(db, metric)) ?? date) : addDays(date, -(days - 1));
    setSeries(await getDailySeries(db, metric, from, date));
  }, [db, date, metric, period]);

  useFocusEffect(
    useCallback(() => {
      load();
      loadTrend();
    }, [load, loadTrend])
  );

  // 欄を切り替えて開いたとき、項目・期間を変えたとき
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    loadTrend();
  }, [loadTrend]);

  const saveBody = async () => {
    const w = weight ? Number(weight) : null;
    const f = bodyFat ? Number(bodyFat) : null;
    await db.runAsync(
      `INSERT INTO body_logs (date, weight, body_fat) VALUES (?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET weight = excluded.weight, body_fat = excluded.body_fat`,
      [date, w, f]
    );
    await load();
    await loadTrend();
  };

  return (
    <>
      <Text style={logStyles.section}>今日の体重・体脂肪</Text>
      <View style={logStyles.card}>
        <View style={styles.inputRow}>
          <TextInput
            value={weight}
            onChangeText={setWeight}
            onBlur={saveBody}
            keyboardType="decimal-pad"
            placeholder="体重 kg"
            placeholderTextColor={colors.textDim}
            style={styles.input}
          />
          <TextInput
            value={bodyFat}
            onChangeText={setBodyFat}
            onBlur={saveBody}
            keyboardType="decimal-pad"
            placeholder="体脂肪 %"
            placeholderTextColor={colors.textDim}
            style={styles.input}
          />
        </View>
        {avg7 != null && <Text style={logStyles.note}>7日移動平均 {avg7.toFixed(2)} kg</Text>}
      </View>

      <Text style={logStyles.section}>推移</Text>
      <View style={logStyles.card}>
        <View style={logStyles.segRow}>
          {METRICS.map((m) => (
            <Pressable
              key={m.field}
              onPress={() => setMetric(m.field)}
              style={[logStyles.seg, metric === m.field && logStyles.segOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: metric === m.field }}
            >
              <Text style={[logStyles.segText, metric === m.field && logStyles.segTextOn]}>{m.label}</Text>
            </Pressable>
          ))}
          <View style={{ flex: 1 }} />
          {PERIODS.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => setPeriod(p.id)}
              style={[logStyles.seg, period === p.id && logStyles.segOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: period === p.id }}
            >
              <Text style={[logStyles.segText, period === p.id && logStyles.segTextOn]}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
        {series && (
          <TrendLine
            dates={series.dates}
            values={series.values}
            unit={METRICS.find((m) => m.field === metric)?.unit ?? ''}
          />
        )}
        <Text style={logStyles.note}>点＝その日の記録　線＝7日移動平均</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  inputRow: { flexDirection: 'row', gap: spacing.md },
  input: {
    flex: 1,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 16,
  },
});
