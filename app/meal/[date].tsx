import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../src/constants/theme';
import { formatDateJa } from '../../src/lib/date';
import {
  type Food,
  GEM_PROMPT,
  MEAL_SLOTS,
  type MealDraft,
  type MealEntry,
  addFromFood,
  addMeal,
  getFoods,
  getMeals,
  parseGemAnswer,
  removeMeal,
  saveFood,
  slotLabel,
  totalOf,
} from '../../src/lib/meals';
import { cancelItem } from '../../src/lib/notifications';
import { toggleDone } from '../../src/lib/plans';
import { type MealSlot, NUTRITION_TARGET } from '../../src/types';

/**
 * 1回の食事の記録画面。今日の予定の「朝食・昼食・夕食」を押すと開く（記録タブの食事からも開ける）。
 * 入れ方は3つ：よく食べるものをタップ／Gem の答えを貼り付け／手で入力。
 * 予定の項目から開いたときは、記録が1件以上あればその項目を完了にする
 */
export default function MealScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ date: string; slot?: string; itemId?: string }>();
  const date = params.date;
  const slot = (MEAL_SLOTS.some((s) => s.id === params.slot) ? params.slot : 'snack') as MealSlot;
  const itemId = params.itemId ? Number(params.itemId) : null;

  const [all, setAll] = useState<MealEntry[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [paste, setPaste] = useState('');
  const [drafts, setDrafts] = useState<MealDraft[]>([]);
  const [manual, setManual] = useState({ name: '', kcal: '', protein: '', fat: '' });
  const [keepAsFood, setKeepAsFood] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: `${formatDateJa(date)} ${slotLabel(slot)}` });
  }, [navigation, date, slot]);

  const load = useCallback(async () => {
    setAll(await getMeals(db, date));
    setFoods(await getFoods(db));
  }, [db, date]);

  useEffect(() => {
    load();
  }, [load]);

  /** 記録を変えた後。予定の項目の完了を、この食事の記録があるかどうかに合わせる */
  const afterChange = async () => {
    const list = await getMeals(db, date);
    setAll(list);
    setFoods(await getFoods(db));
    if (itemId != null) {
      const has = list.some((m) => m.slot === slot);
      await toggleDone(db, itemId, has);
      if (has) await cancelItem(date, itemId);
    }
  };

  const onTapFood = async (f: Food) => {
    await addFromFood(db, date, slot, f);
    await afterChange();
  };

  const onRemove = async (id: number) => {
    await removeMeal(db, id);
    await afterChange();
  };

  const onCopyPrompt = async () => {
    await Clipboard.setStringAsync(GEM_PROMPT);
    Alert.alert('質問文をコピーしました', 'Gem の指示に貼り付けて登録してください。登録は最初の1回だけです。');
  };

  const onPasteFromClipboard = async () => {
    const text = await Clipboard.getStringAsync();
    setPaste(text);
    readPaste(text);
  };

  const readPaste = (text: string) => {
    const parsed = parseGemAnswer(text);
    setDrafts(parsed);
    if (text.trim() && parsed.length === 0) {
      Alert.alert('読み取れませんでした', '「#FITROUTINE」と「#END」の行に挟まれた部分を含めて、答えを丸ごと貼り付けてください。');
    }
  };

  const onSaveDrafts = async () => {
    for (const d of drafts) {
      await addMeal(db, date, slot, d);
      if (keepAsFood) await saveFood(db, d);
    }
    setDrafts([]);
    setPaste('');
    await afterChange();
  };

  const onSaveManual = async () => {
    const name = manual.name.trim();
    const kcal = Number(manual.kcal);
    if (!name || !Number.isFinite(kcal) || manual.kcal === '') {
      Alert.alert('品名と kcal を入れてください');
      return;
    }
    const d: MealDraft = { name, kcal, protein: Number(manual.protein) || 0, fat: Number(manual.fat) || 0 };
    await addMeal(db, date, slot, d);
    if (keepAsFood) await saveFood(db, d);
    setManual({ name: '', kcal: '', protein: '', fat: '' });
    await afterChange();
  };

  const here = all.filter((m) => m.slot === slot);
  const slotTotal = totalOf(here);
  const dayTotal = totalOf(all);
  const kcalLeft = NUTRITION_TARGET.kcalMax - dayTotal.kcal;
  const proteinLeft = NUTRITION_TARGET.proteinMin - dayTotal.protein;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {/* この食事と、今日の残り */}
      <View style={styles.card}>
        <Text style={styles.total}>
          {slotLabel(slot)} {Math.round(slotTotal.kcal)} kcal
        </Text>
        <Text style={styles.sub}>
          P {Math.round(slotTotal.protein)}g ／ F {Math.round(slotTotal.fat)}g
        </Text>
        {here.map((m) => (
          <View key={m.id} style={styles.entry}>
            <Text style={styles.entryName}>{m.name}</Text>
            <Text style={styles.entryVal}>{Math.round(m.kcal)}kcal</Text>
            <Pressable onPress={() => onRemove(m.id)} hitSlop={10} accessibilityLabel={`${m.name}を消す`}>
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          </View>
        ))}
        <Text style={styles.dayLine}>
          今日の合計 {Math.round(dayTotal.kcal)} kcal（
          {kcalLeft >= 0 ? `あと ${Math.round(kcalLeft)} kcal` : `${Math.round(-kcalLeft)} kcal 超え`}）／ P{' '}
          {Math.round(dayTotal.protein)}g（{proteinLeft > 0 ? `あと ${Math.round(proteinLeft)}g` : '目標到達'}）
        </Text>
      </View>

      {/* 1. よく食べるもの */}
      <Text style={styles.section}>よく食べるもの（押すと記録）</Text>
      <View style={styles.chips}>
        {foods.map((f) => (
          <Pressable key={f.id} onPress={() => onTapFood(f)} style={styles.chip} accessibilityRole="button">
            <Text style={styles.chipText}>{f.name}</Text>
            <Text style={styles.chipSub}>
              {Math.round(f.kcal)}kcal P{f.protein}
            </Text>
          </Pressable>
        ))}
        {foods.length === 0 && <Text style={styles.sub}>まだありません。下で記録するときに登録できます</Text>}
      </View>

      {/* 2. Gem の答えを貼り付け */}
      <Text style={styles.section}>写真から（Gem の答えを貼り付け）</Text>
      <View style={styles.card}>
        <Pressable onPress={onPasteFromClipboard} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryText}>コピーした答えを貼り付ける</Text>
        </Pressable>
        <TextInput
          value={paste}
          onChangeText={setPaste}
          onEndEditing={() => readPaste(paste)}
          placeholder="ここに直接貼り付けてもよい"
          placeholderTextColor={colors.textDim}
          multiline
          style={[styles.input, styles.pasteBox]}
        />
        {drafts.length > 0 && (
          <>
            {drafts.map((d, i) => (
              <View key={i} style={styles.draft}>
                <TextInput
                  value={d.name}
                  onChangeText={(t) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, name: t } : x)))}
                  style={[styles.input, styles.draftName]}
                />
                <TextInput
                  value={String(d.kcal)}
                  onChangeText={(t) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, kcal: Number(t) || 0 } : x)))}
                  keyboardType="decimal-pad"
                  style={[styles.input, styles.draftNum]}
                />
                <Text style={styles.draftSub}>
                  P{d.protein} F{d.fat}
                  {d.source ? ` ${d.source}` : ''}
                </Text>
                <Pressable onPress={() => setDrafts(drafts.filter((_, j) => j !== i))} hitSlop={10}>
                  <Text style={styles.remove}>✕</Text>
                </Pressable>
              </View>
            ))}
            <Pressable onPress={onSaveDrafts} style={styles.primary} accessibilityRole="button">
              <Text style={styles.primaryText}>この{drafts.length}品を{slotLabel(slot)}に記録</Text>
            </Pressable>
          </>
        )}
        <Pressable onPress={onCopyPrompt} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>Gem に登録する質問文をコピー（最初の1回だけ）</Text>
        </Pressable>
      </View>

      {/* 3. 手で入力 */}
      <Text style={styles.section}>手で入力</Text>
      <View style={styles.card}>
        <TextInput
          value={manual.name}
          onChangeText={(t) => setManual({ ...manual, name: t })}
          placeholder="品名（例：ご飯 150g）"
          placeholderTextColor={colors.textDim}
          style={styles.input}
        />
        <View style={styles.row3}>
          {(['kcal', 'protein', 'fat'] as const).map((k) => (
            <TextInput
              key={k}
              value={manual[k]}
              onChangeText={(t) => setManual({ ...manual, [k]: t })}
              placeholder={k === 'kcal' ? 'kcal' : k === 'protein' ? 'P g' : 'F g'}
              placeholderTextColor={colors.textDim}
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1 }]}
            />
          ))}
        </View>
        <Pressable onPress={onSaveManual} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryText}>{slotLabel(slot)}に記録</Text>
        </Pressable>
      </View>

      <View style={styles.keepRow}>
        <Text style={styles.keepText}>貼り付け・手入力の品を「よく食べるもの」にも登録</Text>
        <Switch value={keepAsFood} onValueChange={setKeepAsFood} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 3 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm },
  section: { color: colors.textDim, fontSize: 13, marginTop: spacing.lg, marginBottom: spacing.sm },
  total: { color: colors.text, fontSize: 20, fontWeight: '700' },
  sub: { color: colors.textDim, fontSize: 12 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  entryName: { color: colors.text, flex: 1, fontSize: 14 },
  entryVal: { color: colors.textDim, fontSize: 12 },
  remove: { color: colors.textDim, fontSize: 14 },
  dayLine: {
    color: colors.textDim,
    fontSize: 12,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    lineHeight: 18,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.text, fontSize: 13 },
  chipSub: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  input: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: 15,
  },
  pasteBox: { minHeight: 64, textAlignVertical: 'top' },
  draft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  draftName: { flex: 1 },
  draftNum: { width: 72, textAlign: 'right' },
  draftSub: { color: colors.textDim, fontSize: 11, width: 84 },
  row3: { flexDirection: 'row', gap: spacing.sm },
  primary: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  link: { color: colors.textDim, fontSize: 12, textDecorationLine: 'underline', textAlign: 'center', marginTop: spacing.xs },
  keepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg },
  keepText: { color: colors.textDim, fontSize: 13, flex: 1 },
});
