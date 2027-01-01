import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius, spacing, tint } from '../../src/constants/theme';
import { formatDateJa } from '../../src/lib/date';
import {
  type Food,
  GEM_PROMPT,
  MEAL_SLOTS,
  type MealDraft,
  type MealEntry,
  addFromFood,
  addMeal,
  getFoodsForSlot,
  getMeals,
  mealItemIds,
  parseGemAnswer,
  removeMeal,
  saveFood,
  slotLabel,
  totalOf,
} from '../../src/lib/meals';
import { setItemDone } from '../../src/lib/planEdits';
import { type BurnPart, exerciseBurn } from '../../src/lib/burn';
import { getGemUrl } from '../../src/lib/settings';
import { useNutritionTarget } from '../../src/lib/settings';
import type { MealSlot } from '../../src/types';

type Sheet = 'none' | 'gem' | 'manual';

/**
 * 食事の画面（画面案 v2）。今日の予定の「朝食・昼食・夕食」を押すと、その区分を開いた状態で開く。
 * 上に「今日あと何 kcal 食べられるか」、区分のタブ、その区分の記録、よく食べるもの（その区分でよく使う順）。
 * 写真（Gem の答えの貼り付け）と手入力は、下の2つのボタンから開くシートに分けた。
 * 記録が1件以上ある区分は、その日の予定の項目を完了にする（全部消すと未完了に戻す）
 */
export default function MealScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date: string; slot?: string }>();
  const date = params.date;
  const initial = (MEAL_SLOTS.some((s) => s.id === params.slot) ? params.slot : 'snack') as MealSlot;

  const [slot, setSlot] = useState<MealSlot>(initial);
  const [all, setAll] = useState<MealEntry[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [itemIds, setItemIds] = useState<Partial<Record<MealSlot, number>>>({});
  const [sheet, setSheet] = useState<Sheet>('none');
  const [keepAsFood, setKeepAsFood] = useState(false);
  const target = useNutritionTarget();
  // 運動で使った分（目安）。食べてよい量に足す（目標カロリーには運動を入れていないため）
  const [burn, setBurn] = useState<{ total: number; parts: BurnPart[] }>({ total: 0, parts: [] });

  useLayoutEffect(() => {
    navigation.setOptions({ title: `食事　${formatDateJa(date)}` });
  }, [navigation, date]);

  const load = useCallback(async () => {
    setAll(await getMeals(db, date));
    setBurn(await exerciseBurn(db, date));
    setItemIds(await mealItemIds(db, date));
  }, [db, date]);

  useEffect(() => {
    load();
  }, [load]);

  // よく食べるものは、一覧で直して戻ってきたときにも読み直す
  useFocusEffect(
    useCallback(() => {
      getFoodsForSlot(db, slot).then(setFoods);
    }, [db, slot, all])
  );

  /** 記録を変えた後。予定の項目の完了を、その区分の記録があるかどうかに合わせる */
  const afterChange = async (changed: MealSlot) => {
    const list = await getMeals(db, date);
    setAll(list);
    // 予定の項目は毎回読み直す（開いた直後にすぐ押したとき、まだ読み込み前で完了が付かないことがあったため）
    const ids = await mealItemIds(db, date);
    setItemIds(ids);
    const itemId = ids[changed];
    if (itemId != null) await setItemDone(db, date, itemId, list.some((m) => m.slot === changed));
  };

  const onTapFood = async (f: Food) => {
    await addFromFood(db, date, slot, f);
    await afterChange(slot);
  };

  const onRemove = (m: MealEntry) => {
    Alert.alert('記録を消しますか', m.name, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '消す',
        style: 'destructive',
        onPress: async () => {
          await removeMeal(db, m.id);
          await afterChange(m.slot);
        },
      },
    ]);
  };

  const saveDrafts = async (drafts: MealDraft[]) => {
    for (const d of drafts) {
      await addMeal(db, date, slot, d);
      if (keepAsFood) await saveFood(db, d);
    }
    setSheet('none');
    await afterChange(slot);
  };

  const here = all.filter((m) => m.slot === slot);
  const day = totalOf(all);
  const max = target.kcalMax + burn.total;
  const left = max - day.kcal;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* 今日あと何 kcal */}
        <View style={styles.card}>
          <Text style={styles.dim}>{left >= 0 ? '今日あと食べられる' : '今日の目標を超えています'}</Text>
          <View style={styles.bigRow}>
            <Text style={[styles.big, left < 0 && { color: colors.miss }]}>
              {Math.round(Math.abs(left)).toLocaleString()}
            </Text>
            <Text style={[styles.bigUnit, left < 0 && { color: colors.miss }]}>kcal{left < 0 ? ' 超え' : ''}</Text>
          </View>
          <Text style={styles.small}>
            食べた {Math.round(day.kcal).toLocaleString()} ／ 目標 {target.kcalMin.toLocaleString()}〜
            {target.kcalMax.toLocaleString()} kcal{burn.total > 0 ? ` ＋ 運動 ${burn.total.toLocaleString()} kcal` : ''}
          </Text>
          <Meter value={day.kcal} max={max} zoneFrom={target.kcalMin + burn.total} color={colors.meal} thick />
          {burn.parts.length > 0 && (
            <Text style={styles.small}>
              運動：{burn.parts.map((p) => `${p.label} ${p.kcal}`).join('・')}
              {burn.parts.some((p) => p.estimated) ? '（目安）' : ''}
            </Text>
          )}
          <NutrientRow
            label="たんぱく質"
            value={day.protein}
            max={target.proteinMin}
            text={`${Math.round(day.protein)} / ${target.proteinMin} g`}
            color={colors.accent}
          />
          <NutrientRow
            label="脂質"
            value={day.fat}
            max={target.fatMax}
            text={`${Math.round(day.fat)} / ${target.fatMin}〜${target.fatMax} g`}
            color={colors.gym}
          />
          <NutrientRow
            label="炭水化物"
            value={day.carbs}
            max={target.carbsMax}
            text={`${Math.round(day.carbs)} / ${target.carbsMin}〜${target.carbsMax} g`}
            color={colors.fitbox}
          />
          {day.carbsUnknown > 0 && (
            <Text style={styles.small}>炭水化物が分からない品が{day.carbsUnknown}つあり、その分は入っていません</Text>
          )}
        </View>

        {/* 区分のタブ */}
        <View style={styles.tabs} accessibilityRole="tablist">
          {MEAL_SLOTS.map((s) => {
            const on = s.id === slot;
            const list = all.filter((m) => m.slot === s.id);
            return (
              <Pressable
                key={s.id}
                onPress={() => setSlot(s.id)}
                style={[styles.tab, on && styles.tabOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.tabName, on && styles.tabTextOn]}>{s.label}</Text>
                <Text style={[styles.tabKcal, on && styles.tabTextOn]}>
                  {list.length > 0 ? Math.round(totalOf(list).kcal) : 'まだ'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* この区分の記録 */}
        {here.length === 0 ? (
          <Text style={styles.empty}>{slotLabel(slot)}はまだ記録がありません</Text>
        ) : (
          <View style={styles.entries}>
            {here.map((m) => (
              <View key={m.id} style={styles.entry}>
                <Text style={styles.entryName}>{m.name}</Text>
                <Text style={styles.entryKcal}>{Math.round(m.kcal)} kcal</Text>
                <Pressable
                  onPress={() => onRemove(m)}
                  hitSlop={10}
                  style={styles.x}
                  accessibilityLabel={`${m.name}を消す`}
                >
                  <Text style={styles.xText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {/* よく食べるもの */}
        <View style={styles.sectionRow}>
          <Text style={[styles.section, { flex: 1 }]}>{slotLabel(slot)}によく食べるもの（押すと記録）</Text>
          <Pressable onPress={() => router.push('/meal/foods')} hitSlop={8} accessibilityRole="button">
            <Text style={styles.sectionLink}>一覧・編集 ›</Text>
          </Pressable>
        </View>
        {foods.length === 0 ? (
          <Text style={styles.empty}>まだありません。写真や手入力で記録するときに登録できます</Text>
        ) : (
          <View style={styles.grid}>
            {foods.map((f) => (
              <Pressable
                key={f.id}
                onPress={() => onTapFood(f)}
                style={({ pressed }) => [styles.food, pressed && { backgroundColor: colors.cardAlt }]}
                accessibilityRole="button"
                accessibilityLabel={`${f.name}を${slotLabel(slot)}に記録`}
              >
                <Text style={styles.foodName} numberOfLines={1}>
                  {f.name}
                </Text>
                <Text style={styles.foodSub}>
                  {Math.round(f.kcal)} kcal・P {f.protein}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* 下の2つの入口 */}
      <View style={[styles.actions, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          onPress={() => setSheet('gem')}
          style={[styles.action, { backgroundColor: colors.meal }]}
          accessibilityRole="button"
        >
          <Text style={[styles.actionText, { color: '#1a1204' }]}>写真から（Gem）</Text>
        </Pressable>
        <Pressable
          onPress={() => setSheet('manual')}
          style={[styles.action, { backgroundColor: colors.cardAlt }]}
          accessibilityRole="button"
        >
          <Text style={styles.actionText}>手で入力</Text>
        </Pressable>
      </View>

      <GemSheet
        visible={sheet === 'gem'}
        slot={slot}
        keepAsFood={keepAsFood}
        onKeepAsFood={setKeepAsFood}
        onClose={() => setSheet('none')}
        onSave={saveDrafts}
      />
      <ManualSheet
        visible={sheet === 'manual'}
        slot={slot}
        keepAsFood={keepAsFood}
        onKeepAsFood={setKeepAsFood}
        onClose={() => setSheet('none')}
        onSave={(d) => saveDrafts([d])}
      />
    </View>
  );
}

/** 横の棒。zoneFrom を渡すと、目標の幅（zoneFrom〜max）を薄く塗る */
function Meter({
  value,
  max,
  color,
  zoneFrom,
  thick,
}: {
  value: number;
  max: number;
  color: string;
  zoneFrom?: number;
  thick?: boolean;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <View style={[styles.meter, thick && styles.meterThick]}>
      {zoneFrom != null && (
        <View style={[styles.zone, { left: `${(zoneFrom / max) * 100}%`, backgroundColor: tint(color, 0.3) }]} />
      )}
      <View style={[styles.meterFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

function NutrientRow(props: { label: string; value: number; max: number; text: string; color: string }) {
  return (
    <View style={styles.nutRow}>
      <Text style={styles.nutLabel}>{props.label}</Text>
      <View style={{ flex: 1 }}>
        <Meter value={props.value} max={props.max} color={props.color} />
      </View>
      <Text style={styles.nutVal}>{props.text}</Text>
    </View>
  );
}

type SheetProps = {
  visible: boolean;
  slot: MealSlot;
  keepAsFood: boolean;
  onKeepAsFood: (v: boolean) => void;
  onClose: () => void;
};

/** 下から出るシートの枠 */
function SheetFrame({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="閉じる" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="閉じる">
              <Text style={styles.xText}>✕</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function KeepSwitch({ keepAsFood, onKeepAsFood }: Pick<SheetProps, 'keepAsFood' | 'onKeepAsFood'>) {
  return (
    <View style={styles.keepRow}>
      <Text style={styles.keepText}>「よく食べるもの」にも登録する</Text>
      <Switch
        value={keepAsFood}
        onValueChange={onKeepAsFood}
        trackColor={{ true: colors.accent, false: colors.border }}
        accessibilityLabel="よく食べるものにも登録する"
      />
    </View>
  );
}

/** 写真から：Gem の答えを貼り付けて読み取り、直してから記録する */
function GemSheet({ visible, slot, keepAsFood, onKeepAsFood, onClose, onSave }: SheetProps & { onSave: (d: MealDraft[]) => void }) {
  const [paste, setPaste] = useState('');
  const [drafts, setDrafts] = useState<MealDraft[]>([]);
  const db = useSQLiteContext();
  const router = useRouter();
  const [gemUrl, setGemUrl] = useState('');

  useEffect(() => {
    if (visible) getGemUrl(db).then(setGemUrl);
  }, [db, visible]);

  const openGem = async () => {
    try {
      await Linking.openURL(gemUrl);
    } catch {
      Alert.alert('Gem を開けませんでした', 'リンクを確かめてください（設定 → 食事の写真を送る Gem）');
    }
  };

  useEffect(() => {
    if (!visible) {
      setPaste('');
      setDrafts([]);
    }
  }, [visible]);

  const read = (text: string) => {
    const parsed = parseGemAnswer(text);
    setDrafts(parsed);
    if (text.trim() && parsed.length === 0) {
      Alert.alert(
        '読み取れませんでした',
        '「#FITROUTINE」と「#END」の行に挟まれた部分を含めて、答えを丸ごと貼り付けてください。'
      );
    }
  };

  const fromClipboard = async () => {
    const text = await Clipboard.getStringAsync();
    setPaste(text);
    read(text);
  };

  const copyPrompt = async () => {
    await Clipboard.setStringAsync(GEM_PROMPT);
    Alert.alert('質問文をコピーしました', 'Gem の指示に貼り付けて登録してください。登録は最初の1回だけです。');
  };

  const sum = totalOf(drafts);

  return (
    <SheetFrame visible={visible} onClose={onClose} title={`写真から ${slotLabel(slot)}を記録`}>
      <Text style={styles.steps}>1. Gem に料理の写真を送る{'\n'}2. 答えを丸ごとコピー{'\n'}3. 下のボタンで貼り付け</Text>
      {gemUrl ? (
        <Pressable onPress={openGem} style={styles.gemBtn} accessibilityRole="button">
          <Text style={styles.gemBtnText}>Gem を開く</Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => {
            onClose();
            router.push('/settings');
          }}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={styles.link}>Gem のリンクを設定すると、ここから開けます（設定へ）</Text>
        </Pressable>
      )}
      <Pressable onPress={fromClipboard} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>コピーした答えを貼り付ける</Text>
      </Pressable>
      <TextInput
        value={paste}
        onChangeText={setPaste}
        onEndEditing={() => read(paste)}
        placeholder="ここに直接貼り付けてもよい"
        placeholderTextColor={colors.muted}
        multiline
        style={[styles.input, styles.pasteBox]}
      />

      {drafts.length > 0 && (
        <>
          <Text style={styles.section}>読み取った内容（直せます）</Text>
          {drafts.map((d, i) => (
            <View key={i} style={styles.draft}>
              <TextInput
                value={d.name}
                onChangeText={(t) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, name: t } : x)))}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel="品名"
              />
              <TextInput
                value={String(d.kcal)}
                onChangeText={(t) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, kcal: Number(t) || 0 } : x)))}
                keyboardType="decimal-pad"
                style={[styles.input, styles.draftNum]}
                accessibilityLabel="kcal"
              />
              <Pressable
                onPress={() => setDrafts(drafts.filter((_, j) => j !== i))}
                hitSlop={10}
                style={styles.x}
                accessibilityLabel={`${d.name}を外す`}
              >
                <Text style={styles.xText}>✕</Text>
              </Pressable>
            </View>
          ))}
          <Text style={styles.small}>
            合計 {Math.round(sum.kcal)} kcal・P {Math.round(sum.protein)} g・F {Math.round(sum.fat)} g・C{' '}
            {sum.carbsUnknown === drafts.length ? '不明' : `${Math.round(sum.carbs)} g`}
            {drafts.some((d) => d.source === '推定') ? '（推定を含む）' : ''}
          </Text>
          <KeepSwitch keepAsFood={keepAsFood} onKeepAsFood={onKeepAsFood} />
          <Pressable onPress={() => onSave(drafts)} style={styles.primary} accessibilityRole="button">
            <Text style={styles.primaryText}>
              この{drafts.length}品を{slotLabel(slot)}に記録
            </Text>
          </Pressable>
        </>
      )}

      <Pressable onPress={copyPrompt} hitSlop={8} accessibilityRole="button">
        <Text style={styles.link}>Gem に登録する質問文をコピー（最初の1回だけ）</Text>
      </Pressable>
    </SheetFrame>
  );
}

/** 手で入力 */
function ManualSheet({ visible, slot, keepAsFood, onKeepAsFood, onClose, onSave }: SheetProps & { onSave: (d: MealDraft) => void }) {
  const [v, setV] = useState({ name: '', kcal: '', protein: '', fat: '', carbs: '' });

  useEffect(() => {
    if (!visible) setV({ name: '', kcal: '', protein: '', fat: '', carbs: '' });
  }, [visible]);

  const save = () => {
    const name = v.name.trim();
    const kcal = Number(v.kcal);
    if (!name || v.kcal === '' || !Number.isFinite(kcal)) {
      Alert.alert('品名と kcal を入れてください');
      return;
    }
    onSave({
      name,
      kcal,
      protein: Number(v.protein) || 0,
      fat: Number(v.fat) || 0,
      // 炭水化物は空欄なら「不明」として保存する（0 と区別する）
      carbs: v.carbs.trim() === '' ? null : Number(v.carbs) || 0,
    });
  };

  return (
    <SheetFrame visible={visible} onClose={onClose} title={`${slotLabel(slot)}を手で入力`}>
      <Text style={styles.fieldLabel}>品名</Text>
      <TextInput
        value={v.name}
        onChangeText={(t) => setV({ ...v, name: t })}
        placeholder="例：ご飯 150g"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <View style={styles.row3}>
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
      <Text style={styles.small}>P＝たんぱく質、F＝脂質、C＝炭水化物。分からない欄は空のままでよい</Text>
      <KeepSwitch keepAsFood={keepAsFood} onKeepAsFood={onKeepAsFood} />
      <Pressable onPress={save} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>{slotLabel(slot)}に記録</Text>
      </Pressable>
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg },
  dim: { color: colors.textDim, fontSize: font.small },
  small: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.xs, marginBottom: spacing.sm },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 },
  big: { color: colors.meal, fontSize: 44, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bigUnit: { color: colors.meal, fontSize: 16, fontWeight: '700' },
  meter: { height: 8, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  meterThick: { height: 12, borderRadius: 6 },
  meterFill: { height: '100%', borderRadius: 6 },
  zone: { position: 'absolute', top: 0, bottom: 0, right: 0 },
  nutRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm + 2 },
  nutLabel: { color: colors.textDim, fontSize: font.tiny, width: 64 },
  nutVal: { color: colors.text, fontSize: font.tiny, width: 92, textAlign: 'right', fontVariant: ['tabular-nums'] },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 4,
    marginTop: spacing.md,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: 10, minHeight: 48 },
  tabOn: { backgroundColor: colors.meal },
  tabName: { color: colors.textDim, fontSize: 14, fontWeight: '700' },
  tabKcal: { color: colors.textDim, fontSize: 11, marginTop: 1, fontVariant: ['tabular-nums'] },
  tabTextOn: { color: '#1a1204' },
  entries: { marginTop: spacing.sm },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  entryName: { flex: 1, color: colors.text, fontSize: font.body - 1 },
  entryKcal: { color: colors.textDim, fontSize: font.tiny, fontVariant: ['tabular-nums'] },
  x: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  xText: { color: colors.muted, fontSize: 15 },
  empty: { color: colors.textDim, fontSize: font.small, marginTop: spacing.md },
  section: { color: colors.textDim, fontSize: font.small, marginTop: spacing.lg, marginBottom: spacing.sm },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionLink: { color: colors.meal, fontSize: font.small, marginTop: spacing.lg, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  food: {
    width: '48.5%',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minHeight: 58,
  },
  foodName: { color: colors.text, fontSize: 14 },
  foodSub: { color: colors.textDim, fontSize: font.tiny, marginTop: 2, fontVariant: ['tabular-nums'] },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  action: { flex: 1, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: colors.text, fontSize: font.body, fontWeight: '700' },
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
  steps: { color: colors.textDim, fontSize: font.small, lineHeight: 20, marginBottom: spacing.md },
  primary: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  primaryText: { color: '#fff', fontSize: font.body, fontWeight: '700' },
  gemBtn: {
    borderRadius: radius.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.meal,
    marginBottom: spacing.xs,
  },
  gemBtnText: { color: colors.meal, fontSize: font.body, fontWeight: '700' },
  input: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.text,
    fontSize: 16,
  },
  pasteBox: { minHeight: 72, textAlignVertical: 'top', marginTop: spacing.md },
  draft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  draftNum: { width: 76, textAlign: 'right' },
  link: {
    color: colors.textDim,
    fontSize: font.tiny,
    textDecorationLine: 'underline',
    textAlign: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  keepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
  keepText: { color: colors.textDim, fontSize: font.small, flex: 1 },
  fieldLabel: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.md, marginBottom: 4 },
  row3: { flexDirection: 'row', gap: spacing.sm },
});
