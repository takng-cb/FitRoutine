export const colors = {
  bg: '#0f1115',
  card: '#191c22',
  cardAlt: '#20242c',
  border: '#2a2f39',
  text: '#f2f4f8',
  textDim: '#9aa3b2',
  accent: '#3b82f6',
  done: '#22c55e',
  warn: '#f59e0b',
  gym: '#8b5cf6',
  fitbox: '#06b6d4',
} as const;

export const kindColor: Record<string, string> = {
  routine: colors.textDim,
  fitbox: colors.fitbox,
  gym: colors.gym,
  stretch: colors.accent,
  kegel: colors.accent,
  plan: colors.warn,
  other: colors.textDim,
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 16 } as const;
