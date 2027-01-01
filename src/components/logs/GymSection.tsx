import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, spacing } from '../../constants/theme';
import { formatDateJa } from '../../lib/date';
import { type WorkoutTemplate, templateForDate } from '../../lib/templates';
import { recentSessions } from '../../lib/workouts';
import { logStyles } from './styles';

/**
 * 記録タブの「ジム」：今日やるテンプレート（回す順番の次）への入口、別のテンプレートで記録、最近の記録。
 * 予定に無い日でも、ここから今日の分を記録できる
 */
export function GymSection({ date }: { date: string }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const [today, setToday] = useState<WorkoutTemplate | null>(null);
  const [all, setAll] = useState<WorkoutTemplate[]>([]);
  const [sessions, setSessions] = useState<
    { date: string; templateId: number | null; name: string; sets: number }[]
  >([]);

  const load = useCallback(async () => {
    const t = await templateForDate(db, date);
    setToday(t.today);
    setAll(t.all);
    setSessions(await recentSessions(db, 10));
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useEffect(() => {
    load();
  }, [load]);

  const open = (d: string, templateId?: number | null) =>
    router.push({
      pathname: '/workout/[date]',
      params: templateId != null ? { date: d, template: String(templateId) } : { date: d },
    });

  return (
    <>
      <Text style={logStyles.section}>今日の分を記録</Text>
      <View style={logStyles.card}>
        {today ? (
          <Pressable onPress={() => open(date, today.id)} style={styles.main} accessibilityRole="button">
            <Text style={styles.mainLabel}>今日は</Text>
            <Text style={styles.mainName}>{today.name}</Text>
            <Text style={styles.mainSub}>
              {today.note ? `${today.note}　` : ''}
              {today.exerciseCount}種目
            </Text>
          </Pressable>
        ) : (
          <Text style={logStyles.noteTop}>テンプレートがありません</Text>
        )}
        {all.length > 1 && (
          <>
            <Text style={[logStyles.noteTop, { marginTop: spacing.md }]}>別のテンプレートで記録</Text>
            <View style={styles.others}>
              {all
                .filter((t) => t.id !== today?.id)
                .map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => open(date, t.id)}
                    style={styles.other}
                    accessibilityRole="button"
                    accessibilityLabel={`今日の${t.name}を記録`}
                  >
                    <Text style={styles.otherText}>{t.name}</Text>
                  </Pressable>
                ))}
            </View>
          </>
        )}
        <Pressable onPress={() => router.push('/workout/templates')} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>テンプレートと順番を編集</Text>
        </Pressable>
      </View>

      <Text style={logStyles.section}>最近の記録</Text>
      <View style={logStyles.card}>
        {sessions.length === 0 && <Text style={logStyles.noteTop}>まだ記録がありません</Text>}
        {sessions.map((s, i) => (
          <Pressable
            key={`${s.date}-${s.templateId}`}
            onPress={() => open(s.date, s.templateId)}
            style={[styles.sessionRow, i === 0 && styles.sessionFirst]}
            accessibilityRole="button"
          >
            <Text style={styles.sessionDate}>{formatDateJa(s.date)}</Text>
            <Text style={styles.sessionName}>{s.name}</Text>
            <Text style={styles.sessionSets}>{s.sets}セット</Text>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  main: { backgroundColor: colors.gym, borderRadius: radius.md, padding: spacing.lg },
  mainLabel: { color: '#efeaff', fontSize: font.tiny },
  mainName: { color: '#fff', fontSize: 26, fontWeight: '700', marginTop: 2 },
  mainSub: { color: '#efeaff', fontSize: font.tiny, marginTop: 2 },
  others: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  other: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  otherText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  link: {
    color: colors.textDim,
    fontSize: font.tiny,
    textDecorationLine: 'underline',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sessionFirst: { borderTopWidth: 0 },
  sessionDate: { color: colors.text, fontSize: 14, width: 108 },
  sessionName: { color: colors.text, fontSize: 14, flex: 1 },
  sessionSets: { color: colors.textDim, fontSize: 12 },
  arrow: { color: colors.muted, fontSize: 20 },
});
