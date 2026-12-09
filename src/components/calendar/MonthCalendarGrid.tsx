import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { Transaction } from '@/src/types/models';
import { buildMonthCalendarCells, toDateKey } from '@/src/utils/date';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function formatCompactYuan(cents: number): string {
  const yuan = cents / 100;
  if (yuan >= 10000) return `${(yuan / 10000).toFixed(1)}w`;
  if (yuan >= 1000) return `${Math.round(yuan)}`;
  if (Number.isInteger(yuan)) return `${yuan}`;
  return yuan.toFixed(1);
}

export function MonthCalendarGrid({
  year,
  monthIndex0,
  transactions,
  selectedDateKey,
  onSelectDate,
}: {
  year: number;
  monthIndex0: number;
  transactions: Transaction[];
  selectedDateKey: string | null;
  onSelectDate: (dateKey: string) => void;
}) {
  const { colors } = useAppTheme();
  const todayKey = toDateKey(new Date());

  const cells = useMemo(() => buildMonthCalendarCells(year, monthIndex0), [year, monthIndex0]);

  const dailyTotals = useMemo(() => {
    const map: Record<string, { expense: number; income: number }> = {};
    for (const tx of transactions) {
      if (tx.deletedAt) continue;
      const k = toDateKey(tx.occurredAt);
      if (!map[k]) map[k] = { expense: 0, income: 0 };
      if (tx.type === 'expense') map[k].expense += tx.amountCents;
      else if (tx.type === 'income') map[k].income += tx.amountCents;
    }
    return map;
  }, [transactions]);

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
      <View style={styles.weekHeader}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={[styles.weekText, { color: colors.textMuted }]}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((cell) => {
          const stats = dailyTotals[cell.dateKey];
          const isSelected = selectedDateKey === cell.dateKey;
          const isToday = cell.dateKey === todayKey;

          return (
            <Pressable
              key={cell.dateKey}
              onPress={() => onSelectDate(cell.dateKey)}
              style={[
                styles.cell,
                isSelected && { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 1 },
                !isSelected && isToday && { backgroundColor: colors.surfaceAlt },
              ]}
            >
              <Text
                style={[
                  styles.dayNum,
                  {
                    color: !cell.inCurrentMonth
                      ? colors.textMuted
                      : isSelected
                      ? colors.primary
                      : colors.text,
                    fontWeight: isToday || isSelected ? '700' : '500',
                  },
                ]}
              >
                {cell.day}
              </Text>
              {stats && stats.expense > 0 ? (
                <Text style={[styles.miniVal, { color: colors.expense }]} numberOfLines={1}>
                  -{formatCompactYuan(stats.expense)}
                </Text>
              ) : null}
              {stats && stats.income > 0 ? (
                <Text style={[styles.miniVal, { color: colors.income }]} numberOfLines={1}>
                  +{formatCompactYuan(stats.income)}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    marginBottom: 12,
  },
  weekHeader: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.2857%',
    minHeight: 48,
    alignItems: 'center',
    paddingVertical: 4,
    borderRadius: 10,
  },
  dayNum: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  miniVal: {
    fontSize: 9,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
});
