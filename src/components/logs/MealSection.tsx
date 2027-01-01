import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';
import { NUTRITION_TARGET } from '../../types';
import { logStyles } from './styles';

type FoodRow = { id: number; name: string; kcal: number; protein: number; fat: number };
type MealRow = { id: number; name: string; kcal: number; protein: number; fat: number };

/**
 * 記録タブの「食事」：今日の合計と記録、よく食べるもののタップ登録。
 * 作り直し予定（写真を Gem で解析して貼り付ける方式。CLAUDE.md の未実装を参照）。今は以前の内容をそのまま移しただけ
 */
export function MealSection({ date }: { date: string }) {
  const db = useSQLiteContext();
  const [foods, setFoods] = useState<FoodRow[]>([]);
  const [meals, setMeals] = useState<MealRow[]>([]);

  const load = useCallback(async () => {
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
  useEffect(() => {
    load();
  }, [load]);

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
    (a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, fat: a.fat + m.fat }),
    { kcal: 0, protein: 0, fat: 0 }
  );

  return (
    <>
      <Text style={logStyles.section}>今日の食事</Text>
      <View style={logStyles.card}>
        <Text style={styles.total}>
          {Math.round(total.kcal)} kcal ／ P {Math.round(total.protein)}g ／ F {Math.round(total.fat)}g
        </Text>
        <Text style={logStyles.note}>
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

      <Text style={logStyles.section}>よく食べるもの</Text>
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
    </>
  );
}

const styles = StyleSheet.create({
  total: { color: colors.text, fontSize: 18, fontWeight: '700' },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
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
