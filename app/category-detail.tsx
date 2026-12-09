import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Card, EmptyState, MoneyText } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { TransactionRow } from '@/src/components/transactions/TransactionRow';
import { useAppStore } from '@/src/store/useAppStore';

export default function CategoryDetailScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    categoryId: string;
    categoryName?: string;
    txType?: string;
    startDate?: string;
    endDate?: string;
  }>();

  const categories = useAppStore((s) => s.categories);
  const accounts = useAppStore((s) => s.rawAccounts);
  const transactions = useAppStore((s) => s.transactions);
  const settings = useAppStore((s) => s.settings);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories],
  );
  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (t.ledgerId !== settings.activeLedgerId) return false;
      if (params.txType && t.type !== params.txType) return false;
      if (params.startDate && t.occurredAt < params.startDate) return false;
      if (params.endDate && t.occurredAt > params.endDate) return false;
      if (params.categoryId === 'uncategorized') return !t.categoryId;
      return t.categoryId === params.categoryId;
    });
  }, [transactions, settings.activeLedgerId, params]);

  const totalCents = useMemo(
    () => filtered.reduce((acc, t) => acc + t.amountCents, 0),
    [filtered],
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {params.categoryName || '分类'} · 共 {filtered.length} 笔
        </Text>
        <MoneyText
          cents={totalCents}
          options={{ hidden: settings.hideAssets }}
          style={[styles.total, { color: colors.text }]}
        />
      </Card>

      <Card style={{ paddingVertical: 8, paddingHorizontal: 6 }}>
        {filtered.length === 0 ? (
          <EmptyState title="该分类下暂无账单" />
        ) : (
          filtered.map((tx) => (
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
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  total: { fontSize: 26, fontWeight: '800', marginTop: 4 },
});
