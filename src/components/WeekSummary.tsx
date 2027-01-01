import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, spacing } from '../constants/theme';
import { addDays, formatDateJa } from '../lib/date';
import { useNutritionTarget } from '../lib/settings';
import { type WeekSummary as Summary, mondayOf, weekSummary } from '../lib/weekly';

/** 週のまとめ（カレンダーの下）。今週／先週を切り替える */
export function WeekSummary({ today }: { today: string }) {
  const db = useSQLiteContext();
  const target = useNutritionTarget();
  const [offset, setOffset] = useState<0 | -1>(0);
  const [s, setS] = useState<Summary | null>(null);

  useFocusEffect(
    useCallback(() => {
      weekSummary(db, addDays(mondayOf(today), offset * 7), today).then(setS);
    }, [db, today, offset])
  );

  if (!s) return null;

  const diff = s.weightFrom != null && s.weightTo != null ? Math.round((s.weightTo - s.weightFrom) * 10) / 10 : null;
  const rows: { label: string; value: string; sub?: string }[] = [
    { label: 'できた日', value: s.pastDays > 0 ? `${s.doneDays} / ${s.pastDays}日` : '—' },
    { label: '予定の完了', value: s.completion != null ? `${s.completion}%` : '—' },
    {
      label: '平均カロリー',
      value: s.avgKcal != null ? `${s.avgKcal.toLocaleString()} kcal` : '—',
      sub: s.avgKcal != null ? `目標 ${target.kcalMin.toLocaleString()}〜${target.kcalMax.toLocaleString()}・${s.mealDays}日分` : undefined,
    },
    {
      label: '平均たんぱく質',
      value: s.avgProtein != null ? `${s.avgProtein} g` : '—',
      sub: s.avgProtein != null ? `目標 ${target.proteinMin}〜${target.proteinMax}` : undefined,
    },
    {
      label: '体重',
      value: diff != null ? `${diff > 0 ? '+' : ''}${diff} kg` : s.weightFrom != null ? `${s.weightFrom} kg` : '—',
      sub: diff != null ? `${s.weightFrom} → ${s.weightTo}` : undefined,
    },
    { label: 'ジム', value: `${s.gymDays}回` },
    { label: 'フィットボクシング', value: `${s.fitboxMinutes}分` },
    { label: '運動の消費（目安）', value: `${s.burnTotal.toLocaleString()} kcal` },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>週のまとめ</Text>
        {([0, -1] as const).map((o) => (
          <Pressable
            key={o}
            onPress={() => setOffset(o)}
            style={[styles.seg, offset === o && styles.segOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: offset === o }}
          >
            <Text style={[styles.segText, offset === o && { color: '#fff' }]}>{o === 0 ? '今週' : '先週'}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.range}>
        {formatDateJa(s.start)}〜{formatDateJa(s.end)}（今日より前の日で集計）
      </Text>
      <View style={styles.grid}>
        {rows.map((r) => (
          <View key={r.label} style={styles.cell}>
            <Text style={styles.label}>{r.label}</Text>
            <Text style={styles.value}>{r.value}</Text>
            {r.sub && <Text style={styles.sub}>{r.sub}</Text>}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '700', paddingLeft: spacing.xs },
  seg: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.sm, justifyContent: 'center', backgroundColor: colors.cardAlt },
  segOn: { backgroundColor: colors.accent },
  segText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  range: { color: colors.muted, fontSize: 11, marginTop: spacing.xs, paddingLeft: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  cell: { width: '50%', padding: spacing.xs + 2 },
  label: { color: colors.textDim, fontSize: font.tiny },
  value: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'] },
  sub: { color: colors.muted, fontSize: 11, marginTop: 1 },
});
