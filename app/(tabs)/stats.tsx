import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DonutChart, DonutSlice } from '@/src/components/charts/DonutChart';
import { BarDatum, TrendBarChart } from '@/src/components/charts/TrendBarChart';
import {
  Card,
  CategoryIcon,
  EmptyState,
  MoneyText,
  SegmentedControl,
} from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { useAppStore } from '@/src/store/useAppStore';
import {
  getMonthRange,
  getWeekRange,
  getYearRange,
  pad2,
} from '@/src/utils/date';

type PeriodScope = 'week' | 'month' | 'year';

export default function StatsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const transactions = useAppStore((s) => s.transactions);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);

  const [scope, setScope] = useState<PeriodScope>('month');
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [offset, setOffset] = useState(0);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories],
  );

  const periodInfo = useMemo(() => {
    const now = new Date();
    if (scope === 'week') {
      const anchor = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset * 7);
      const range = getWeekRange(anchor);
      const label = `${range.start.slice(5, 10)} ~ ${range.end.slice(5, 10)}`;
      return { ...range, label };
    }
    if (scope === 'month') {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const range = getMonthRange(d.getFullYear(), d.getMonth());
      const label = `${d.getFullYear()}年${d.getMonth() + 1}月`;
      return { ...range, label, year: d.getFullYear(), monthIndex0: d.getMonth() };
    }
    const y = now.getFullYear() + offset;
    const range = getYearRange(y);
    return { ...range, label: `${y}年`, year: y };
  }, [scope, offset]);

  const scopedTxs = useMemo(() => {
    return transactions.filter(
      (tx) =>
        tx.ledgerId === settings.activeLedgerId &&
        tx.type === txType &&
        tx.occurredAt >= periodInfo.start &&
        tx.occurredAt <= periodInfo.end,
    );
  }, [transactions, settings.activeLedgerId, txType, periodInfo]);

  const totalCents = useMemo(
    () => scopedTxs.reduce((acc, t) => acc + t.amountCents, 0),
    [scopedTxs],
  );

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { id: string; name: string; icon: string; color: string; amountCents: number; count: number }> = {};
    for (const tx of scopedTxs) {
      const cat = tx.categoryId ? categoryMap[tx.categoryId] : undefined;
      const cid = cat?.id ?? 'uncategorized';
      if (!map[cid]) {
        map[cid] = {
          id: cid,
          name: cat?.name ?? (txType === 'expense' ? '其他支出' : '其他收入'),
          icon: cat?.icon ?? 'pricetag-outline',
          color: cat?.color ?? colors.primary,
          amountCents: 0,
          count: 0,
        };
      }
      map[cid].amountCents += tx.amountCents;
      map[cid].count += 1;
    }
    return Object.values(map).sort((a, b) => b.amountCents - a.amountCents);
  }, [scopedTxs, categoryMap, txType, colors.primary]);

  const donutSlices: DonutSlice[] = useMemo(
    () =>
      categoryBreakdown.map((c) => ({
        id: c.id,
        label: c.name,
        valueCents: c.amountCents,
        color: c.color,
      })),
    [categoryBreakdown],
  );

  const barData: BarDatum[] = useMemo(() => {
    if (scope === 'week') {
      const labels = ['一', '二', '三', '四', '五', '六', '日'];
      const startDay = new Date(periodInfo.start.slice(0, 10) + 'T00:00:00');
      const map: Record<string, number> = {};
      for (const tx of scopedTxs) {
        const dk = tx.occurredAt.slice(0, 10);
        map[dk] = (map[dk] ?? 0) + tx.amountCents;
      }
      return labels.map((lbl, idx) => {
        const d = new Date(startDay);
        d.setDate(startDay.getDate() + idx);
        const dk = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        return { label: lbl, valueCents: map[dk] ?? 0 };
      });
    }

    if (scope === 'month') {
      const y = Number(periodInfo.start.slice(0, 4));
      const m = Number(periodInfo.start.slice(5, 7));
      const days = new Date(y, m, 0).getDate();
      const map: Record<number, number> = {};
      for (const tx of scopedTxs) {
        const day = Number(tx.occurredAt.slice(8, 10));
        map[day] = (map[day] ?? 0) + tx.amountCents;
      }
      return Array.from({ length: days }, (_, i) => ({
        label: String(i + 1),
        valueCents: map[i + 1] ?? 0,
      }));
    }

    // year
    const map: Record<number, number> = {};
    for (const tx of scopedTxs) {
      const m = Number(tx.occurredAt.slice(5, 7));
      map[m] = (map[m] ?? 0) + tx.amountCents;
    }
    return Array.from({ length: 12 }, (_, i) => ({
      label: `${i + 1}月`,
      valueCents: map[i + 1] ?? 0,
    }));
  }, [scope, periodInfo.start, scopedTxs]);

  const chartWidth = Math.max(260, Dimensions.get('window').width - 68);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>收支统计</Text>
        <View style={{ width: 132 }}>
          <SegmentedControl
            items={[
              { key: 'expense', label: '支出' },
              { key: 'income', label: '收入' },
            ]}
            value={txType}
            onChange={setTxType}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <SegmentedControl
          items={[
            { key: 'week', label: '按周' },
            { key: 'month', label: '按月' },
            { key: 'year', label: '按年' },
          ]}
          value={scope}
          onChange={(s) => {
            setScope(s);
            setOffset(0);
          }}
        />

        <View style={styles.periodNav}>
          <Pressable onPress={() => setOffset((o) => o - 1)} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
          </Pressable>
          <Text style={[styles.periodLabel, { color: colors.text }]}>{periodInfo.label}</Text>
          <Pressable onPress={() => setOffset((o) => o + 1)} hitSlop={8}>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>

        <Card>
          <DonutChart
            slices={donutSlices}
            centerLabel={txType === 'expense' ? '总支出' : '总收入'}
            totalCents={totalCents}
            hidden={settings.hideAssets}
          />
        </Card>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {txType === 'expense' ? '支出趋势' : '收入趋势'}
          </Text>
          <TrendBarChart
            data={barData}
            barColor={txType === 'expense' ? colors.primary : colors.income}
            width={chartWidth}
          />
        </Card>

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>分类排行</Text>
          {categoryBreakdown.length === 0 ? (
            <EmptyState
              icon="pie-chart-outline"
              title="该周期暂无数据"
              subtitle="记一笔后即可查看清晰的分类占比与消费趋势"
            />
          ) : (
            categoryBreakdown.map((item) => {
              const pct = totalCents > 0 ? Math.round((item.amountCents / totalCents) * 1000) / 10 : 0;
              return (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    router.push({
                      pathname: '/category-detail',
                      params: {
                        categoryId: item.id,
                        categoryName: item.name,
                        txType,
                        startDate: periodInfo.start,
                        endDate: periodInfo.end,
                      },
                    })
                  }
                  style={styles.rankRow}
                >
                  <CategoryIcon icon={item.icon} color={item.color} size={36} />
                  <View style={styles.rankMid}>
                    <View style={styles.rankTopLine}>
                      <Text style={[styles.rankName, { color: colors.text }]}>
                        {item.name} · {item.count}笔
                      </Text>
                      <Text style={[styles.rankPct, { color: colors.textSecondary }]}>
                        {pct.toFixed(1)}%
                      </Text>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${Math.min(100, pct)}%`, backgroundColor: item.color },
                        ]}
                      />
                    </View>
                  </View>
                  <MoneyText
                    cents={item.amountCents}
                    options={{ hidden: settings.hideAssets }}
                    style={[styles.rankAmount, { color: colors.text }]}
                  />
                </Pressable>
              );
            })
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  periodNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 4,
  },
  periodLabel: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 10,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 10,
  },
  rankMid: {
    flex: 1,
  },
  rankTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  rankName: {
    fontSize: 14,
    fontWeight: '600',
  },
  rankPct: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  rankAmount: {
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 6,
  },
});
