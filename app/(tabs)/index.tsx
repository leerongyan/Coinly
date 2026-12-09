import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MonthCalendarGrid } from '@/src/components/calendar/MonthCalendarGrid';
import {
  Card,
  EmptyState,
  MoneyText,
  SegmentedControl,
} from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { BudgetProgressBar } from '@/src/components/transactions/BudgetProgressBar';
import { TransactionRow } from '@/src/components/transactions/TransactionRow';
import { useAppStore } from '@/src/store/useAppStore';
import { Transaction } from '@/src/types/models';
import { formatFriendlyDateLabel, pad2, toDateKey } from '@/src/utils/date';
import { computePeriodSummary } from '@/src/utils/financeCalc';

export default function BillsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();

  const ledgers = useAppStore((s) => s.ledgers);
  const accounts = useAppStore((s) => s.rawAccounts);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const budgets = useAppStore((s) => s.budgets);
  const settings = useAppStore((s) => s.settings);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const setSelectedMonth = useAppStore((s) => s.setSelectedMonth);
  const setActiveLedger = useAppStore((s) => s.setActiveLedger);

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const activeLedger = useMemo(
    () => ledgers.find((l) => l.id === settings.activeLedgerId) ?? ledgers[0],
    [ledgers, settings.activeLedgerId],
  );

  const [yearNum, monthNum] = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return [y || new Date().getFullYear(), m || new Date().getMonth() + 1];
  }, [selectedMonth]);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories],
  );
  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const monthTransactions = useMemo(() => {
    return transactions.filter(
      (tx) =>
        tx.ledgerId === activeLedger?.id &&
        tx.occurredAt.startsWith(selectedMonth),
    );
  }, [transactions, activeLedger?.id, selectedMonth]);

  const filteredTransactions = useMemo(() => {
    let list = monthTransactions;
    if (viewMode === 'calendar' && selectedDateKey) {
      list = list.filter((tx) => toDateKey(tx.occurredAt) === selectedDateKey);
    }
    if (keyword.trim()) {
      const kw = keyword.trim().toLowerCase();
      list = list.filter((tx) => {
        const catName = tx.categoryId ? categoryMap[tx.categoryId]?.name ?? '' : '';
        const accName = accountMap[tx.accountId]?.name ?? '';
        return (
          tx.note.toLowerCase().includes(kw) ||
          tx.merchant.toLowerCase().includes(kw) ||
          catName.toLowerCase().includes(kw) ||
          accName.toLowerCase().includes(kw)
        );
      });
    }
    return list;
  }, [monthTransactions, viewMode, selectedDateKey, keyword, categoryMap, accountMap]);

  const monthSummary = useMemo(
    () => computePeriodSummary(monthTransactions),
    [monthTransactions],
  );

  const totalBudgetCents = useMemo(() => {
    if (!activeLedger) return 0;
    const monthSpecific = budgets.find(
      (b) => b.ledgerId === activeLedger.id && b.categoryId === null && b.month === selectedMonth,
    );
    if (monthSpecific) return monthSpecific.amountCents;
    const recurring = budgets.find(
      (b) => b.ledgerId === activeLedger.id && b.categoryId === null && b.month === 'default',
    );
    return recurring?.amountCents ?? activeLedger.monthlyBudgetCents;
  }, [activeLedger, budgets, selectedMonth]);

  const groupedByDate = useMemo(() => {
    const groups: {
      dateKey: string;
      items: Transaction[];
      expenseCents: number;
      incomeCents: number;
    }[] = [];
    const indexMap = new Map<string, number>();

    for (const tx of filteredTransactions) {
      const dk = toDateKey(tx.occurredAt);
      let idx = indexMap.get(dk);
      if (idx === undefined) {
        idx = groups.length;
        indexMap.set(dk, idx);
        groups.push({ dateKey: dk, items: [], expenseCents: 0, incomeCents: 0 });
      }
      groups[idx].items.push(tx);
      if (tx.type === 'expense') groups[idx].expenseCents += tx.amountCents;
      else if (tx.type === 'income') groups[idx].incomeCents += tx.amountCents;
    }

    return groups;
  }, [filteredTransactions]);

  const shiftMonth = (delta: number) => {
    const d = new Date(yearNum, monthNum - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
    setSelectedDateKey(null);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setLedgerModalOpen(true)}
          style={[styles.ledgerChip, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
        >
          <Ionicons
            name={(activeLedger?.icon ?? 'book-outline') as keyof typeof Ionicons.glyphMap}
            size={16}
            color={activeLedger?.color ?? colors.primary}
          />
          <Text style={[styles.ledgerChipText, { color: colors.text }]}>
            {activeLedger?.name ?? '日常账本'}
          </Text>
          <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
        </Pressable>

        <View style={styles.topActions}>
          <Pressable
            onPress={() => router.push('/ai-capture')}
            style={[styles.aiPillBtn, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons name="sparkles" size={15} color={colors.primary} />
            <Text style={[styles.aiPillText, { color: colors.primary }]}>AI识图</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setSearchOpen((prev) => !prev);
              if (searchOpen) setKeyword('');
            }}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
          >
            <Ionicons name={searchOpen ? 'close' : 'search'} size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {searchOpen ? (
        <View style={styles.searchWrap}>
          <View
            style={[
              styles.searchInputBox,
              { backgroundColor: colors.surface, borderColor: colors.cardBorder },
            ]}
          >
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              value={keyword}
              onChangeText={setKeyword}
              placeholder="搜索商户、备注、分类或账户…"
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              autoFocus
            />
            {keyword ? (
              <Pressable onPress={() => setKeyword('')}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary Card */}
        <Card style={styles.summaryCard}>
          <View style={styles.monthSwitchRow}>
            <View style={styles.monthNav}>
              <Pressable onPress={() => shiftMonth(-1)} hitSlop={8}>
                <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
              </Pressable>
              <Text style={[styles.monthTitle, { color: colors.text }]}>
                {yearNum}年{monthNum}月
              </Text>
              <Pressable onPress={() => shiftMonth(1)} hitSlop={8}>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={{ width: 124 }}>
              <SegmentedControl
                items={[
                  { key: 'list', label: '明细' },
                  { key: 'calendar', label: '日历' },
                ]}
                value={viewMode}
                onChange={(v) => {
                  setViewMode(v);
                  if (v === 'list') setSelectedDateKey(null);
                }}
              />
            </View>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCol}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>本月支出</Text>
              <MoneyText
                cents={monthSummary.expenseCents}
                options={{ hidden: settings.hideAssets }}
                style={[styles.summaryBig, { color: colors.text }]}
              />
            </View>
            <View style={styles.summaryCol}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>本月收入</Text>
              <MoneyText
                cents={monthSummary.incomeCents}
                options={{ hidden: settings.hideAssets }}
                style={[styles.summaryMed, { color: colors.income }]}
              />
            </View>
            <View style={styles.summaryCol}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>月结余</Text>
              <MoneyText
                cents={monthSummary.balanceCents}
                options={{ hidden: settings.hideAssets, showSign: true }}
                style={[
                  styles.summaryMed,
                  { color: monthSummary.balanceCents >= 0 ? colors.text : colors.expense },
                ]}
              />
            </View>
          </View>

          <Pressable onPress={() => router.push('/budgets')}>
            <BudgetProgressBar
              label="月度预算"
              spentCents={monthSummary.expenseCents}
              budgetCents={totalBudgetCents}
              hidden={settings.hideAssets}
            />
          </Pressable>
        </Card>

        {viewMode === 'calendar' ? (
          <>
            <MonthCalendarGrid
              year={yearNum}
              monthIndex0={monthNum - 1}
              transactions={monthTransactions}
              selectedDateKey={selectedDateKey}
              onSelectDate={(dk) =>
                setSelectedDateKey((prev) => (prev === dk ? null : dk))
              }
            />
            {selectedDateKey ? (
              <View style={styles.dateFilterHint}>
                <Text style={[styles.dateFilterText, { color: colors.textSecondary }]}>
                  已筛选：{selectedDateKey}
                </Text>
                <Pressable onPress={() => setSelectedDateKey(null)}>
                  <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>
                    查看整月
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </>
        ) : null}

        {/* Transaction List */}
        {groupedByDate.length === 0 ? (
          <Card>
            <EmptyState
              icon="receipt-outline"
              title="本月暂无账单记录"
              subtitle="点击底部中间的「+」手动记一笔，或使用右上角「AI识图」导入消费截图"
              actionLabel="AI 截图识别记账"
              onAction={() => router.push('/ai-capture')}
            />
          </Card>
        ) : (
          groupedByDate.map((group) => (
            <Card key={group.dateKey} style={styles.groupCard}>
              <View style={[styles.groupHeader, { borderBottomColor: colors.divider }]}>
                <Text style={[styles.groupDate, { color: colors.textSecondary }]}>
                  {formatFriendlyDateLabel(group.dateKey)}
                </Text>
                <View style={styles.groupTotals}>
                  {group.expenseCents > 0 ? (
                    <Text style={[styles.groupTotalText, { color: colors.textSecondary }]}>
                      支{' '}
                      <MoneyText
                        cents={group.expenseCents}
                        options={{ showSymbol: false, hidden: settings.hideAssets }}
                      />
                    </Text>
                  ) : null}
                  {group.incomeCents > 0 ? (
                    <Text style={[styles.groupTotalText, { color: colors.income }]}>
                      收{' '}
                      <MoneyText
                        cents={group.incomeCents}
                        options={{ showSymbol: false, hidden: settings.hideAssets }}
                      />
                    </Text>
                  ) : null}
                </View>
              </View>

              {group.items.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  category={tx.categoryId ? categoryMap[tx.categoryId] : undefined}
                  account={accountMap[tx.accountId]}
                  toAccount={tx.toAccountId ? accountMap[tx.toAccountId] : undefined}
                  hidden={settings.hideAssets}
                  onPress={() =>
                    router.push({ pathname: '/add-transaction', params: { id: tx.id } })
                  }
                />
              ))}
            </Card>
          ))
        )}
      </ScrollView>

      {/* Ledger Switcher Modal */}
      <Modal
        visible={ledgerModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLedgerModalOpen(false)}
      >
        <Pressable style={[styles.modalOverlay, { backgroundColor: colors.overlay }]} onPress={() => setLedgerModalOpen(false)}>
          <Pressable style={[styles.modalSheet, { backgroundColor: colors.surface }]} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>切换账本</Text>
              <Pressable
                onPress={() => {
                  setLedgerModalOpen(false);
                  router.push('/ledgers');
                }}
              >
                <Text style={{ color: colors.primary, fontWeight: '600' }}>管理账本</Text>
              </Pressable>
            </View>
            {ledgers.map((l) => {
              const active = l.id === activeLedger?.id;
              return (
                <Pressable
                  key={l.id}
                  onPress={async () => {
                    await setActiveLedger(l.id);
                    setLedgerModalOpen(false);
                  }}
                  style={[
                    styles.ledgerRow,
                    { backgroundColor: active ? colors.primarySoft : colors.surfaceAlt },
                  ]}
                >
                  <View style={styles.ledgerRowLeft}>
                    <Ionicons
                      name={l.icon as keyof typeof Ionicons.glyphMap}
                      size={18}
                      color={l.color}
                    />
                    <Text style={[styles.ledgerRowName, { color: colors.text }]}>{l.name}</Text>
                  </View>
                  {active ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  ledgerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ledgerChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  aiPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  searchInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  summaryCard: {
    padding: 16,
  },
  monthSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  summaryGrid: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  summaryCol: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 11,
    marginBottom: 4,
  },
  summaryBig: {
    fontSize: 20,
    fontWeight: '800',
  },
  summaryMed: {
    fontSize: 16,
    fontWeight: '700',
  },
  dateFilterHint: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  dateFilterText: {
    fontSize: 12,
  },
  groupCard: {
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: 8,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  groupTotals: {
    flexDirection: 'row',
    gap: 10,
  },
  groupTotalText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  modalSheet: {
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
  },
  ledgerRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ledgerRowName: {
    fontSize: 15,
    fontWeight: '600',
  },
});
