import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../constants/theme';
import { SCHEDULABLE_ACTIVITIES } from '../domain/activities';
import { pickTime } from '../lib/timePicker';
import { MEAL_SLOTS } from '../lib/meals';
import type { ItemKind, MealSlot, TemplateItem, WorkoutDay } from '../types';

type Props = {
  visible: boolean;
  onClose: () => void;
  onAdd: (item: TemplateItem) => void;
};

const WORKOUT_DAYS: { id: WorkoutDay; label: string }[] = [
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'legs', label: 'Legs' },
];

/**
 * 予定に1項目足す画面。
 * 選択肢は活動の宣言（src/domain/activities.ts）から作るので、
 * 活動を増やしてもこの画面は直さなくていい。
 */
export function AddItemModal({ visible, onClose, onAdd }: Props) {
  const [kind, setKind] = useState<ItemKind>(SCHEDULABLE_ACTIVITIES[0].kind);
  const [workoutDay, setWorkoutDay] = useState<WorkoutDay>('push');
  const [mealSlot, setMealSlot] = useState<MealSlot>('snack');
  const [time, setTime] = useState<string | null>(null);
  const [notify, setNotify] = useState(true);
  const [label, setLabel] = useState('');
  const [labelEdited, setLabelEdited] = useState(false);

  const activity = SCHEDULABLE_ACTIVITIES.find((a) => a.kind === kind)!.activity;
  // 分割（Push/Pull/Legs）を選ぶのは、記録の形が sets の活動だけ
  const needsWorkoutDay = activity.recorder.kind === 'sets';
  // 区分（朝食・昼食・夕食・間食）を選ぶのは、記録の形が entries の活動（食事）だけ
  const needsMealSlot = activity.recorder.kind === 'entries';

  const defaultLabel = needsWorkoutDay
    ? `${activity.label}（${WORKOUT_DAYS.find((d) => d.id === workoutDay)!.label}）`
    : needsMealSlot
      ? MEAL_SLOTS.find((m) => m.id === mealSlot)!.label
      : activity.label;

  // 名前を手で変えていなければ、活動や分割に合わせて初期値を追従させる
  useEffect(() => {
    if (!labelEdited) setLabel(defaultLabel);
  }, [defaultLabel, labelEdited]);

  // 開くたびに初期状態へ戻す
  useEffect(() => {
    if (visible) {
      setKind(SCHEDULABLE_ACTIVITIES[0].kind);
      setWorkoutDay('push');
      setMealSlot('snack');
      setTime(null);
      setNotify(true);
      setLabelEdited(false);
    }
  }, [visible]);

  const onPickTime = async () => {
    const t = await pickTime(time);
    if (t !== undefined) setTime(t);
  };

  const submit = () => {
    const name = label.trim() || defaultLabel;
    onAdd({
      time,
      kind,
      label: name,
      workoutDay: needsWorkoutDay ? workoutDay : undefined,
      mealSlot: needsMealSlot ? mealSlot : undefined,
      // 時刻が無い項目は通知できない
      notify: time !== null && notify,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} accessibilityLabel="閉じる" />
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>予定を追加</Text>

            <Text style={styles.section}>活動</Text>
            <View style={styles.chips}>
              {SCHEDULABLE_ACTIVITIES.map(({ kind: k, activity: a }) => (
                <Pressable
                  key={k}
                  onPress={() => setKind(k)}
                  style={[styles.chip, kind === k && { backgroundColor: a.plan.color, borderColor: a.plan.color }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: kind === k }}
                >
                  <Text style={[styles.chipText, kind === k && styles.chipTextActive]}>{a.label}</Text>
                </Pressable>
              ))}
            </View>

            {needsWorkoutDay && (
              <>
                <Text style={styles.section}>分割</Text>
                <View style={styles.chips}>
                  {WORKOUT_DAYS.map((d) => (
                    <Pressable
                      key={d.id}
                      onPress={() => setWorkoutDay(d.id)}
                      style={[styles.chip, workoutDay === d.id && styles.chipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: workoutDay === d.id }}
                    >
                      <Text style={[styles.chipText, workoutDay === d.id && styles.chipTextActive]}>
                        {d.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            {needsMealSlot && (
              <>
                <Text style={styles.section}>区分</Text>
                <View style={styles.chips}>
                  {MEAL_SLOTS.map((m) => (
                    <Pressable
                      key={m.id}
                      onPress={() => setMealSlot(m.id)}
                      style={[styles.chip, mealSlot === m.id && styles.chipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: mealSlot === m.id }}
                    >
                      <Text style={[styles.chipText, mealSlot === m.id && styles.chipTextActive]}>{m.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            <Text style={styles.section}>時刻</Text>
            <View style={styles.timeRow}>
              <Pressable onPress={onPickTime} style={styles.timeBtn} accessibilityRole="button">
                <Text style={styles.timeText}>{time ?? '時間未定'}</Text>
              </Pressable>
              {time !== null && (
                <Pressable onPress={() => setTime(null)} hitSlop={10}>
                  <Text style={styles.link}>時間未定にする</Text>
                </Pressable>
              )}
            </View>
            {time !== null ? (
              <View style={styles.notifyRow}>
                <Text style={styles.notifyLabel}>この時刻に通知する</Text>
                <Switch
                  value={notify}
                  onValueChange={setNotify}
                  trackColor={{ true: colors.accent, false: colors.border }}
                  accessibilityLabel="この時刻に通知する"
                />
              </View>
            ) : (
              <Text style={styles.note}>時間未定の項目は通知しません</Text>
            )}

            <Text style={styles.section}>名前</Text>
            <TextInput
              value={label}
              onChangeText={(t) => {
                setLabel(t);
                setLabelEdited(true);
              }}
              placeholder={defaultLabel}
              placeholderTextColor={colors.textDim}
              style={styles.input}
              accessibilityLabel="名前"
            />

            <View style={styles.actions}>
              <Pressable onPress={onClose} style={[styles.btn, styles.btnGhost]}>
                <Text style={styles.btnGhostText}>やめる</Text>
              </Pressable>
              <Pressable onPress={submit} style={[styles.btn, styles.btnPrimary]}>
                <Text style={styles.btnPrimaryText}>追加する</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  backdropTap: { flex: 1 },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    maxHeight: '85%',
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: spacing.sm },
  section: { color: colors.textDim, fontSize: 13, marginTop: spacing.lg, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 36,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 13 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  timeBtn: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minWidth: 110,
    alignItems: 'center',
  },
  timeText: { color: colors.text, fontSize: 20, fontWeight: '700' },
  link: { color: colors.accent, fontSize: 13 },
  note: { color: colors.textDim, fontSize: 12, marginTop: spacing.sm },
  notifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  notifyLabel: { color: colors.text, fontSize: 14 },
  input: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 16,
  },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  btn: { flex: 1, borderRadius: radius.md, paddingVertical: spacing.lg, alignItems: 'center' },
  btnGhost: { backgroundColor: colors.cardAlt },
  btnGhostText: { color: colors.text, fontWeight: '600' },
  btnPrimary: { backgroundColor: colors.accent },
  btnPrimaryText: { color: '#fff', fontWeight: '700' },
});
