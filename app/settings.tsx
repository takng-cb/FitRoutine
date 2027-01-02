import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, font, radius, spacing } from '../src/constants/theme';
import { exportData, importData, inspectBackup } from '../src/lib/backup';
import {
  ACTIVITY,
  type Activity,
  DEFAULT_TARGET,
  GOAL,
  type Goal,
  type NutritionTarget,
  type Profile,
  type Sex,
  bmrDetailOf,
  getGemUrl,
  getProfile,
  setGemUrl,
  getTarget,
  setProfile,
  setTarget,
  recentBodyFat,
  suggestTarget,
} from '../src/lib/settings';
import { today } from '../src/lib/date';

type Field = keyof NutritionTarget;
const ROWS: { label: string; unit: string; min: Field; max: Field }[] = [
  { label: 'カロリー', unit: 'kcal', min: 'kcalMin', max: 'kcalMax' },
  { label: 'たんぱく質', unit: 'g', min: 'proteinMin', max: 'proteinMax' },
  { label: '脂質', unit: 'g', min: 'fatMin', max: 'fatMax' },
  { label: '炭水化物', unit: 'g', min: 'carbsMin', max: 'carbsMax' },
];

/**
 * 設定（2027-01-01）。目標カロリーを体の情報から計算して決める。
 * 以前は目標がコードに固定だった（1,950〜2,050 kcal など）。計算は案で、数字は自分で直せる
 */
export default function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [profile, setP] = useState<Profile | null>(null);
  const [weight, setWeight] = useState<number | null>(null);
  const [fat, setFat] = useState<{ pct: number; date: string; days: number } | null>(null);
  const [target, setT] = useState<Record<Field, string> | null>(null);
  const [gemUrl, setGem] = useState('');

  const load = useCallback(async () => {
    setP(await getProfile(db));
    setGem(await getGemUrl(db));
    const w = await db.getFirstAsync<{ weight: number }>(
      'SELECT weight FROM body_logs WHERE weight IS NOT NULL ORDER BY date DESC LIMIT 1'
    );
    setWeight(w?.weight ?? null);
    setFat(await recentBodyFat(db, today()));
    const t = await getTarget(db);
    setT(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, String(v)])) as Record<Field, string>);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!profile || !target) return <View style={styles.screen} />;

  const bmrDetail = bmrDetailOf(weight, profile, fat?.pct ?? null);
  const bmr = bmrDetail?.kcal ?? null;
  const suggestion = bmr && weight ? suggestTarget(weight, bmr, profile) : null;

  const updateProfile = async (p: Profile) => {
    setP(p);
    await setProfile(db, p);
  };

  const apply = (t: NutritionTarget) =>
    setT(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, String(v)])) as Record<Field, string>);

  const save = async () => {
    if (Object.values(target).some((v) => v.trim() === '')) {
      Alert.alert('空の欄があります');
      return;
    }
    const t = Object.fromEntries(Object.entries(target).map(([k, v]) => [k, Number(v)])) as NutritionTarget;
    if (Object.values(t).some((v) => !Number.isFinite(v) || v < 0)) {
      Alert.alert('数字を入れてください');
      return;
    }
    if (ROWS.some((r) => t[r.min] > t[r.max])) {
      Alert.alert('下限が上限より大きい項目があります');
      return;
    }
    await setTarget(db, t);
    Alert.alert('目標を保存しました', '食事の画面と今日の画面に反映されます。');
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.push('/day-templates')} style={styles.navRow} accessibilityRole="button">
        <Text style={styles.navText}>曜日ごとの予定を編集</Text>
        <Text style={styles.navArrow}>›</Text>
      </Pressable>

      <Text style={styles.section}>体の情報</Text>
      <View style={styles.card}>
        <View style={styles.row2}>
          <NumField
            label="身長 cm"
            value={profile.heightCm}
            onChange={(v) => updateProfile({ ...profile, heightCm: v })}
          />
          <NumField label="年齢" value={profile.age} onChange={(v) => updateProfile({ ...profile, age: v })} />
        </View>
        <Text style={styles.fieldLabel}>性別（基礎代謝の式に使う）</Text>
        <Choice
          options={[
            ['male', '男性'],
            ['female', '女性'],
          ]}
          value={profile.sex}
          onChange={(v) => updateProfile({ ...profile, sex: v as Sex })}
        />
        <Text style={styles.fieldLabel}>ふだんの活動量（運動は別に記録するので入れない）</Text>
        <Choice
          options={Object.entries(ACTIVITY).map(([k, a]) => [k, a.label])}
          value={profile.activity}
          onChange={(v) => updateProfile({ ...profile, activity: v as Activity })}
        />
        <Text style={styles.fieldLabel}>体重をどうしたいか</Text>
        <Choice
          options={Object.entries(GOAL).map(([k, g]) => [k, g.label])}
          value={profile.goal}
          onChange={(v) => updateProfile({ ...profile, goal: v as Goal })}
        />
        <Text style={styles.note}>
          体重は最新の記録を使います：{weight != null ? `${weight} kg` : 'まだ記録がありません（記録タブの「からだ」で入れる）'}
        </Text>
      </View>

      <Text style={styles.section}>計算した目安</Text>
      <View style={styles.card}>
        {bmr && suggestion && bmrDetail && weight ? (
          <>
            <Text style={styles.calc}>
              {bmrDetail.method === 'katch' && fat
                ? `基礎代謝は体脂肪率 ${fat.pct}%（${fat.date.slice(5).replace('-', '/')} までの${fat.days}回の平均）から：除脂肪体重 ${(Math.round(weight * (1 - fat.pct / 100) * 10) / 10).toLocaleString()} kg × 21.6 + 370`
                : '基礎代謝は身長・年齢・体重から（体脂肪率を記録すると、それを使ったより正確な式に切り替わります）'}
            </Text>
            <Text style={styles.calc}>
              基礎代謝 {bmr.toLocaleString()} kcal × {ACTIVITY[profile.activity].factor}（{ACTIVITY[profile.activity].label}）
              {GOAL[profile.goal].diff !== 0 ? ` ${GOAL[profile.goal].diff > 0 ? '+' : '−'} ${Math.abs(GOAL[profile.goal].diff)}` : ''}
            </Text>
            <Text style={styles.calcBig}>
              {suggestion.kcalMin.toLocaleString()}〜{suggestion.kcalMax.toLocaleString()} kcal
            </Text>
            <Text style={styles.note}>
              P {suggestion.proteinMin}〜{suggestion.proteinMax}g ／ F {suggestion.fatMin}〜{suggestion.fatMax}g ／ C{' '}
              {suggestion.carbsMin}〜{suggestion.carbsMax}g。基礎代謝は下回らないようにしています。
              {GOAL[profile.goal].diff !== 0
                ? `運動した分はその日の食べてよい量に足すので、運動してもしなくても1日の収支はおよそ ${GOAL[profile.goal].diff > 0 ? '+' : '−'}${Math.abs(GOAL[profile.goal].diff)} kcal（1週間で約 ${(Math.abs(GOAL[profile.goal].diff) * 7 / 7200).toFixed(1)} kg）です`
                : ''}
            </Text>
            <Pressable onPress={() => apply(suggestion)} style={styles.secondaryBtn} accessibilityRole="button">
              <Text style={styles.secondaryBtnText}>この案を下の目標に入れる</Text>
            </Pressable>
          </>
        ) : (
          <Text style={styles.note}>体重と体脂肪率、または身長・年齢・体重がそろうと計算します</Text>
        )}
      </View>

      <Text style={styles.section}>目標（食事の画面と今日の画面に使う）</Text>
      <View style={styles.card}>
        {ROWS.map((r) => (
          <View key={r.label} style={styles.targetRow}>
            <Text style={styles.targetLabel}>{r.label}</Text>
            <TextInput
              value={target[r.min]}
              onChangeText={(v) => setT({ ...target, [r.min]: v })}
              keyboardType="number-pad"
              style={styles.input}
              accessibilityLabel={`${r.label}の下限`}
            />
            <Text style={styles.tilde}>〜</Text>
            <TextInput
              value={target[r.max]}
              onChangeText={(v) => setT({ ...target, [r.max]: v })}
              keyboardType="number-pad"
              style={styles.input}
              accessibilityLabel={`${r.label}の上限`}
            />
            <Text style={styles.unit}>{r.unit}</Text>
          </View>
        ))}
        <Pressable onPress={save} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryText}>目標を保存</Text>
        </Pressable>
        <Pressable onPress={() => apply(DEFAULT_TARGET)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>最初の値（1,950〜2,050 kcal）に戻す</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>食事の写真を送る Gem</Text>
      <View style={styles.card}>
        <Text style={styles.note}>
          Gemini で Gem を開き、「共有」でリンクをコピーして貼り付けます。食事の画面の「写真から」に「Gem を開く」ボタンが出ます
        </Text>
        <TextInput
          value={gemUrl}
          onChangeText={setGem}
          placeholder="https://gemini.google.com/gem/..."
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={[styles.input, { textAlign: 'left', marginTop: spacing.sm }]}
          accessibilityLabel="Gem のリンク"
        />
        <Pressable
          onPress={async () => {
            const url = gemUrl.trim();
            if (url && !/^https:\/\//.test(url)) {
              Alert.alert('https:// で始まるリンクを貼ってください');
              return;
            }
            await setGemUrl(db, url);
            Alert.alert(url ? 'Gem のリンクを保存しました' : 'Gem のリンクを消しました');
          }}
          style={styles.primary}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>リンクを保存</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>データのバックアップ</Text>
      <View style={styles.card}>
        <Text style={styles.note}>
          記録はこのスマホの中にしかありません。「書き出す」で全部の記録を文字にしてコピーするので、Google Keep や Drive
          に貼り付けて残してください。機種変更や入れ直しのときは、その文字をコピーして「読み込む」
        </Text>
        <Pressable
          onPress={async () => {
            const { text, rows } = await exportData(db);
            await Clipboard.setStringAsync(text);
            const kb = Math.round(text.length / 1024);
            Alert.alert(
              '書き出してコピーしました',
              `${rows}件・約${kb}KB。Google Keep や Drive に貼り付けて残してください。${
                kb > 800 ? '\n大きいので、貼り付けたあと末尾まで入っているか確かめてください。' : ''
              }`
            );
          }}
          style={styles.primary}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>書き出してコピー</Text>
        </Pressable>
        <Pressable
          onPress={async () => {
            const res = inspectBackup(await Clipboard.getStringAsync());
            if (!res.ok) {
              Alert.alert('読み込めません', res.reason);
              return;
            }
            Alert.alert(
              '今のデータを置き換えますか',
              `${res.data.exportedOn} に書き出した ${res.rows}件のデータで、今の記録を全部置き換えます。元に戻せません。`,
              [
                { text: 'やめる', style: 'cancel' },
                {
                  text: '置き換える',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await importData(db, res.data);
                      Alert.alert('読み込みました', '開発サーバーの画面で r を押すか、アプリを開き直してください。');
                    } catch (e) {
                      Alert.alert('読み込みに失敗しました', `今のデータはそのままです。\n${String(e)}`);
                    }
                  },
                },
              ]
            );
          }}
          style={styles.secondaryBtn}
          accessibilityRole="button"
        >
          <Text style={[styles.secondaryBtnText, { color: colors.text }]}>コピーした文字から読み込む</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function NumField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value != null ? String(value) : '');
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        onEndEditing={() => onChange(text.trim() === '' ? null : Number(text) || null)}
        keyboardType="number-pad"
        style={styles.input}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Choice({
  options,
  value,
  onChange,
}: {
  options: [string, string][];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.choices}>
      {options.map(([k, label]) => (
        <Pressable
          key={k}
          onPress={() => onChange(k)}
          style={[styles.choice, value === k && styles.choiceOn]}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === k }}
        >
          <Text style={[styles.choiceText, value === k && { color: '#fff' }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl * 2 },
  section: { color: colors.textDim, fontSize: font.small, marginTop: spacing.lg, marginBottom: spacing.sm },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    marginTop: spacing.sm,
  },
  navText: { flex: 1, color: colors.text, fontSize: font.body },
  navArrow: { color: colors.muted, fontSize: 20 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg },
  row2: { flexDirection: 'row', gap: spacing.md },
  fieldLabel: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.md, marginBottom: 4 },
  input: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.text,
    fontSize: 16,
    minWidth: 64,
    textAlign: 'center',
  },
  choices: { flexDirection: 'row', gap: spacing.xs },
  choice: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  choiceText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  note: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.sm, lineHeight: 18 },
  calc: { color: colors.textDim, fontSize: font.small },
  calcBig: { color: colors.meal, fontSize: 28, fontWeight: '700', marginTop: 4, fontVariant: ['tabular-nums'] },
  secondaryBtn: {
    marginTop: spacing.md,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.meal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: colors.meal, fontSize: 14, fontWeight: '700' },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  targetLabel: { color: colors.text, fontSize: 14, width: 72 },
  tilde: { color: colors.textDim },
  unit: { color: colors.textDim, fontSize: 12, width: 32 },
  primary: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  primaryText: { color: '#fff', fontSize: font.body, fontWeight: '700' },
  link: {
    color: colors.textDim,
    fontSize: font.tiny,
    textDecorationLine: 'underline',
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
