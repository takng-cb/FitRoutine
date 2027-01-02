import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddItemModal } from '../../src/components/AddItemModal';
import { PlanRow } from '../../src/components/PlanRow';
import { GearIcon } from '../../src/components/TabIcons';
import { colors, font, radius, spacing, tint } from '../../src/constants/theme';
import { recordRouteOf } from '../../src/domain/records';
import { deleteLogForItem, logSummary, logsOfDate } from '../../src/lib/activityLogs';
import { exerciseBurn } from '../../src/lib/burn';
import { getMeals, totalOf } from '../../src/lib/meals';
import { activityOf } from '../../src/domain/activities';
import { templateForDate, templateProgress } from '../../src/lib/templates';
import { addDays, formatDateJa } from '../../src/lib/date';
import { useDateKey } from '../../src/lib/useDateKey';
import { cancelItem, rescheduleDay } from '../../src/lib/notifications';
import {
  type HabitProgress,
  MINIMUM_LINE,
  type SelfJudgment,
  doneDayCount,
  getSelfJudgment,
  habitMessage,
  progressOf,
  setSelfJudgment,
  shouldAskYesterday,
  yesterdaySummary,
} from '../../src/lib/habit';
import { afterEdit, confirmAndSchedule, ensureSafety, refreshMessages, setItemDone } from '../../src/lib/planEdits';
import {
  addItem,
  deleteItem,
  ensurePlan,
  getPlanItems,
  isConfirmed,
  toggleDone,
  updateItemNotify,
  updateItemTime,
} from '../../src/lib/plans';
import { pickTime } from '../../src/lib/timePicker';
import { useNutritionTarget } from '../../src/lib/settings';
import type { PlanItem, TemplateItem } from '../../src/types';

/** 予定を時刻で朝・昼・夜に分ける（画面案 v2）。時刻の無い項目は最後の「時間未定」 */
const SECTIONS: { label: string; test: (t: string | null) => boolean }[] = [
  { label: '朝', test: (t) => t !== null && t < '11:00' },
  { label: '昼', test: (t) => t !== null && t >= '11:00' && t < '17:00' },
  { label: '夜', test: (t) => t !== null && t >= '17:00' },
  { label: '時間未定', test: (t) => t === null },
];

export default function TodayScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const date = useDateKey(0);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [progress, setProgress] = useState<HabitProgress>(progressOf(0));
  // 昨日の自己判定（null＝未回答）と、今朝聞くかどうか
  const [yesterdayAnswer, setYesterdayAnswer] = useState<SelfJudgment>(null);
  const [askYesterday, setAskYesterday] = useState(false);
  const [summary, setSummary] = useState({ done: 0, total: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const insets = useSafeAreaInsets();
  const target = useNutritionTarget();
  // 行の右に出す今の状態（食事は区分ごとの kcal、筋トレは何種目記録したか）と、今日の食事の合計
  const [metaById, setMetaById] = useState<Record<number, string>>({});
  const [dayKcal, setDayKcal] = useState(0);
  // 運動で使った分（目安）。食べてよい量に足す
  const [burn, setBurn] = useState(0);

  /** 行の右の状態と、上の「今日の食事」を読み直す。記録画面から戻ったときにも呼ぶ */
  const refreshMeta = useCallback(
    async (list: PlanItem[]) => {
      const meals = await getMeals(db, date);
      setDayKcal(totalOf(meals).kcal);
      setBurn((await exerciseBurn(db, date)).total);
      const logs = await logsOfDate(db, date);
      const next: Record<number, string> = {};
      for (const item of list) {
        const rec = activityOf(item.kind).recorder;
        if ((rec.kind === 'session' || rec.kind === 'tally') && logs[item.id]) {
          next[item.id] = logSummary(logs[item.id], rec.unit);
          continue;
        }
        if (rec.kind === 'measure') {
          // 体重を測る：その日の体重
          const b = await db.getFirstAsync<{ weight: number | null }>('SELECT weight FROM body_logs WHERE date = ?', [date]);
          if (b?.weight != null) next[item.id] = `${b.weight}${rec.unit ?? ''}`;
          continue;
        }
        if (item.mealSlot) {
          const mine = meals.filter((m) => m.slot === item.mealSlot);
          next[item.id] = mine.length > 0 ? `${Math.round(totalOf(mine).kcal)} kcal` : 'まだ';
        } else if (activityOf(item.kind).recorder.kind === 'sets') {
          // 筋トレ：その日のテンプレート（記録があればそれ、無ければ回す順番の次）と何種目やったか
          const t = (await templateForDate(db, date)).today;
          if (t) {
            const p = await templateProgress(db, date, t.id);
            next[item.id] = `${t.name} ${p.done} / ${p.total}`;
          }
        }
      }
      setMetaById(next);
    },
    [db, date]
  );

  /**
   * 習慣化カウントダウンと昨日の自己判定を読み直す。
   * 今日の分は明日の朝に答えるので、数えるのは昨日まで
   */
  const refreshHabit = useCallback(async () => {
    const yesterday = addDays(date, -1);
    setProgress(progressOf(await doneDayCount(db, date, false)));
    setYesterdayAnswer(await getSelfJudgment(db, yesterday));
    setAskYesterday(await shouldAskYesterday(db, date));
    setSummary(await yesterdaySummary(db, date));
  }, [db, date]);

  const load = useCallback(async () => {
    const list = await ensurePlan(db, date);
    setItems(list);
    await refreshMeta(list);
    await refreshHabit();
    setConfirmed(await isConfirmed(db, date));
    // 確定忘れの保険。明日の予定がまだ無ければ作ってから、今日と明日の分を用意する
    const tomorrow = addDays(date, 1);
    await ensurePlan(db, tomorrow);
    await ensureSafety(db, date);
    await ensureSafety(db, tomorrow);
  }, [db, date, refreshHabit, refreshMeta]);


  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onToggle = async (item: PlanItem) => {
    const next = !item.done;
    // 記録を持つ項目（時間・セット数）を丸で未完了に戻したら、記録も消す（丸と記録が食い違わないように）
    const rec = activityOf(item.kind).recorder;
    if (!next && (rec.kind === 'session' || rec.kind === 'tally')) await deleteLogForItem(db, item.id);
    await setItemDone(db, date, item.id, next);
    const list = await getPlanItems(db, date);
    setItems(list);
    await refreshMeta(list);
  };


  /** 「昨日はできた？」に答える。null で答えを取り消す */
  const onAnswer = async (value: SelfJudgment) => {
    await setSelfJudgment(db, addDays(date, -1), value);
    await refreshHabit();
    // 回数が変わるので、確定済みの今日と明日の通知の2行目を更新
    await refreshMessages(db, date);
    await refreshMessages(db, addDays(date, 1));
  };

  const edited = async () => {
    setItems(await afterEdit(db, date));
    setConfirmed(false);
    await refreshHabit();
  };

  const onPressTime = async (item: PlanItem) => {
    const t = await pickTime(item.time);
    if (t === undefined) return;
    await updateItemTime(db, item.id, t);
    await edited();
  };

  const onToggleNotify = async (item: PlanItem) => {
    await updateItemNotify(db, item.id, !item.notify);
    await edited();
  };

  const onLongPress = (item: PlanItem) => {
    Alert.alert('予定から外しますか', item.label, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await deleteItem(db, item.id);
          await edited();
        },
      },
    ]);
  };

  const onAdd = async (tpl: TemplateItem) => {
    await addItem(db, date, tpl);
    setAdding(false);
    await edited();
  };

  const onConfirm = async () => {
    const count = await confirmAndSchedule(db, date, items);
    setConfirmed(true);
    Alert.alert('通知をセットしました', `${count}件`);
  };

  const doneCount = items.filter((i) => i.done).length;
  // 昨日の「できた」で、ちょうど段階をクリアしたか
  const cleared = progress.justCleared && yesterdayAnswer === true;
  // 休んだ翌日＝昨日を「できなかった」と答えた日
  const comeback = yesterdayAnswer === false;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.textDim}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={styles.topRow}>
        <Text style={[styles.date, { flex: 1 }]}>
          {formatDateJa(date)}　{doneCount}/{items.length} 完了
        </Text>
        <Pressable
          onPress={() => router.push('/settings')}
          hitSlop={10}
          style={styles.gear}
          accessibilityRole="button"
          accessibilityLabel="設定（目標カロリーなど）"
        >
          <GearIcon color={colors.textDim} />
        </Pressable>
      </View>
      <Text style={styles.title} accessibilityRole="header">
        今日
      </Text>

      <View style={styles.tiles}>
        <View style={styles.tile}>
          <Text style={styles.tileLabel}>習慣化まで</Text>
          <Text style={styles.tileBig}>{cleared ? 'クリア！' : `あと ${progress.remaining} 回`}</Text>
          <Text style={styles.tileSub}>
            {cleared ? `次は第${progress.stage}段階` : `第${progress.stage}段階`}
          </Text>
        </View>
        <Pressable
          style={styles.tile}
          onPress={() => router.push('/logs')}
          accessibilityRole="button"
          accessibilityLabel="今日の食事を記録タブで見る"
        >
          <Text style={styles.tileLabel}>今日の食事</Text>
          <Text style={[styles.tileBig, { color: colors.meal }]}>
            {dayKcal <= target.kcalMax + burn
              ? `あと ${Math.round(target.kcalMax + burn - dayKcal).toLocaleString()}`
              : `${Math.round(dayKcal - target.kcalMax - burn).toLocaleString()} 超え`}
          </Text>
          <View style={styles.meter}>
            <View
              style={[
                styles.meterFill,
                { width: `${Math.min(100, (dayKcal / (target.kcalMax + burn)) * 100)}%` },
              ]}
            />
          </View>
          {burn > 0 && <Text style={styles.tileSub}>運動 +{burn.toLocaleString()} 込み</Text>}
        </Pressable>
      </View>

      {askYesterday && (
        <View style={styles.ask}>
          <View style={{ flex: 1 }}>
            <Text style={styles.askTitle}>昨日はできた？</Text>
            {summary.total > 0 && (
              <Text style={styles.askSub}>
                {summary.total}件中{summary.done}件
              </Text>
            )}
          </View>
          <Pressable
            onPress={() => onAnswer(true)}
            style={[styles.askBtn, styles.answerYes]}
            accessibilityRole="button"
            accessibilityLabel="昨日はできた"
          >
            <Text style={styles.askBtnText}>できた</Text>
          </Pressable>
          <Pressable
            onPress={() => onAnswer(false)}
            style={styles.askBtn}
            accessibilityRole="button"
            accessibilityLabel="昨日はできなかった"
          >
            <Text style={styles.askBtnText}>できなかった</Text>
          </Pressable>
        </View>
      )}

      {yesterdayAnswer === true && (
        <View style={styles.answered}>
          <Text style={styles.answeredText}>
            {cleared
              ? `昨日は「できた」。第${progress.stage - 1}段階クリア！次は第${progress.stage}段階、あと${progress.remaining}回`
              : `昨日は「できた」。習慣化まで あと${progress.remaining}回`}
          </Text>
          <Pressable onPress={() => onAnswer(null)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.change}>答えを変える</Text>
          </Pressable>
        </View>
      )}

      {comeback && doneCount === 0 && (
        <View style={styles.comeback}>
          <Text style={styles.comebackTitle}>昨日はお休みでした。今日はこれだけでいい</Text>
          <Text style={styles.comebackBody}>{MINIMUM_LINE}。これをやれたら、明日の朝「できた」でいい。</Text>
          <Pressable onPress={() => onAnswer(null)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.change}>答えを変える</Text>
          </Pressable>
        </View>
      )}

      {comeback && doneCount > 0 && (
        <View style={[styles.comeback, styles.welcome]}>
          <Text style={styles.comebackTitle}>おかえり。1回休んでも大丈夫</Text>
          <Text style={styles.comebackBody}>習慣化まで あと{progress.remaining}回</Text>
          <Pressable onPress={() => onAnswer(null)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.change}>答えを変える</Text>
          </Pressable>
        </View>
      )}

      {!confirmed && items.some((i) => i.notify && i.time && !i.done) && (
        <Pressable onPress={onConfirm} style={styles.confirmBar} accessibilityRole="button">
          <Text style={styles.confirmBarText}>通知が未セットです。この内容で通知をセット</Text>
        </Pressable>
      )}

      {items.length === 0 && (
        <Text style={styles.empty}>今日の予定はありません。「明日」タブから組めます。</Text>
      )}

      {SECTIONS.map((sec) => {
        const list = items.filter((i) => sec.test(i.time));
        if (list.length === 0) return null;
        return (
          <View key={sec.label}>
            <Text style={styles.section}>{sec.label}</Text>
            {list.map((item) => {
              // 記録画面を持つ活動（筋トレ、食事）は、行を押すとその記録画面が開く
              const route = recordRouteOf(item, date);
              return (
                <PlanRow
                  key={item.id}
                  item={item}
                  onToggle={() => onToggle(item)}
                  onPressTime={() => onPressTime(item)}
                  onLongPress={() => onLongPress(item)}
                  onToggleNotify={() => onToggleNotify(item)}
                  meta={metaById[item.id]}
                  onPress={route ? () => router.push(route) : undefined}
                />
              );
            })}
          </View>
        );
      })}

      <Pressable onPress={() => setAdding(true)} style={styles.add} accessibilityRole="button">
        <Text style={styles.addText}>＋ 予定を追加</Text>
      </Pressable>
      <Text style={styles.editHint}>時刻を押すと変更、ベルで通知のオン／オフ、行を長押しすると予定から外せます</Text>

      {items.length > 0 && doneCount === 0 && !comeback && (
        <View style={styles.hint}>
          <Text style={styles.hintText}>
            何もできなかった日は、{MINIMUM_LINE}。それをやれたら、明日の朝「できた」でいい。
          </Text>
        </View>
      )}
      <AddItemModal visible={adding} onClose={() => setAdding(false)} onAdd={onAdd} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  date: { color: colors.textDim, fontSize: font.small },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  gear: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginTop: 2, marginBottom: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  tile: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md + 2 },
  tileLabel: { color: colors.textDim, fontSize: font.tiny },
  tileBig: { color: colors.text, fontSize: font.figure, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'] },
  tileSub: { color: colors.textDim, fontSize: font.tiny, marginTop: 2 },
  meter: { height: 6, backgroundColor: colors.border, borderRadius: 3, marginTop: spacing.sm, overflow: 'hidden' },
  meterFill: { height: '100%', backgroundColor: colors.meal, borderRadius: 3 },
  section: {
    color: colors.textDim,
    fontSize: font.small,
    fontWeight: '600',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  comeback: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    borderLeftWidth: 0,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  welcome: { backgroundColor: tint(colors.done, 0.16) },
  comebackTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  comebackBody: { color: colors.text, fontSize: 14, lineHeight: 20 },
  // 「昨日はできた？」は1行（2027-01-02 利用者「大きすぎる」）。説明文は出さない
  ask: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  askTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  askSub: { color: colors.textDim, fontSize: 12, fontVariant: ['tabular-nums'] },
  askBtn: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  askBtnText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  answerYes: { backgroundColor: colors.accent, borderColor: colors.accent },
  answered: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  answeredText: { color: colors.done, fontSize: 13, flex: 1 },
  change: { color: colors.textDim, fontSize: 12, textDecorationLine: 'underline', marginTop: spacing.xs },
  empty: { color: colors.textDim, marginTop: spacing.lg },
  hint: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.cardAlt,
  },
  hintText: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
  confirmBar: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    alignItems: 'center',
  },
  confirmBarText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  add: {
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  addText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  editHint: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm, textAlign: 'center' },
});
