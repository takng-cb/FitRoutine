import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius, spacing } from '../../src/constants/theme';
import { type FoodWithUse, createFood, deleteFood, listAllFoods, updateFood } from '../../src/lib/meals';

const EMPTY = { name: '', kcal: '', protein: '', fat: '', carbs: '' };
const fmt = (v: number | null) => (v == null ? '' : String(v));

/**
 * よく食べるものの一覧（2027-01-01 利用者の希望）。追加・直す・消す。
 * 食事の画面の「よく食べるもの」の横、記録タブの食事から開く
 */
export default function FoodsScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [foods, setFoods] = useState<FoodWithUse[]>([]);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<FoodWithUse | 'new' | null>(null);

  const load = useCallback(async () => {
    setFoods(await listAllFoods(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const shown = query.trim() ? foods.filter((f) => f.name.includes(query.trim())) : foods;

  const onDelete = (f: FoodWithUse) => {
    Alert.alert('よく食べるものから消しますか', `${f.name}（これまでの食事の記録は残ります）`, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '消す',
        style: 'destructive',
        onPress: async () => {
          await deleteFood(db, f.id);
          setEditing(null);
          await load();
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="名前でさがす"
          placeholderTextColor={colors.muted}
          style={styles.search}
          accessibilityLabel="名前でさがす"
        />
        <Text style={styles.count}>
          {foods.length}品（よく使う順）　押すと直す・消す
        </Text>

        <View style={styles.list}>
          {shown.map((f, i) => (
            <Pressable
              key={f.id}
              onPress={() => setEditing(f)}
              style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { backgroundColor: colors.cardAlt }]}
              accessibilityRole="button"
              accessibilityLabel={`${f.name}を直す`}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{f.name}</Text>
                <Text style={styles.sub}>
                  P {f.protein}・F {f.fat}・C {f.carbs ?? '—'}
                  {f.useCount > 0 ? `　${f.useCount}回記録` : ''}
                </Text>
              </View>
              <Text style={styles.kcal}>{Math.round(f.kcal)} kcal</Text>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
          ))}
          {shown.length === 0 && (
            <Text style={styles.empty}>{foods.length === 0 ? 'まだ登録がありません' : '見つかりません'}</Text>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable onPress={() => setEditing('new')} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryText}>＋ よく食べるものを登録</Text>
        </Pressable>
      </View>

      <FoodSheet
        target={editing}
        onClose={() => setEditing(null)}
        onDelete={onDelete}
        onSave={async (d) => {
          const ok = editing === 'new' ? await createFood(db, d) : editing ? await updateFood(db, editing.id, d) : false;
          if (!ok) {
            Alert.alert('同じ名前の品があります', d.name);
            return;
          }
          setEditing(null);
          await load();
        }}
      />
    </View>
  );
}

function FoodSheet({
  target,
  onClose,
  onSave,
  onDelete,
}: {
  target: FoodWithUse | 'new' | null;
  onClose: () => void;
  onSave: (d: { name: string; kcal: number; protein: number; fat: number; carbs: number | null }) => void;
  onDelete: (f: FoodWithUse) => void;
}) {
  const insets = useSafeAreaInsets();
  const [v, setV] = useState(EMPTY);

  useEffect(() => {
    if (target === 'new') setV(EMPTY);
    else if (target)
      setV({
        name: target.name,
        kcal: fmt(target.kcal),
        protein: fmt(target.protein),
        fat: fmt(target.fat),
        carbs: fmt(target.carbs),
      });
  }, [target]);

  const save = () => {
    const name = v.name.trim();
    const kcal = Number(v.kcal);
    if (!name || v.kcal.trim() === '' || !Number.isFinite(kcal)) {
      Alert.alert('名前と kcal を入れてください');
      return;
    }
    onSave({
      name,
      kcal,
      protein: Number(v.protein) || 0,
      fat: Number(v.fat) || 0,
      carbs: v.carbs.trim() === '' ? null : Number(v.carbs) || 0,
    });
  };

  return (
    <Modal visible={target !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="閉じる" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{target === 'new' ? 'よく食べるものを登録' : '直す'}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="閉じる">
              <Text style={styles.arrow}>✕</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>名前（量も入れると分かりやすい）</Text>
            <TextInput
              value={v.name}
              onChangeText={(t) => setV({ ...v, name: t })}
              placeholder="例：ご飯 150g"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
            <View style={styles.row4}>
              {(
                [
                  ['kcal', 'kcal'],
                  ['protein', 'P g'],
                  ['fat', 'F g'],
                  ['carbs', 'C g'],
                ] as const
              ).map(([k, label]) => (
                <View key={k} style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>{label}</Text>
                  <TextInput
                    value={v[k]}
                    onChangeText={(t) => setV({ ...v, [k]: t })}
                    keyboardType="decimal-pad"
                    style={styles.input}
                    accessibilityLabel={label}
                  />
                </View>
              ))}
            </View>
            <Text style={styles.hint}>P＝たんぱく質、F＝脂質、C＝炭水化物。炭水化物が分からなければ空のままでよい</Text>
            <Pressable onPress={save} style={styles.primary} accessibilityRole="button">
              <Text style={styles.primaryText}>{target === 'new' ? '登録' : '保存'}</Text>
            </Pressable>
            {target && target !== 'new' && (
              <Pressable onPress={() => onDelete(target)} style={styles.delete} accessibilityRole="button">
                <Text style={styles.deleteText}>よく食べるものから消す</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl },
  search: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 16,
  },
  count: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.md, marginBottom: spacing.sm },
  list: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingHorizontal: spacing.md + 2 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  name: { color: colors.text, fontSize: font.body },
  sub: { color: colors.textDim, fontSize: font.tiny, marginTop: 2, fontVariant: ['tabular-nums'] },
  kcal: { color: colors.meal, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  arrow: { color: colors.muted, fontSize: 20 },
  empty: { color: colors.textDim, fontSize: font.small, padding: spacing.lg },
  bottom: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  primary: {
    backgroundColor: colors.meal,
    borderRadius: radius.md,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  primaryText: { color: '#1a1204', fontSize: font.body, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    maxHeight: '88%',
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  sheetTitle: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '700' },
  fieldLabel: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.md, marginBottom: 4 },
  input: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.text,
    fontSize: 16,
  },
  row4: { flexDirection: 'row', gap: spacing.sm },
  hint: { color: colors.muted, fontSize: 11, marginTop: spacing.sm },
  delete: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  deleteText: { color: colors.miss, fontSize: font.small, textDecorationLine: 'underline' },
});
