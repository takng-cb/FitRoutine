import { StyleSheet } from 'react-native';
import { colors, radius, spacing } from '../../constants/theme';

/** 記録タブの各欄で共通の見た目 */
export const logStyles = StyleSheet.create({
  section: {
    color: colors.textDim,
    fontSize: 13,
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.lg },
  note: { color: colors.textDim, fontSize: 12, marginTop: spacing.md, lineHeight: 18 },
  noteTop: { color: colors.textDim, fontSize: 12 },
  segRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  seg: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
    minHeight: 32,
    justifyContent: 'center',
  },
  segOn: { backgroundColor: colors.accent },
  segText: { color: colors.textDim, fontSize: 12 },
  segTextOn: { color: '#fff', fontWeight: '600' },
});
