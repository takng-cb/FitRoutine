import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';
import { formatDateJa } from '../../lib/date';
import { recentSessions } from '../../lib/workouts';
import type { WorkoutDay } from '../../types';
import { logStyles } from './styles';

const WORKOUT_DAYS: { id: WorkoutDay; label: string }[] = [
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'legs', label: 'Legs' },
];

/** 記録タブの「ジム」：今日の分の記録への入口と、最近の記録 */
export function GymSection({ date }: { date: string }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const [sessions, setSessions] = useState<{ date: string; day: WorkoutDay; sets: number }[]>([]);

  const load = useCallback(async () => {
    setSessions(await recentSessions(db, 10));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <Text style={logStyles.section}>今日の分を記録</Text>
      <View style={logStyles.card}>
        <Text style={logStyles.noteTop}>予定に無い日でも、ここから記録できます</Text>
        <View style={styles.dayRow}>
          {WORKOUT_DAYS.map((d) => (
            <Pressable
              key={d.id}
              onPress={() => router.push({ pathname: '/workout/[date]', params: { date, day: d.id } })}
              style={styles.dayBtn}
              accessibilityRole="button"
              accessibilityLabel={`今日の${d.label}を記録`}
            >
              <Text style={styles.dayBtnText}>{d.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Text style={logStyles.section}>最近の記録</Text>
      <View style={logStyles.card}>
        {sessions.length === 0 && <Text style={logStyles.noteTop}>まだ記録がありません</Text>}
        {sessions.map((s, i) => (
          <Pressable
            key={`${s.date}-${s.day}`}
            onPress={() => router.push({ pathname: '/workout/[date]', params: { date: s.date, day: s.day } })}
            style={[styles.sessionRow, i === 0 && styles.sessionFirst]}
            accessibilityRole="button"
          >
            <Text style={styles.sessionDate}>{formatDateJa(s.date)}</Text>
            <Text style={styles.sessionDay}>{WORKOUT_DAYS.find((d) => d.id === s.day)?.label ?? s.day}</Text>
            <Text style={styles.sessionSets}>{s.sets}セット</Text>
            <Text style={styles.sessionArrow}>›</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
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
  sessionFirst: { borderTopWidth: 0, paddingTop: 0 },
  sessionDate: { color: colors.text, fontSize: 14, width: 108 },
  sessionDay: { color: colors.text, fontSize: 14, flex: 1 },
  sessionSets: { color: colors.textDim, fontSize: 12 },
  sessionArrow: { color: colors.textDim, fontSize: 18 },
});
