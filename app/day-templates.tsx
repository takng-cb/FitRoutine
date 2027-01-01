import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AddItemModal } from '../src/components/AddItemModal';
import { PlanRow } from '../src/components/PlanRow';
import { colors, font, radius, spacing } from '../src/constants/theme';
import {
  type DayTemplateItem,
  addDayTemplateItem,
  copyDayTemplate,
  dayTemplateItems,
  deleteDayTemplateItem,
  updateDayTemplateItem,
} from '../src/lib/dayTemplates';
import { pickTime } from '../src/lib/timePicker';
import { dowOf, today } from '../src/lib/date';
import type { PlanItem, TemplateItem } from '../src/types';

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/** 表示用に予定の行の形へ（PlanRow を使い回す） */
const asRow = (it: DayTemplateItem): PlanItem => ({
  id: it.id,
  date: '',
  time: it.time,
  kind: it.kind,
  label: it.label,
  workoutDay: it.workoutDay ?? null,
  mealSlot: it.mealSlot ?? null,
  notify: it.notify,
  done: false,
  doneAt: null,
  position: 0,
});

/**
 * 曜日ごとの予定（2027-01-01 利用者の希望）。毎日の予定を作るときの元になる。
 * 直した内容は、これから作られる日から効く（すでに作られた日は、その日の画面で直す）
 */
export default function DayTemplatesScreen() {
  const db = useSQLiteContext();
  const [dow, setDow] = useState(dowOf(today()));
  const [items, setItems] = useState<DayTemplateItem[]>([]);
  const [adding, setAdding] = useState(false);
  const [copying, setCopying] = useState(false);

  const load = useCallback(async () => {
    setItems(await dayTemplateItems(db, dow));
  }, [db, dow]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onTime = async (it: DayTemplateItem) => {
    const t = await pickTime(it.time);
    if (t === undefined) return;
    await updateDayTemplateItem(db, it.id, { time: t });
    await load();
  };

  const onDelete = (it: DayTemplateItem) => {
    Alert.alert(`${WEEK[dow]}曜日の予定から外しますか`, it.label, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await deleteDayTemplateItem(db, it.id);
          await load();
        },
      },
    ]);
  };

  const onCopy = (to: number) => {
    setCopying(false);
    if (to === dow) return;
    Alert.alert(`${WEEK[dow]}曜日の予定を${WEEK[to]}曜日に写しますか`, `${WEEK[to]}曜日の今の予定は置き換わります。`, [
      { text: 'やめる', style: 'cancel' },
      {
        text: '写す',
        onPress: async () => {
          await copyDayTemplate(db, dow, to);
          setDow(to);
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.week} accessibilityRole="tablist">
        {WEEK.map((w, i) => (
          <Pressable
            key={w}
            onPress={() => setDow(i)}
            style={[styles.day, dow === i && styles.dayOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: dow === i }}
            accessibilityLabel={`${w}曜日`}
          >
            <Text style={[styles.dayText, dow === i && { color: '#fff' }]}>{w}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.note}>
        ここで直した内容は、これから作られる日から効きます。すでに作られた日（今日・明日など）は、その日の画面で直してください。
      </Text>

      {items.length === 0 && <Text style={styles.empty}>{WEEK[dow]}曜日の予定はありません</Text>}
      {items.map((it) => (
        <PlanRow
          key={it.id}
          item={asRow(it)}
          onPressTime={() => onTime(it)}
          onToggleNotify={async () => {
            await updateDayTemplateItem(db, it.id, { notify: !it.notify });
            await load();
          }}
          onDelete={() => onDelete(it)}
        />
      ))}

      <Pressable onPress={() => setAdding(true)} style={styles.add} accessibilityRole="button">
        <Text style={styles.addText}>＋ {WEEK[dow]}曜日に予定を追加</Text>
      </Pressable>

      {copying ? (
        <View style={styles.copyBox}>
          <Text style={styles.note}>写す先の曜日を選ぶ</Text>
          <View style={styles.week}>
            {WEEK.map((w, i) =>
              i === dow ? null : (
                <Pressable key={w} onPress={() => onCopy(i)} style={styles.day} accessibilityRole="button">
                  <Text style={styles.dayText}>{w}</Text>
                </Pressable>
              )
            )}
          </View>
        </View>
      ) : (
        <Pressable onPress={() => setCopying(true)} style={styles.copyBtn} accessibilityRole="button">
          <Text style={styles.copyText}>{WEEK[dow]}曜日の予定を別の曜日に写す</Text>
        </Pressable>
      )}

      <AddItemModal
        visible={adding}
        onClose={() => setAdding(false)}
        onAdd={async (tpl: TemplateItem) => {
          await addDayTemplateItem(db, dow, tpl);
          setAdding(false);
          await load();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xl * 2 },
  week: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  day: {
    flex: 1,
    minWidth: 40,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.accent },
  dayText: { color: colors.textDim, fontSize: 15, fontWeight: '700' },
  note: { color: colors.muted, fontSize: font.tiny, marginVertical: spacing.md, lineHeight: 18 },
  empty: { color: colors.textDim, fontSize: font.small, marginBottom: spacing.md },
  add: {
    marginTop: spacing.sm,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  copyBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  copyText: { color: colors.textDim, fontSize: font.small, textDecorationLine: 'underline' },
  copyBox: { marginTop: spacing.sm },
});
