import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormVideo } from '../../src/components/FormVideo';
import { CheckIcon } from '../../src/components/TabIcons';
import { colors, font, radius, spacing, tint } from '../../src/constants/theme';
import { activityOf } from '../../src/domain/activities';
import { formGuideOf } from '../../src/domain/formGuides';
import { setItemDone } from '../../src/lib/planEdits';
import { getPlanItems } from '../../src/lib/plans';
import { formatDateJa } from '../../src/lib/date';
import {
  type WorkoutTemplate,
  templateExercises,
  templateForDate,
} from '../../src/lib/templates';
import { addSet, deleteSet, estimate1RM, lastSession, setsOf } from '../../src/lib/workouts';
import type { Exercise, WorkoutLog } from '../../src/types';

const md = (d: string) => d.slice(5).replace('-', '/');

/**
 * トレーニングの画面（画面案 v2）。今日の予定の「ジム」を押すと開く。
 * 上に今日のテンプレート（押すと切り替え）と回す順番、何種目やったか。
 * 種目ごとに、動き（動画か要点）・前回の値・今日のセットを1枚にまとめ、開いた種目で記録する
 */
export default function WorkoutScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ date: string; template?: string }>();
  const date = params.date;

  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [current, setCurrent] = useState<WorkoutTemplate | null>(null);
  const [info, setInfo] = useState<{ lastName?: string; lastDate?: string; nextName?: string }>({});
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [openId, setOpenId] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  // 今のテンプレート。画面に戻ったときに、選んでいたテンプレートのまま読み直すために使う
  // （state だと useFocusEffect の中で最初の値のままになり、テンプレートの編集から戻ると選択が外れていた）
  const currentRef = useRef<WorkoutTemplate | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: `ジム　${formatDateJa(date)}` });
  }, [navigation, date]);

  /** 種目ごとのセット数を読み、その日の筋トレの予定の項目の完了を合わせる（1セットでも記録があれば完了） */
  const loadCounts = useCallback(async () => {
    const rows = await db.getAllAsync<{ exercise_id: number; n: number }>(
      'SELECT exercise_id, COUNT(*) AS n FROM workout_logs WHERE date = ? GROUP BY exercise_id',
      [date]
    );
    setCounts(Object.fromEntries(rows.map((r) => [r.exercise_id, r.n])));
    const item = (await getPlanItems(db, date)).find((i) => activityOf(i.kind).recorder.kind === 'sets');
    const has = rows.length > 0;
    if (item && item.done !== has) await setItemDone(db, date, item.id, has);
  }, [db, date]);

  /** テンプレートを決めて種目を読む。chosenId を渡すとそのテンプレート、無ければその日のテンプレート */
  const load = useCallback(
    async (chosenId?: number) => {
      const t = await templateForDate(db, date);
      setTemplates(t.all);
      const wanted = chosenId ?? (params.template ? Number(params.template) : undefined);
      const cur = (wanted != null && t.all.find((x) => x.id === wanted)) || t.today;
      currentRef.current = cur ?? null;
      setCurrent(cur ?? null);
      const next = cur ? t.all[(t.all.findIndex((x) => x.id === cur.id) + 1) % t.all.length] : null;
      setInfo({ lastName: t.last?.template.name, lastDate: t.last?.date, nextName: next?.name });
      // セット数を先に読む（後だと、記録済みの種目が最初に開いてしまう）
      await loadCounts();
      setExercises(cur ? await templateExercises(db, cur.id) : []);
    },
    [db, date, params.template, loadCounts]
  );

  useFocusEffect(
    useCallback(() => {
      load(currentRef.current?.id);
    }, [load])
  );

  // 最初に開く種目：まだ記録していない最初の種目
  useEffect(() => {
    if (openId == null && exercises.length > 0) {
      setOpenId((exercises.find((e) => !counts[e.id]) ?? exercises[0]).id);
    }
  }, [exercises, counts, openId]);

  const done = exercises.filter((e) => counts[e.id]).length;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {current ? (
          <>
            <View style={styles.headRow}>
              <Pressable
                onPress={() => setPicking(true)}
                style={styles.chip}
                accessibilityRole="button"
                accessibilityLabel={`テンプレート：${current.name}（押すと切り替え）`}
              >
                <Text style={styles.chipText}>{current.name}</Text>
                <Text style={styles.chipCaret}>▾</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.headNote}>
                  {current.note ? `${current.note}　` : ''}
                  {exercises.length}種目
                </Text>
                <Text style={styles.headSub}>
                  {info.lastName ? `前回は ${md(info.lastDate!)} の ${info.lastName}。` : ''}
                  {info.nextName ? `この次は ${info.nextName}` : ''}
                </Text>
              </View>
            </View>
            <View style={styles.progressRow}>
              <View style={styles.progress}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${exercises.length ? (done / exercises.length) * 100 : 0}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {done} / {exercises.length} 種目
              </Text>
            </View>

            {exercises.map((ex) => (
              <ExerciseCard
                key={ex.id}
                exercise={ex}
                date={date}
                templateId={current.id}
                open={openId === ex.id}
                onToggle={() => setOpenId(openId === ex.id ? null : ex.id)}
                onChanged={loadCounts}
              />
            ))}
            {exercises.length === 0 && (
              <Text style={styles.empty}>このテンプレートには種目がありません。テンプレートの編集で足せます。</Text>
            )}
          </>
        ) : (
          <Text style={styles.empty}>テンプレートがありません。テンプレートの編集で作れます。</Text>
        )}

        <Pressable
          onPress={() => router.push('/workout/templates')}
          style={styles.editLink}
          accessibilityRole="button"
        >
          <Text style={styles.editLinkText}>テンプレートと順番を編集</Text>
        </Pressable>
      </ScrollView>

      <TemplatePicker
        visible={picking}
        templates={templates}
        currentId={current?.id ?? null}
        onClose={() => setPicking(false)}
        onPick={(t) => {
          setPicking(false);
          setOpenId(null);
          load(t.id);
        }}
      />
    </View>
  );
}

function TemplatePicker({
  visible,
  templates,
  currentId,
  onClose,
  onPick,
}: {
  visible: boolean;
  templates: WorkoutTemplate[];
  currentId: number | null;
  onClose: () => void;
  onPick: (t: WorkoutTemplate) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="閉じる" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Text style={styles.sheetTitle}>今日やるテンプレート</Text>
          {templates.map((t) => {
            const on = t.id === currentId;
            return (
              <Pressable
                key={t.id}
                onPress={() => onPick(t)}
                style={[styles.pickRow, on && { borderColor: colors.gym, backgroundColor: tint(colors.gym, 0.12) }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={styles.pickName}>{t.name}</Text>
                <Text style={styles.pickSub}>
                  {t.note ? `${t.note}　` : ''}
                  {t.exerciseCount}種目
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

function ExerciseCard({
  exercise,
  date,
  templateId,
  open,
  onToggle,
  onChanged,
}: {
  exercise: Exercise;
  date: string;
  templateId: number;
  open: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const db = useSQLiteContext();
  const [sets, setSets] = useState<WorkoutLog[]>([]);
  const [prev, setPrev] = useState<{ date: string; sets: { weight: number; reps: number }[] } | null>(null);
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(10);

  const load = useCallback(async () => {
    const [mine, last] = await Promise.all([setsOf(db, exercise.id, date), lastSession(db, exercise.id, date)]);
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
    await addSet(db, date, exercise.id, weight, reps, templateId);
    await load();
    onChanged();
  };

  const onRemove = (s: WorkoutLog) => {
    Alert.alert('このセットを消しますか', `${s.setNo}セット目　${s.weight}kg × ${s.reps}回`, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '消す',
        style: 'destructive',
        onPress: async () => {
          await deleteSet(db, s.id);
          await load();
          onChanged();
        },
      },
    ]);
  };

  const guide = formGuideOf(exercise.name);
  const unit = exercise.perHand ? 'kg（片手）' : 'kg';
  const fmt = (list: { weight: number; reps: number }[]) => list.map((s) => `${s.weight}×${s.reps}`).join('・');
  const summary =
    sets.length > 0
      ? `今日 ${fmt(sets)}`
      : prev
        ? `前回 ${md(prev.date)}　${fmt(prev.sets)}`
        : '記録なし';

  return (
    <View style={[styles.card, open && styles.cardOpen]}>
      <Pressable
        onPress={onToggle}
        style={styles.cardHead}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${exercise.name}（${summary}）`}
      >
        {!open && (
          <View style={[styles.thumb, sets.length > 0 && { backgroundColor: colors.done }]}>
            {sets.length > 0 ? (
              <CheckIcon color={colors.bg} size={18} />
            ) : guide?.video ? (
              <Text style={styles.thumbPlay}>▶</Text>
            ) : (
              <Text style={styles.thumbText}>{guide ? '要点' : ''}</Text>
            )}
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.exName, open && styles.exNameOpen]}>{exercise.name}</Text>
          <Text style={styles.exSub} numberOfLines={open ? 2 : 1}>
            {open ? `${exercise.muscle}　` : ''}
            {open && sets.length > 0 && prev ? `前回 ${md(prev.date)}　${fmt(prev.sets)}` : summary}
          </Text>
        </View>
      </Pressable>

      {open && (
        <View style={styles.editor}>
          {guide?.video && <FormVideo source={guide.video} />}
          {guide && guide.cues.length > 0 && (
            <View style={styles.cues}>
              {guide.cues.map((c) => (
                <View key={c} style={styles.cueRow}>
                  <Text style={styles.cueDot}>•</Text>
                  <Text style={styles.cue}>{c}</Text>
                </View>
              ))}
            </View>
          )}

          <Stepper
            label={`重量 ${unit}`}
            value={weight}
            step={exercise.step}
            onChange={(v) => setWeight(Math.max(0, v))}
          />
          <Stepper label="回数" value={reps} step={1} onChange={(v) => setReps(Math.max(1, v))} />

          <Pressable onPress={onAdd} style={styles.addBtn} accessibilityRole="button">
            <Text style={styles.addText}>セット {sets.length + 1} を記録</Text>
          </Pressable>

          {sets.length > 0 && (
            <View style={styles.sets}>
              {sets.map((s) => (
                <Pressable
                  key={s.id}
                  onLongPress={() => onRemove(s)}
                  style={styles.setChip}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.setNo}セット目 ${s.weight}kg ${s.reps}回（長押しで消す）`}
                >
                  <Text style={styles.setChipText}>
                    {s.weight}×{s.reps}
                  </Text>
                  <Text style={styles.setChipSub}>1RM {estimate1RM(s.weight, s.reps)}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {sets.length > 0 && <Text style={styles.hint}>セットを長押しすると消せます</Text>}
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
}: {
  label: string;
  value: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const round = (v: number) => Math.round(v * 10) / 10;
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.stepControls}>
        <Pressable
          onPress={() => onChange(round(value - step))}
          style={styles.stepBtn}
          accessibilityRole="button"
          accessibilityLabel={`${label}を${step}減らす`}
        >
          <Text style={styles.stepBtnText}>−</Text>
        </Pressable>
        <Text style={styles.stepValue}>{value}</Text>
        <Pressable
          onPress={() => onChange(round(value + step))}
          style={styles.stepBtn}
          accessibilityRole="button"
          accessibilityLabel={`${label}を${step}増やす`}
        >
          <Text style={styles.stepBtnText}>＋</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl * 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.gym,
    borderRadius: radius.md,
    height: 46,
    paddingHorizontal: spacing.lg,
  },
  chipText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  chipCaret: { color: '#fff', fontSize: 12 },
  headNote: { color: colors.text, fontSize: font.small },
  headSub: { color: colors.textDim, fontSize: font.tiny, marginTop: 2 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.md },
  progress: { flex: 1, height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.gym },
  progressText: { color: colors.textDim, fontSize: font.tiny, fontVariant: ['tabular-nums'] },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: spacing.sm, overflow: 'hidden' },
  cardOpen: { borderWidth: 1, borderColor: tint(colors.gym, 0.45) },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md + 2, minHeight: 62 },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbPlay: { color: colors.textDim, fontSize: 14 },
  thumbText: { color: colors.textDim, fontSize: 10 },
  exName: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  exNameOpen: { fontSize: 18, fontWeight: '700' },
  exSub: { color: colors.textDim, fontSize: font.tiny, marginTop: 2, fontVariant: ['tabular-nums'] },
  editor: { paddingHorizontal: spacing.md + 2, paddingBottom: spacing.md + 2, gap: spacing.md },
  cues: { gap: 2 },
  cueRow: { flexDirection: 'row', gap: spacing.sm },
  cueDot: { color: colors.gym, fontSize: font.small, lineHeight: 20 },
  cue: { flex: 1, color: colors.text, fontSize: font.small, lineHeight: 20 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepLabel: { color: colors.textDim, fontSize: 14 },
  stepControls: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.text, fontSize: 24, fontWeight: '600' },
  stepValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    minWidth: 64,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  addBtn: { backgroundColor: colors.gym, borderRadius: radius.md, height: 52, alignItems: 'center', justifyContent: 'center' },
  addText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  setChip: {
    backgroundColor: tint(colors.gym, 0.14),
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    alignItems: 'center',
  },
  setChipText: { color: '#d9cfff', fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  setChipSub: { color: colors.textDim, fontSize: 10 },
  hint: { color: colors.muted, fontSize: 11 },
  empty: { color: colors.textDim, fontSize: font.small, marginTop: spacing.lg, lineHeight: 20 },
  editLink: { alignItems: 'center', paddingVertical: spacing.lg, marginTop: spacing.sm },
  editLinkText: { color: colors.textDim, fontSize: font.small, textDecorationLine: 'underline' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sheetTitle: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: spacing.xs },
  pickRow: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 56,
  },
  pickName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  pickSub: { color: colors.textDim, fontSize: font.tiny, marginTop: 2 },
});
