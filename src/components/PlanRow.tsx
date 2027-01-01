import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PlanItem } from '../types';
import { colors, font, radius, spacing, tint } from '../constants/theme';
import { activityOf } from '../domain/activities';
import { BellIcon } from './BellIcon';
import { CheckIcon } from './TabIcons';

type Props = {
  item: PlanItem;
  onToggle?: () => void;
  /** 行を押したとき（記録画面を開く）。渡すと右端に「›」が出る */
  onPress?: () => void;
  /** 右端に出す今の状態（「480 kcal」「1 / 7 種目」「まだ」など）。色は活動の色 */
  meta?: string;
  /** 予定編集モードでの削除 */
  onDelete?: () => void;
  /** 時刻をタップしたとき（時刻の変更） */
  onPressTime?: () => void;
  /** 行を長押ししたとき */
  onLongPress?: () => void;
  /** ベルを押したとき（通知のオン／オフ）。時刻がある項目だけベルを出す */
  onToggleNotify?: () => void;
};

/**
 * 予定の1行（画面案 v2）。左端の色は活動の色、丸で完了、時刻・名前・状態・「›」の順。
 * 記録画面を持つ活動（食事・筋トレ）は行を押すとその画面が開く
 */
export function PlanRow({
  item,
  onToggle,
  onPress,
  meta,
  onDelete,
  onPressTime,
  onLongPress,
  onToggleNotify,
}: Props) {
  const accent = activityOf(item.kind).plan.color;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && (onPress || onLongPress) && styles.pressed]}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `${item.label}を開く` : undefined}
    >
      <View style={[styles.bar, { backgroundColor: item.done ? colors.done : accent }]} />

      {onToggle && (
        <Pressable
          onPress={onToggle}
          hitSlop={12}
          style={styles.check}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.done }}
          accessibilityLabel={`${item.label}を完了にする`}
        >
          <View style={[styles.box, item.done && styles.boxDone]}>
            {item.done && <CheckIcon color={colors.bg} />}
          </View>
        </Pressable>
      )}

      {onPressTime ? (
        <Pressable
          onPress={onPressTime}
          hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel={`時刻を変更（いまは${item.time ?? '時間未定'}）`}
        >
          <Text style={[styles.time, styles.timeEditable]}>{item.time ?? '未定'}</Text>
        </Pressable>
      ) : (
        <Text style={styles.time}>{item.time ?? '未定'}</Text>
      )}

      <Text style={[styles.label, item.done && !onPress && styles.labelDone]} numberOfLines={2}>
        {item.label}
      </Text>

      {meta && (
        <Text style={[styles.meta, { color: accent, backgroundColor: tint(accent, 0.14) }]}>{meta}</Text>
      )}

      {onToggleNotify && item.time && (
        <Pressable
          onPress={onToggleNotify}
          hitSlop={10}
          style={styles.bell}
          accessibilityRole="switch"
          accessibilityState={{ checked: item.notify }}
          accessibilityLabel={item.notify ? '通知する（押すとオフ）' : '通知しない（押すとオン）'}
        >
          <BellIcon on={item.notify} color={item.notify ? colors.accent : colors.muted} />
        </Pressable>
      )}

      {onPress && <Text style={styles.arrow}>›</Text>}

      {onDelete && (
        <Pressable onPress={onDelete} hitSlop={10} accessibilityLabel={`${item.label}を外す`}>
          <Text style={styles.delete}>✕</Text>
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 54,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingRight: spacing.md,
    marginBottom: 6,
  },
  pressed: { backgroundColor: colors.cardAlt },
  bar: { width: 4, alignSelf: 'stretch', marginVertical: 12, borderRadius: 2, marginLeft: spacing.md - 4 },
  check: {},
  box: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#4a5160',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDone: { backgroundColor: colors.done, borderColor: colors.done },
  time: { color: colors.textDim, fontSize: font.small, width: 42, fontVariant: ['tabular-nums'] },
  timeEditable: { textDecorationLine: 'underline', textDecorationColor: colors.border },
  label: { flex: 1, color: colors.text, fontSize: font.body },
  labelDone: { color: colors.muted, textDecorationLine: 'line-through' },
  meta: {
    fontSize: font.tiny,
    fontWeight: '600',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  arrow: { color: colors.muted, fontSize: 22, lineHeight: 24 },
  delete: { color: colors.textDim, fontSize: 16, paddingLeft: spacing.xs },
  bell: {},
});
