import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BodySection } from '../../src/components/logs/BodySection';
import { GymSection } from '../../src/components/logs/GymSection';
import { MealSection } from '../../src/components/logs/MealSection';
import { colors, radius, spacing } from '../../src/constants/theme';
import { LOG_ACTIVITIES, PLAN_ACTIVITIES } from '../../src/domain/activities';
import { useDateKey } from '../../src/lib/useDateKey';

/** 記録の形が sets（セットの列）の活動。ジムの欄の名前に使う */
const SETS_ACTIVITY = Object.values(PLAN_ACTIVITIES).find((a) => a.recorder.kind === 'sets');

/**
 * 記録タブは上の切り替えで3つに分ける（2027-01-01 利用者の指摘「全部が雑にまとまっていて見づらい」）。
 * 中身は欄ごとのコンポーネント（src/components/logs/）。下のタブは増やさない
 */
type SectionId = 'body' | 'meal' | 'gym';
const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'body', label: 'からだ' },
  { id: 'meal', label: LOG_ACTIVITIES.meal.label },
  ...(SETS_ACTIVITY ? [{ id: 'gym' as const, label: SETS_ACTIVITY.label }] : []),
];

export default function LogsScreen() {
  const date = useDateKey(0);
  const [section, setSection] = useState<SectionId>('body');

  return (
    <View style={styles.screen}>
      <View style={styles.switcher} accessibilityRole="tablist">
        {SECTIONS.map((s) => {
          const on = section === s.id;
          return (
            <Pressable
              key={s.id}
              onPress={() => setSection(s.id)}
              style={[styles.tab, on && styles.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {section === 'body' && <BodySection date={date} />}
        {section === 'meal' && <MealSection date={date} />}
        {section === 'gym' && <GymSection date={date} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  switcher: {
    flexDirection: 'row',
    margin: spacing.lg,
    marginBottom: 0,
    padding: spacing.xs,
    gap: spacing.xs,
    backgroundColor: colors.card,
    borderRadius: radius.md,
  },
  tab: { flex: 1, paddingVertical: spacing.sm, borderRadius: radius.sm, alignItems: 'center' },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  tabTextOn: { color: '#fff' },
  content: { padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xl * 2 },
});
