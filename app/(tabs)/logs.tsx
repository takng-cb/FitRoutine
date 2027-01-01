import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TrendLine } from '../../src/components/TrendLine';
import { colors, radius, spacing } from '../../src/constants/theme';
import { LOG_ACTIVITIES, PLAN_ACTIVITIES } from '../../src/domain/activities';
import { type BodyField, type DailySeries, firstBodyLogDate, getDailySeries } from '../../src/lib/bodyLogs';
import { addDays, formatDateJa } from '../../src/lib/date';
import { useDateKey } from '../../src/lib/useDateKey';
import { recentSessions } from '../../src/lib/workouts';
import { NUTRITION_TARGET, type WorkoutDay } from '../../src/types';

/** 推移を出す項目。宣言で trend が line の活動と、その保存先の列 */
const METRICS: { label: string; unit: string; field: BodyField }[] = [
  { activity: LOG_ACTIVITIES.weight, field: 'weight' as const },
  { activity: LOG_ACTIVITIES.bodyFat, field: 'body_fat' as const },
]
  .filter((m) => m.activity.trend.kind === 'line')
  .map((m) => ({ label: m.activity.label, unit: m.activity.recorder.unit ?? '', field: m.field }));

/** 記録の形が sets（セットの列）の活動。筋トレ欄の見出しに使う */
const SETS_ACTIVITY = Object.values(PLAN_ACTIVITIES).find((a) => a.recorder.kind === 'sets');

const WORKOUT_DAYS: { id: WorkoutDay; label: string }[] = [
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'legs', label: 'Legs' },
];

const PERIODS = [
  { id: '30', label: '1か月', days: 30 },
  { id: '90', label: '3か月', days: 90 },
  { id: 'all', label: '全期間', days: null },
] as const;
type PeriodId = (typeof PERIODS)[number]['id'];

type FoodRow = { id: number; name: string; kcal: number; protein: number; fat: number };
type MealRow = { id: number; name: string; kcal: number; protein: number; fat: number };

export default function LogsScreen() {
  const db = useSQLiteContext();
  const date = useDateKey(0);

  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [avg7, setAvg7] = useState<number | null>(null);
  const [metric, setMetric] = useState<BodyField>('weight');
  const [period, setPeriod] = useState<PeriodId>('30');
  const [series, setSeries] = useState<DailySeries | null>(null);
  const [sessions, setSessions] = useState<{ date: string; day: WorkoutDay; sets: number }[]>([]);
  const router = useRouter();

  const [foods, setFoods] = useState<FoodRow[]>([]);
  const [meals, setMeals] = useState<MealRow[]>([]);

  const load = useCallback(async () => {
    const body = await db.getFirstAsync<{ weight: number | null; body_fat: number | null }>(
      'SELECT weight, body_fat FROM body_logs WHERE date = ?',
      [date]
    );
    setWeight(body?.weight != null ? String(body.weight) : '');
    setBodyFat(body?.body_fat != null ? String(body.body_fat) : '');

    // 7日移動平均＝直近7日間（今日を含む）の記録の平均。以前は「直近7件」で、日付が離れていても平均していた
    const week = await getDailySeries(db, 'weight', addDays(date, -6), date);
    const vals = week.values.filter((v): v is number => v != null);
    setAvg7(vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null);

    setSessions(await recentSessions(db, 5));

    setFoods(
      await db.getAllAsync<FoodRow>(
        'SELECT id, name, kcal, protein, fat FROM my_foods ORDER BY use_count DESC, id LIMIT 12'
      )
    );
    setMeals(
      await db.getAllAsync<MealRow>(
        'SELECT id, name, kcal, protein, fat FROM meal_logs WHERE date = ? ORDER BY id',
        [date]
      )
    );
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

  const addFood = async (f: FoodRow) => {
    await db.runAsync(
      'INSERT INTO meal_logs (date, slot, name, kcal, protein, fat) VALUES (?, ?, ?, ?, ?, ?)',
      [date, 'snack', f.name, f.kcal, f.protein, f.fat]
    );
    await db.runAsync('UPDATE my_foods SET use_count = use_count + 1 WHERE id = ?', [f.id]);
    await load();
  };

  const removeMeal = async (id: number) => {
    await db.runAsync('DELETE FROM meal_logs WHERE id = ?', [id]);
    await load();
  };

  const total = meals.reduce(
    (a, m) => ({
      kcal: a.kcal + m.kcal,
      protein: a.protein + m.protein,
      fat: a.fat + m.fat,
    }),
    { kcal: 0, protein: 0, fat: 0 }
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.section}>体重・体脂肪</Text>
      <View style={styles.card}>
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
        {avg7 != null && (
          <Text style={styles.note}>7日移動平均 {avg7.toFixed(2)} kg</Text>
        )}
      </View>

      <Text style={styles.section}>推移</Text>
      <View style={styles.card}>
        <View style={styles.segRow}>
          {METRICS.map((m) => (
            <Pressable
              key={m.field}
              onPress={() => setMetric(m.field)}
              style={[styles.seg, metric === m.field && styles.segOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: metric === m.field }}
            >
              <Text style={[styles.segText, metric === m.field && styles.segTextOn]}>{m.label}</Text>
            </Pressable>
          ))}
          <View style={{ flex: 1 }} />
          {PERIODS.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => setPeriod(p.id)}
              style={[styles.seg, period === p.id && styles.segOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: period === p.id }}
            >
              <Text style={[styles.segText, period === p.id && styles.segTextOn]}>{p.label}</Text>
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
        <Text style={styles.note}>点＝その日の記録　線＝7日移動平均</Text>
      </View>

      {SETS_ACTIVITY && (
        <>
          <Text style={styles.section}>{SETS_ACTIVITY.label}</Text>
          <View style={styles.card}>
            <Text style={styles.noteTop}>予定に無い日でも、ここから今日の分を記録できます</Text>
            <View style={styles.dayRow}>
              {WORKOUT_DAYS.map((d) => (
                <Pressable
                  key={d.id}
                  onPress={() =>
                    router.push({ pathname: '/workout/[date]', params: { date, day: d.id } })
                  }
                  style={styles.dayBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`今日の${d.label}を記録`}
                >
                  <Text style={styles.dayBtnText}>{d.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.noteTop, { marginTop: spacing.lg }]}>最近の記録</Text>
            {sessions.length === 0 && <Text style={styles.note}>まだ記録がありません</Text>}
            {sessions.map((s) => (
              <Pressable
                key={`${s.date}-${s.day}`}
                onPress={() =>
                  router.push({ pathname: '/workout/[date]', params: { date: s.date, day: s.day } })
                }
                style={styles.sessionRow}
                accessibilityRole="button"
              >
                <Text style={styles.sessionDate}>{formatDateJa(s.date)}</Text>
                <Text style={styles.sessionDay}>
                  {WORKOUT_DAYS.find((d) => d.id === s.day)?.label ?? s.day}
                </Text>
                <Text style={styles.sessionSets}>{s.sets}セット</Text>
                <Text style={styles.sessionArrow}>›</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <Text style={styles.section}>今日の食事</Text>
      <View style={styles.card}>
        <Text style={styles.total}>
          {Math.round(total.kcal)} kcal ／ P {Math.round(total.protein)}g ／ F{' '}
          {Math.round(total.fat)}g
        </Text>
        <Text style={styles.note}>
          目標 {NUTRITION_TARGET.kcalMin}〜{NUTRITION_TARGET.kcalMax} kcal ／ P{' '}
          {NUTRITION_TARGET.proteinMin}〜{NUTRITION_TARGET.proteinMax}g ／ F{' '}
          {NUTRITION_TARGET.fatMin}〜{NUTRITION_TARGET.fatMax}g
        </Text>

        {meals.map((m) => (
          <View key={m.id} style={styles.mealRow}>
            <Text style={styles.mealName}>{m.name}</Text>
            <Text style={styles.mealVal}>{Math.round(m.kcal)}kcal</Text>
            <Pressable onPress={() => removeMeal(m.id)} hitSlop={10}>
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          </View>
        ))}
      </View>

      <Text style={styles.section}>よく食べるもの</Text>
      <View style={styles.chips}>
        {foods.map((f) => (
          <Pressable key={f.id} onPress={() => addFood(f)} style={styles.chip}>
            <Text style={styles.chipText}>{f.name}</Text>
            <Text style={styles.chipSub}>
              {f.kcal}kcal P{f.protein}
            </Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  section: {
    color: colors.textDim,
    fontSize: 13,
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg },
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
  note: { color: colors.textDim, fontSize: 12, marginTop: spacing.md, lineHeight: 18 },
  total: { color: colors.text, fontSize: 18, fontWeight: '700' },
  noteTop: { color: colors.textDim, fontSize: 12 },
  dayRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  dayBtn: {
    flex: 1,
    backgroundColor: colors.gym,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  dayBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sessionDate: { color: colors.text, fontSize: 14, width: 108 },
  sessionDay: { color: colors.text, fontSize: 14, flex: 1 },
  sessionSets: { color: colors.textDim, fontSize: 12 },
  sessionArrow: { color: colors.textDim, fontSize: 18 },
  segRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  seg: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
    minHeight: 32,
    justifyContent: 'center',
  },
  segOn: { backgroundColor: colors.accent },
  segText: { color: colors.textDim, fontSize: 12 },
  segTextOn: { color: '#fff', fontWeight: '600' },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  mealName: { color: colors.text, flex: 1 },
  mealVal: { color: colors.textDim, fontSize: 12 },
  remove: { color: colors.textDim },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.text, fontSize: 13 },
  chipSub: { color: colors.textDim, fontSize: 11, marginTop: 2 },
});
