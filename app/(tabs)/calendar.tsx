import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddItemModal } from '../../src/components/AddItemModal';
import { PlanRow } from '../../src/components/PlanRow';
import { WeekSummary } from '../../src/components/WeekSummary';
import { PRESETS } from '../../src/constants/schedule';
import { colors, font, radius, spacing, tint } from '../../src/constants/theme';
import {
  type DayMark,
  monthGrid,
  monthLabel,
  monthMarks,
  monthOf,
  shiftMonth,
  summarize,
} from '../../src/lib/calendar';
import { addDays, formatDateJa } from '../../src/lib/date';
import { afterEdit, clearAfterReplace } from '../../src/lib/planEdits';
import {
  addItem,
  applyPreset,
  deleteItem,
  ensurePlan,
  getPlanItems,
  updateItemNotify,
  updateItemTime,
} from '../../src/lib/plans';
import { pickTime } from '../../src/lib/timePicker';
import { useDateKey } from '../../src/lib/useDateKey';
import type { PlanItem, TemplateItem } from '../../src/types';

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/**
 * カレンダー（画面案 v2、2027-01-01 利用者の希望）。
 * - 振り返り：丸＝「できた」と答えた日（オレンジの輪＝できなかった）、下の細い棒＝その日の予定の完了率
 * - 先の予定：明後日より先の日を押すと、その日の予定を組める（プリセット・追加・時刻・外す）。
 *   明日は「明日」タブで組んで確定する。今日と過去は見るだけ
 */
export default function CalendarScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const today = useDateKey(0);
  const [month, setMonth] = useState(monthOf(today));
  const [marks, setMarks] = useState<Record<string, DayMark>>({});
  const [selected, setSelected] = useState<string>(addDays(today, 2));
  const [items, setItems] = useState<PlanItem[]>([]);
  const [preset, setPreset] = useState<string>('normal');
  const [adding, setAdding] = useState(false);

  const tomorrow = addDays(today, 1);
  const editable = selected > tomorrow;

  const loadMonth = useCallback(async () => {
    setMarks(await monthMarks(db, month));
  }, [db, month]);

  /** 選んだ日の予定を読む。先の日は、まだ無ければテンプレートから作る（見た時点で組める状態にする） */
  const loadDay = useCallback(
    async (date: string) => {
      const list = date > addDays(today, 1) ? await ensurePlan(db, date) : await getPlanItems(db, date);
      setItems(list);
      const row = await db.getFirstAsync<{ preset_id: string | null }>(
        'SELECT preset_id FROM daily_plans WHERE date = ?',
        [date]
      );
      setPreset(row?.preset_id ?? 'normal');
    },
    [db, today]
  );

  useFocusEffect(
    useCallback(() => {
      loadMonth();
      loadDay(selected);
    }, [loadMonth, loadDay, selected])
  );

  // 選んだ日の予定は、selected が変わると上の useFocusEffect が読み直す（ここで読むと2回同時に作成に入るため）
  const select = (date: string) => {
    setSelected(date);
  };

  const changed = async () => {
    setItems(await afterEdit(db, selected));
    await loadMonth();
  };

  const onPreset = async (id: string) => {
    setItems(await applyPreset(db, selected, id));
    await clearAfterReplace(db, selected);
    setPreset(id);
    await loadMonth();
  };

  const onPressTime = async (item: PlanItem) => {
    const t = await pickTime(item.time);
    if (t === undefined) return;
    await updateItemTime(db, item.id, t);
    await changed();
  };

  const s = summarize(marks, today);
  const cells = monthGrid(month);
  const mark = marks[selected];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
    >
      <View style={styles.headRow}>
        <Text style={styles.title} accessibilityRole="header">
          カレンダー
        </Text>
        <Pressable onPress={() => setMonth(shiftMonth(month, -1))} style={styles.navBtn} accessibilityLabel="前の月">
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.month}>{monthLabel(month)}</Text>
        <Pressable onPress={() => setMonth(shiftMonth(month, 1))} style={styles.navBtn} accessibilityLabel="次の月">
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.sums}>
        <View style={styles.sum}>
          <Text style={styles.sumLabel}>できた日</Text>
          <Text style={[styles.sumBig, { color: colors.done }]}>
            {s.doneDays}
            <Text style={styles.sumUnit}> / {s.pastDays}日</Text>
          </Text>
        </View>
        <View style={styles.sum}>
          <Text style={styles.sumLabel}>予定の完了</Text>
          <Text style={styles.sumBig}>
            {s.rate ?? '—'}
            <Text style={styles.sumUnit}>{s.rate != null ? ' %' : ''}</Text>
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        {WEEK.map((w) => (
          <Text key={w} style={styles.week}>
            {w}
          </Text>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={styles.cell} />;
          const m = marks[d];
          const past = d < today;
          const isToday = d === today;
          const isSel = d === selected;
          const rate = m && m.total > 0 ? m.done / m.total : 0;
          return (
            <Pressable
              key={d}
              onPress={() => select(d)}
              style={styles.cell}
              accessibilityRole="button"
              accessibilityState={{ selected: isSel }}
              accessibilityLabel={`${formatDateJa(d)}${
                m?.selfDone === true ? ' できた' : m?.selfDone === false ? ' できなかった' : ''
              }${m && m.total > 0 && (past || isToday) ? ` 完了${m.done}/${m.total}` : ''}`}
            >
              <View
                style={[
                  styles.num,
                  past && m?.selfDone === true && styles.numYes,
                  past && m?.selfDone === false && styles.numNo,
                  isToday && styles.numToday,
                  isSel && styles.numSel,
                ]}
              >
                <Text
                  style={[
                    styles.numText,
                    !past && !isToday && { color: colors.textDim },
                    past && m?.selfDone === true && { color: colors.bg, fontWeight: '700' },
                    isToday && { color: colors.accent, fontWeight: '700' },
                    isSel && { color: '#fff', fontWeight: '700' },
                  ]}
                >
                  {Number(d.slice(8))}
                </Text>
              </View>
              {past || isToday ? (
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: `${rate * 100}%` }]} />
                </View>
              ) : (
                <View style={[styles.dot, !m && { backgroundColor: 'transparent' }]} />
              )}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.legend}>
        <Legend color={colors.done} label="できた" filled />
        <Legend color={colors.miss} label="できなかった" />
        <View style={styles.legendItem}>
          <View style={styles.legendBar} />
          <Text style={styles.legendText}>予定の完了率</Text>
        </View>
      </View>

      {/* 選んだ日 */}
      <View style={styles.dayCard}>
        <View style={styles.dayHead}>
          <Text style={styles.dayTitle}>{formatDateJa(selected)}の予定</Text>
          {selected < today && mark && (
            <Text style={styles.dayBadge}>
              {mark.selfDone === true ? 'できた' : mark.selfDone === false ? 'できなかった' : '未回答'}
            </Text>
          )}
        </View>

        {selected === today && (
          <Pressable onPress={() => router.push('/')} style={styles.linkBtn} accessibilityRole="button">
            <Text style={styles.linkBtnText}>今日の画面で記録する</Text>
          </Pressable>
        )}
        {selected === tomorrow && (
          <Pressable onPress={() => router.push('/tomorrow')} style={styles.linkBtn} accessibilityRole="button">
            <Text style={styles.linkBtnText}>明日の予定は「明日」タブで組んで確定する</Text>
          </Pressable>
        )}

        {editable && (
          <View style={styles.presets}>
            {PRESETS.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => onPreset(p.id)}
                style={[styles.preset, preset === p.id && styles.presetOn]}
                accessibilityRole="radio"
                accessibilityState={{ checked: preset === p.id }}
              >
                <Text style={[styles.presetText, preset === p.id && { color: '#fff' }]}>{p.name}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {items.length === 0 && (
          <Text style={styles.empty}>{selected < today ? 'この日の予定の記録はありません' : '予定はありません'}</Text>
        )}

        {items.map((item) =>
          editable ? (
            <PlanRow
              key={item.id}
              item={item}
              onPressTime={() => onPressTime(item)}
              onToggleNotify={async () => {
                await updateItemNotify(db, item.id, !item.notify);
                await changed();
              }}
              onDelete={async () => {
                await deleteItem(db, item.id);
                await changed();
              }}
            />
          ) : (
            <PlanRow key={item.id} item={item} />
          )
        )}

        {editable && (
          <>
            <Pressable onPress={() => setAdding(true)} style={styles.add} accessibilityRole="button">
              <Text style={styles.addText}>＋ 予定を追加</Text>
            </Pressable>
            <Text style={styles.hint}>通知は、その日の前日に「明日」タブで確定したときにセットされます</Text>
          </>
        )}
      </View>

      <WeekSummary today={today} />

      <AddItemModal
        visible={adding}
        onClose={() => setAdding(false)}
        onAdd={async (tpl: TemplateItem) => {
          await addItem(db, selected, tpl);
          setAdding(false);
          await changed();
        }}
      />
    </ScrollView>
  );
}

function Legend({ color, label, filled }: { color: string; label: string; filled?: boolean }) {
  return (
    <View style={styles.legendItem}>
      <View
        style={[styles.legendDot, filled ? { backgroundColor: color } : { borderWidth: 2, borderColor: color }]}
      />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, color: colors.text, fontSize: font.title, fontWeight: '700' },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navText: { color: colors.textDim, fontSize: 24 },
  month: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sums: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md },
  sum: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.md },
  sumLabel: { color: colors.textDim, fontSize: font.tiny },
  sumBig: { color: colors.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sumUnit: { color: colors.textDim, fontSize: font.small, fontWeight: '400' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  week: { width: `${100 / 7}%`, textAlign: 'center', color: colors.muted, fontSize: 11, marginBottom: 4 },
  cell: { width: `${100 / 7}%`, height: 50, alignItems: 'center', gap: 3 },
  num: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  numYes: { backgroundColor: colors.done },
  numNo: { borderWidth: 2, borderColor: colors.miss },
  numToday: { borderWidth: 2, borderColor: colors.accent },
  numSel: { backgroundColor: colors.accent, borderWidth: 0 },
  numText: { color: colors.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  bar: { width: 26, height: 3, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.textDim },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, marginVertical: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendBar: { width: 14, height: 3, borderRadius: 2, backgroundColor: colors.textDim },
  legendText: { color: colors.textDim, fontSize: 11 },
  dayCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.sm },
  dayHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, paddingHorizontal: spacing.xs },
  dayTitle: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '700' },
  dayBadge: {
    color: colors.textDim,
    backgroundColor: colors.cardAlt,
    fontSize: 11,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  linkBtn: {
    backgroundColor: tint(colors.accent, 0.14),
    borderRadius: radius.md,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  linkBtnText: { color: '#9cc0ff', fontSize: font.small, fontWeight: '600' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  preset: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  presetOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  presetText: { color: colors.textDim, fontSize: 12 },
  empty: { color: colors.textDim, fontSize: font.small, padding: spacing.sm },
  add: {
    marginTop: spacing.xs,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 11, marginTop: spacing.sm, textAlign: 'center' },
});
