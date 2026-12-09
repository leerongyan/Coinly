import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { formatCents } from '@/src/utils/currency';
import { computeBudgetUsage } from '@/src/utils/financeCalc';

export function BudgetProgressBar({
  label,
  spentCents,
  budgetCents,
  hidden = false,
}: {
  label: string;
  spentCents: number;
  budgetCents: number;
  hidden?: boolean;
}) {
  const { colors } = useAppTheme();
  if (budgetCents <= 0) return null;

  const { remainingCents, ratio, isOverBudget } = computeBudgetUsage(spentCents, budgetCents);
  const clampedPct = Math.min(100, Math.max(0, ratio * 100));
  const barColor = isOverBudget
    ? colors.danger
    : ratio >= 0.8
    ? colors.warning
    : colors.primary;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[styles.statusText, { color: isOverBudget ? colors.danger : colors.textSecondary }]}>
          {isOverBudget
            ? `已超支 ${formatCents(Math.abs(remainingCents), { hidden })}`
            : `剩余 ${formatCents(remainingCents, { hidden })}`}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
        <View style={[styles.fill, { width: `${clampedPct}%`, backgroundColor: barColor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
  statusText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
