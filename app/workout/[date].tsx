import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FormVideo } from '../../src/components/FormVideo';
import { colors, radius, spacing } from '../../src/constants/theme';
import { formGuideOf } from '../../src/domain/formGuides';
import { formatDateJa } from '../../src/lib/date';
import {
  addSet,
  deleteSet,
  estimate1RM,
  lastSession,
  listExercises,
  setsOf,
} from '../../src/lib/workouts';
import type { Exercise, WorkoutDay, WorkoutLog } from '../../src/types';

const DAY_LABEL: Record<WorkoutDay, string> = {
  push: 'Push（胸・肩・三頭）',
  pull: 'Pull（背中・二頭）',
  legs: 'Legs（脚・体幹）',
};

export default function WorkoutScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ date: string; day?: string }>();
  const date = params.date;
  const day = (params.day ?? 'push') as WorkoutDay;

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: `${formatDateJa(date)} ${DAY_LABEL[day]}` });
  }, [navigation, date, day]);

  useEffect(() => {
    listExercises(db, day).then(setExercises);
  }, [db, day]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {exercises.map((ex) => (
        <ExerciseCard
          key={ex.id}
          exercise={ex}
          date={date}
          open={openId === ex.id}
          onToggle={() => setOpenId(openId === ex.id ? null : ex.id)}
        />
      ))}
    </ScrollView>
  );
}

function ExerciseCard({
  exercise,
  date,
  open,
  onToggle,
}: {
  exercise: Exercise;
  date: string;
  open: boolean;
  onToggle: () => void;
}) {
  const db = useSQLiteContext();
  const [sets, setSets] = useState<WorkoutLog[]>([]);
  const [prev, setPrev] = useState<{ date: string; sets: { weight: number; reps: number }[] } | null>(
    null
  );
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(10);

  const load = useCallback(async () => {
    const [mine, last] = await Promise.all([
      setsOf(db, exercise.id, date),
      lastSession(db, exercise.id, date),
    ]);
    setSets(mine);
    setPrev(last);

    // 初期値は「今日の最後のセット」→「前回の最後のセット」の順で決める
    const base = mine.at(-1) ?? last?.sets.at(-1);
    if (base) {
      setWeight(base.weight);
      setReps(base.reps);
    }
  }, [db, exercise.id, date]);

  useEffect(() => {
    load();
  }, [load]);

  const onAdd = async () => {
    await addSet(db, date, exercise.id, weight, reps);
    await load();
  };

  const onRemove = async (id: number) => {
    await deleteSet(db, id);
    await load();
  };

  const guide = formGuideOf(exercise.name);
  const unit = exercise.perHand ? 'kg（片手）' : 'kg';
  const prevText = prev
    ? `前回 ${prev.date.slice(5).replace('-', '/')}　${prev.sets
        .map((s) => `${s.weight}×${s.reps}`)
        .join(' / ')}`
    : '記録なし';

  return (
    <View style={styles.card}>
      <Pressable onPress={onToggle} style={styles.cardHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.exName}>
            {exercise.name}
            {guide && <Text style={styles.formBadge}>　▶ フォーム</Text>}
          </Text>
          <Text style={styles.prev}>{prevText}</Text>
        </View>
        <Text style={styles.count}>{sets.length > 0 ? `${sets.length}セット` : ''}</Text>
      </Pressable>

      {open && (
        <View style={styles.editor}>
          {guide && (
            <View style={styles.form}>
              <View style={styles.formHead}>
                <Text style={styles.formLabel}>フォーム</Text>
                <Text style={styles.muscle}>{exercise.muscle}</Text>
              </View>
              <FormVideo source={guide.video} />
              {guide.cues?.map((c) => (
                <Text key={c} style={styles.cue}>
                  ・{c}
                </Text>
              ))}
            </View>
          )}

          <Stepper
            label={`重量 ${unit}`}
            value={weight}
            step={exercise.step}
            onChange={(v) => setWeight(Math.max(0, v))}
            format={(v) => String(v)}
          />
          <Stepper
            label="回数"
            value={reps}
            step={1}
            onChange={(v) => setReps(Math.max(1, v))}
            format={(v) => String(v)}
          />

          <Pressable onPress={onAdd} style={styles.addBtn}>
            <Text style={styles.addText}>セット {sets.length + 1} を記録</Text>
          </Pressable>

          {sets.map((s) => (
            <View key={s.id} style={styles.setRow}>
              <Text style={styles.setText}>
                {s.setNo}　{s.weight}kg × {s.reps}回
              </Text>
              <Text style={styles.rm}>1RM {estimate1RM(s.weight, s.reps)}</Text>
              <Pressable onPress={() => onRemove(s.id)} hitSlop={10}>
                <Text style={styles.remove}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Stepper({
  label,
  value,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.stepControls}>
        <Pressable onPress={() => onChange(round(value - step))} style={styles.stepBtn}>
          <Text style={styles.stepBtnText}>−</Text>
        </Pressable>
        <Text style={styles.stepValue}>{format(value)}</Text>
        <Pressable onPress={() => onChange(round(value + step))} style={styles.stepBtn}>
          <Text style={styles.stepBtnText}>＋</Text>
        </Pressable>
      </View>
    </View>
  );
}

function round(v: number): number {
  return Math.round(v * 10) / 10;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg },
  exName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  formBadge: { color: colors.accent, fontSize: 12, fontWeight: '400' },
  form: { gap: spacing.sm, marginBottom: spacing.xs },
  formHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  formLabel: { color: colors.textDim, fontSize: 13 },
  muscle: {
    color: colors.text,
    fontSize: 11,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  cue: { color: colors.text, fontSize: 13, lineHeight: 19 },
  prev: { color: colors.textDim, fontSize: 12, marginTop: 4 },
  count: { color: colors.done, fontSize: 12 },
  editor: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepLabel: { color: colors.textDim, fontSize: 14 },
  stepControls: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.text, fontSize: 24, fontWeight: '600' },
  stepValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    minWidth: 68,
    textAlign: 'center',
  },
  addBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  addText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  setText: { color: colors.text, flex: 1 },
  rm: { color: colors.textDim, fontSize: 12 },
  remove: { color: colors.textDim, fontSize: 15 },
});
