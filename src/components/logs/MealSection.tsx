import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';
import { MEAL_SLOTS, type MealEntry, getMeals, totalOf } from '../../lib/meals';
import { exerciseBurn } from '../../lib/burn';
import { useNutritionTarget } from '../../lib/settings';
import type { MealSlot } from '../../types';
import { logStyles } from './styles';

/**
 * 記録タブの「食事」：今日の合計と目標までの残り、朝食・昼食・夕食・間食ごとの記録。
 * 入力はここではなく食事の記録画面（app/meal/[date].tsx）で行う。区分を押すと開く。
 * ふだんは今日の予定の「朝食・昼食・夕食」を押して開く（2027-01-01 利用者の指摘で入口を予定に移した）
 */
export function MealSection({ date }: { date: string }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const target = useNutritionTarget();
  const [burn, setBurn] = useState(0);

  const load = useCallback(async () => {
    setMeals(await getMeals(db, date));
    setBurn((await exerciseBurn(db, date)).total);
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useEffect(() => {
    load();
  }, [load]);

  const open = (slot: MealSlot) => {
    router.push({ pathname: '/meal/[date]', params: { date, slot } });
  };

  const total = totalOf(meals);
  // 運動で使った分を、食べてよい量に足す
  const kcalLeft = target.kcalMax + burn - total.kcal;
  const proteinLeft = target.proteinMin - total.protein;

  return (
    <>
      <Text style={logStyles.section}>今日の食事</Text>
      <View style={logStyles.card}>
        <Text style={styles.total}>{Math.round(total.kcal)} kcal</Text>
        <Text style={styles.left}>
          {kcalLeft >= 0 ? `あと ${Math.round(kcalLeft)} kcal` : `${Math.round(-kcalLeft)} kcal 超え`}
          {'　'}P {Math.round(total.protein)}g（{proteinLeft > 0 ? `あと ${Math.round(proteinLeft)}g` : '目標到達'}）
          {'　'}F {Math.round(total.fat)}g{'　'}C {Math.round(total.carbs)}g
        </Text>
        {burn > 0 && <Text style={styles.left}>運動 +{burn} kcal（目安）を食べてよい量に足しています</Text>}
        <Text style={logStyles.note}>
          目標 {target.kcalMin}〜{target.kcalMax} kcal ／ P {target.proteinMin}〜
          {target.proteinMax}g ／ F {target.fatMin}〜{target.fatMax}g ／ C{' '}
          {target.carbsMin}〜{target.carbsMax}g
        </Text>
      </View>

      <Pressable
        onPress={() => router.push('/meal/foods')}
        style={styles.foodsLink}
        accessibilityRole="button"
      >
        <Text style={styles.foodsLinkText}>よく食べるものの一覧・編集</Text>
        <Text style={styles.arrow}>›</Text>
      </Pressable>

      {MEAL_SLOTS.map((s) => {
        const list = meals.filter((m) => m.slot === s.id);
        const t = totalOf(list);
        return (
          <Pressable
            key={s.id}
            onPress={() => open(s.id)}
            style={styles.slot}
            accessibilityRole="button"
            accessibilityLabel={`${s.label}を記録・見直す`}
          >
            <View style={styles.slotHead}>
              <Text style={styles.slotName}>{s.label}</Text>
              <Text style={styles.slotKcal}>{list.length > 0 ? `${Math.round(t.kcal)} kcal` : 'まだ'}</Text>
              <Text style={styles.arrow}>›</Text>
            </View>
            {list.map((m) => (
              <Text key={m.id} style={styles.item} numberOfLines={1}>
                {m.name}　{Math.round(m.kcal)}kcal
              </Text>
            ))}
          </Pressable>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  total: { color: colors.text, fontSize: 22, fontWeight: '700' },
  left: { color: colors.text, fontSize: 13, marginTop: spacing.xs, lineHeight: 20 },
  slot: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  slotHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  slotName: { color: colors.text, fontSize: 15, fontWeight: '700', flex: 1 },
  slotKcal: { color: colors.textDim, fontSize: 13 },
  arrow: { color: colors.textDim, fontSize: 18 },
  item: { color: colors.textDim, fontSize: 13 },
  foodsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  foodsLinkText: { flex: 1, color: colors.text, fontSize: 14 },
});
