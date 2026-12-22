import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../src/constants/theme';
import { today } from '../../src/lib/date';
import { NUTRITION_TARGET } from '../../src/types';

type FoodRow = { id: number; name: string; kcal: number; protein: number; fat: number };
type MealRow = { id: number; name: string; kcal: number; protein: number; fat: number };

export default function LogsScreen() {
  const db = useSQLiteContext();
  const [date] = useState(today());

  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [avg7, setAvg7] = useState<number | null>(null);

  const [foods, setFoods] = useState<FoodRow[]>([]);
  const [meals, setMeals] = useState<MealRow[]>([]);

  const load = useCallback(async () => {
    const body = await db.getFirstAsync<{ weight: number | null; body_fat: number | null }>(
      'SELECT weight, body_fat FROM body_logs WHERE date = ?',
      [date]
    );
    setWeight(body?.weight != null ? String(body.weight) : '');
    setBodyFat(body?.body_fat != null ? String(body.body_fat) : '');

    const avg = await db.getFirstAsync<{ a: number | null }>(
      `SELECT AVG(weight) AS a FROM (
         SELECT weight FROM body_logs WHERE weight IS NOT NULL AND date <= ?
         ORDER BY date DESC LIMIT 7)`,
      [date]
    );
    setAvg7(avg?.a ?? null);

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

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const saveBody = async () => {
    const w = weight ? Number(weight) : null;
    const f = bodyFat ? Number(bodyFat) : null;
    await db.runAsync(
      `INSERT INTO body_logs (date, weight, body_fat) VALUES (?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET weight = excluded.weight, body_fat = excluded.body_fat`,
      [date, w, f]
    );
    await load();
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
