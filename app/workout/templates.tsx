import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius, spacing, tint } from '../../src/constants/theme';
import { formGuideOf } from '../../src/domain/formGuides';
import { today } from '../../src/lib/date';
import {
  type WorkoutTemplate,
  addExerciseToTemplate,
  allExercises,
  archiveTemplate,
  createExercise,
  createTemplate,
  moveExerciseInTemplate,
  moveTemplate,
  removeExerciseFromTemplate,
  templateExercises,
  templateForDate,
  updateTemplate,
} from '../../src/lib/templates';
import type { Exercise } from '../../src/types';

/**
 * トレーニングのテンプレートと回す順番の編集（画面案 v2）。
 * 並べ替えは ↑↓ のボタン（ドラッグより押し間違いが少なく、読み上げでも使える）
 */
export default function TemplatesScreen() {
  const db = useSQLiteContext();
  const [list, setList] = useState<WorkoutTemplate[]>([]);
  const [todayId, setTodayId] = useState<number | null>(null);
  const [nextId, setNextId] = useState<number | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<WorkoutTemplate | 'new' | null>(null);

  const load = useCallback(async () => {
    const t = await templateForDate(db, today());
    setList(t.all);
    setTodayId(t.today?.id ?? null);
    setNextId(t.next?.id ?? null);
  }, [db]);

  const loadExercises = useCallback(
    async (id: number | null) => {
      setExercises(id != null ? await templateExercises(db, id) : []);
    },
    [db]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const toggle = async (id: number) => {
    const next = openId === id ? null : id;
    setOpenId(next);
    await loadExercises(next);
  };

  const onMoveTemplate = async (id: number, dir: -1 | 1) => {
    await moveTemplate(db, list, id, dir);
    await load();
  };

  const onMoveExercise = async (exId: number, dir: -1 | 1) => {
    if (openId == null) return;
    await moveExerciseInTemplate(db, openId, exercises, exId, dir);
    await loadExercises(openId);
  };

  const onRemoveExercise = (ex: Exercise) => {
    if (openId == null) return;
    Alert.alert('テンプレートから外しますか', `${ex.name}（記録は残ります）`, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await removeExerciseFromTemplate(db, openId, ex.id);
          await loadExercises(openId);
          await load();
        },
      },
    ]);
  };

  const onArchive = (t: WorkoutTemplate) => {
    Alert.alert('テンプレートを消しますか', `${t.name}（これまでの記録は残ります）`, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '消す',
        style: 'destructive',
        onPress: async () => {
          await archiveTemplate(db, t.id);
          setOpenId(null);
          await load();
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.section}>回す順番（最後に記録したものの次をやる）</Text>
        <View style={styles.order}>
          {list.map((t, i) => (
            <View key={t.id} style={styles.orderItem}>
              {i > 0 && <Text style={styles.orderArrow}>›</Text>}
              <View
                style={[
                  styles.step,
                  t.id === todayId && { borderColor: colors.gym, backgroundColor: tint(colors.gym, 0.12) },
                ]}
              >
                <Text style={styles.stepName} numberOfLines={1}>
                  {t.name}
                </Text>
                <Text style={[styles.stepSub, t.id === todayId && { color: '#d9cfff' }]}>
                  {t.id === todayId ? '今日' : t.id === nextId ? '次' : ''}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <Text style={styles.note}>休んでも順番は飛ばない。並べ替えは各テンプレートの ↑↓ で</Text>

        {list.map((t, i) => {
          const open = openId === t.id;
          return (
            <View key={t.id} style={[styles.card, open && styles.cardOpen]}>
              <View style={styles.cardHead}>
                <Pressable
                  onPress={() => toggle(t.id)}
                  style={{ flex: 1, paddingVertical: spacing.sm }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                >
                  <Text style={styles.tName}>{t.name}</Text>
                  <Text style={styles.tSub}>
                    {t.note ? `${t.note}　` : ''}
                    {t.exerciseCount}種目
                  </Text>
                </Pressable>
                <IconBtn label={`${t.name}を前へ`} text="↑" disabled={i === 0} onPress={() => onMoveTemplate(t.id, -1)} />
                <IconBtn
                  label={`${t.name}を後ろへ`}
                  text="↓"
                  disabled={i === list.length - 1}
                  onPress={() => onMoveTemplate(t.id, 1)}
                />
              </View>

              {open && (
                <>
                  {exercises.map((ex, k) => (
                    <View key={ex.id} style={styles.exRow}>
                      <Text style={styles.exName} numberOfLines={1}>
                        {ex.name}
                      </Text>
                      <Text
                        style={[
                          styles.kind,
                          formGuideOf(ex.name)?.video != null && { color: '#d9cfff', backgroundColor: tint(colors.gym, 0.14) },
                        ]}
                      >
                        {formGuideOf(ex.name)?.video ? '動画' : ex.perHand ? 'ダンベル' : 'マシン'}
                      </Text>
                      <IconBtn label={`${ex.name}を上へ`} text="↑" disabled={k === 0} onPress={() => onMoveExercise(ex.id, -1)} />
                      <IconBtn
                        label={`${ex.name}を下へ`}
                        text="↓"
                        disabled={k === exercises.length - 1}
                        onPress={() => onMoveExercise(ex.id, 1)}
                      />
                      <IconBtn label={`${ex.name}を外す`} text="✕" onPress={() => onRemoveExercise(ex)} />
                    </View>
                  ))}
                  <Pressable onPress={() => setAdding(true)} style={styles.rowBtn} accessibilityRole="button">
                    <Text style={styles.rowBtnText}>＋ 種目を追加</Text>
                  </Pressable>
                  <View style={styles.cardFoot}>
                    <Pressable onPress={() => setEditing(t)} hitSlop={8} accessibilityRole="button">
                      <Text style={styles.footLink}>名前を変える</Text>
                    </Pressable>
                    <Pressable onPress={() => onArchive(t)} hitSlop={8} accessibilityRole="button">
                      <Text style={[styles.footLink, { color: colors.miss }]}>このテンプレートを消す</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          );
        })}

        <Pressable onPress={() => setEditing('new')} style={styles.newBtn} accessibilityRole="button">
          <Text style={styles.newBtnText}>＋ テンプレートを作る</Text>
        </Pressable>
      </ScrollView>

      <ExercisePicker
        visible={adding}
        exclude={exercises.map((e) => e.id)}
        onClose={() => setAdding(false)}
        onPick={async (exId) => {
          if (openId == null) return;
          await addExerciseToTemplate(db, openId, exId);
          await loadExercises(openId);
          await load();
        }}
      />
      <NameSheet
        target={editing}
        onClose={() => setEditing(null)}
        onSave={async (name, note) => {
          if (editing === 'new') {
            const id = await createTemplate(db, name, note);
            await load();
            setOpenId(id);
            await loadExercises(id);
          } else if (editing) {
            await updateTemplate(db, editing.id, name, note);
            await load();
          }
          setEditing(null);
        }}
      />
    </View>
  );
}

function IconBtn({ label, text, onPress, disabled }: { label: string; text: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.iconBtn, disabled && { opacity: 0.3 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Text style={styles.iconText}>{text}</Text>
    </Pressable>
  );
}

function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="閉じる" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="閉じる">
              <Text style={styles.iconText}>✕</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** 種目を選んで足す。無い種目はその場で作れる */
function ExercisePicker({
  visible,
  exclude,
  onClose,
  onPick,
}: {
  visible: boolean;
  exclude: number[];
  onClose: () => void;
  onPick: (id: number) => Promise<void>;
}) {
  const db = useSQLiteContext();
  const [all, setAll] = useState<Exercise[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'machine' | 'dumbbell'>('machine');

  useEffect(() => {
    if (visible) allExercises(db).then(setAll);
  }, [db, visible]);

  const candidates = all.filter((e) => !exclude.includes(e.id));

  const create = async () => {
    const n = name.trim();
    if (!n) return;
    if (all.some((e) => e.name === n)) {
      Alert.alert('同じ名前の種目があります', n);
      return;
    }
    const id = await createExercise(db, n, kind, '');
    setName('');
    await onPick(id);
    setAll(await allExercises(db));
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="種目を追加">
      {candidates.map((e) => (
        <Pressable
          key={e.id}
          onPress={() => onPick(e.id)}
          style={styles.pickRow}
          accessibilityRole="button"
          accessibilityLabel={`${e.name}を追加`}
        >
          <Text style={styles.exName}>{e.name}</Text>
          <Text style={styles.pickSub}>{e.muscle}</Text>
        </Pressable>
      ))}
      {candidates.length === 0 && <Text style={styles.note}>追加できる種目はすべて入っています</Text>}

      <Text style={[styles.section, { marginTop: spacing.lg }]}>新しい種目を作る</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="種目の名前"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <View style={styles.kindRow}>
        {(
          [
            ['machine', 'マシン（5kg刻み）'],
            ['dumbbell', 'ダンベル（1kg刻み・片手）'],
          ] as const
        ).map(([k, label]) => (
          <Pressable
            key={k}
            onPress={() => setKind(k)}
            style={[styles.kindBtn, kind === k && { backgroundColor: colors.accent, borderColor: colors.accent }]}
            accessibilityRole="radio"
            accessibilityState={{ checked: kind === k }}
          >
            <Text style={[styles.kindText, kind === k && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={create} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>作って追加</Text>
      </Pressable>
    </Sheet>
  );
}

/** テンプレートの名前と説明（新しく作る／名前を変える） */
function NameSheet({
  target,
  onClose,
  onSave,
}: {
  target: WorkoutTemplate | 'new' | null;
  onClose: () => void;
  onSave: (name: string, note: string) => void;
}) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [shownFor, setShownFor] = useState<typeof target>(null);

  // 開くたびに、対象の今の名前（新規は空）で始める
  if (target !== shownFor) {
    setShownFor(target);
    setName(target && target !== 'new' ? target.name : '');
    setNote(target && target !== 'new' ? target.note : '');
  }

  return (
    <Sheet visible={target !== null} onClose={onClose} title={target === 'new' ? 'テンプレートを作る' : '名前を変える'}>
      <Text style={styles.fieldLabel}>名前</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="例：上半身"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Text style={styles.fieldLabel}>説明（任意）</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="例：胸・背中・腕"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Pressable
        onPress={() => name.trim() && onSave(name.trim(), note.trim())}
        style={[styles.primary, !name.trim() && { opacity: 0.4 }]}
        accessibilityRole="button"
      >
        <Text style={styles.primaryText}>{target === 'new' ? '作る' : '保存'}</Text>
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl * 2 },
  section: { color: colors.textDim, fontSize: font.small, marginBottom: spacing.sm },
  note: { color: colors.muted, fontSize: font.tiny, marginTop: spacing.sm, marginBottom: spacing.lg },
  order: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: spacing.sm },
  orderItem: { flexDirection: 'row', alignItems: 'center' },
  orderArrow: { color: colors.muted, fontSize: 18, marginHorizontal: 6 },
  step: {
    minWidth: 84,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  stepName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  stepSub: { color: colors.textDim, fontSize: 11, minHeight: 14 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: spacing.sm, overflow: 'hidden' },
  cardOpen: { borderWidth: 1, borderColor: tint(colors.gym, 0.45) },
  cardHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md + 2, paddingRight: spacing.xs, minHeight: 62 },
  tName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  tSub: { color: colors.textDim, fontSize: font.tiny, marginTop: 2 },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 48,
    paddingLeft: spacing.md + 2,
    paddingRight: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  exName: { flex: 1, color: colors.text, fontSize: 14 },
  kind: {
    color: colors.textDim,
    backgroundColor: colors.cardAlt,
    fontSize: 11,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
    marginRight: spacing.xs,
  },
  iconBtn: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  iconText: { color: colors.textDim, fontSize: 16 },
  rowBtn: { height: 48, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: colors.border },
  rowBtnText: { color: colors.gym, fontSize: 14, fontWeight: '700' },
  cardFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footLink: { color: colors.textDim, fontSize: font.tiny, textDecorationLine: 'underline' },
  newBtn: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#4a5160',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  newBtnText: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    maxHeight: '88%',
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  sheetTitle: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '700' },
  pickRow: { minHeight: 52, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  pickSub: { color: colors.textDim, fontSize: 11, marginTop: 1 },
  input: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.text,
    fontSize: 16,
  },
  fieldLabel: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.md, marginBottom: 4 },
  kindRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  kindBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  kindText: { color: colors.textDim, fontSize: 12, textAlign: 'center' },
  primary: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  primaryText: { color: '#fff', fontSize: font.body, fontWeight: '700' },
});
