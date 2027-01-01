import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PlanItem } from '../types';
import { colors, radius, spacing } from '../constants/theme';
import { activityOf } from '../domain/activities';
import { BellIcon } from './BellIcon';

type Props = {
  item: PlanItem;
  onToggle?: () => void;
  onPress?: () => void;
  /** 右端に出す補助テキスト（「記録する →」など） */
  action?: string;
  /** 予定編集モードでの削除 */
  onDelete?: () => void;
  /** 時刻をタップしたとき（時刻の変更）。渡すと時刻が押せる見た目になる */
  onPressTime?: () => void;
  /** 行を長押ししたとき */
  onLongPress?: () => void;
  /** ベルを押したとき（通知のオン／オフ）。時刻がある項目だけベルを出す */
  onToggleNotify?: () => void;
};

export function PlanRow({
  item,
  onToggle,
  onPress,
  action,
  onDelete,
  onPressTime,
  onLongPress,
  onToggleNotify,
}: Props) {
  const accent = activityOf(item.kind).plan.color;

  return (
    <View style={styles.row}>
      <View style={[styles.bar, { backgroundColor: item.done ? colors.done : accent }]} />

      {onToggle && (
        <Pressable onPress={onToggle} hitSlop={10} style={styles.check}>
          <View style={[styles.box, item.done && styles.boxDone]}>
            {item.done && <Text style={styles.checkMark}>✓</Text>}
          </View>
        </Pressable>
      )}

      <Pressable
        style={styles.body}
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={!onPress && !onLongPress}
      >
        {onPressTime ? (
          <Pressable
            onPress={onPressTime}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 16 }}
            style={styles.timePress}
            accessibilityRole="button"
            accessibilityLabel={`時刻を変更（いまは${item.time ?? '時間未定'}）`}
          >
            <Text style={[styles.time, styles.timeEditable]}>{item.time ?? '時間未定'}</Text>
          </Pressable>
        ) : (
          <Text style={styles.time}>{item.time ?? '時間未定'}</Text>
        )}
        <Text style={[styles.label, item.done && styles.labelDone]} numberOfLines={2}>
          {item.label}
        </Text>
      </Pressable>

      {action && <Text style={styles.action}>{action}</Text>}

      {onToggleNotify && item.time && (
        <Pressable
          onPress={onToggleNotify}
          hitSlop={10}
          style={styles.bell}
          accessibilityRole="switch"
          accessibilityState={{ checked: item.notify }}
          accessibilityLabel={item.notify ? '通知する（押すとオフ）' : '通知しない（押すとオン）'}
        >
          <BellIcon on={item.notify} color={item.notify ? colors.accent : colors.textDim} />
        </Pressable>
      )}

      {onDelete && (
        <Pressable onPress={onDelete} hitSlop={10}>
          <Text style={styles.delete}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingRight: spacing.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  bar: { width: 4, alignSelf: 'stretch', marginRight: spacing.md },
  check: { paddingRight: spacing.md },
  box: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDone: { backgroundColor: colors.done, borderColor: colors.done },
  checkMark: { color: '#fff', fontSize: 15, fontWeight: '700' },
  body: { flex: 1 },
  time: { color: colors.textDim, fontSize: 12, marginBottom: 2 },
  timePress: { alignSelf: 'flex-start' },
  timeEditable: { color: colors.accent },
  label: { color: colors.text, fontSize: 16 },
  labelDone: { color: colors.textDim, textDecorationLine: 'line-through' },
  action: { color: colors.accent, fontSize: 13, marginLeft: spacing.sm },
  delete: { color: colors.textDim, fontSize: 16, paddingLeft: spacing.md },
  bell: { paddingLeft: spacing.md },
});
