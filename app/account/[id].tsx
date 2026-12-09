import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, CategoryIcon, EmptyState, MoneyText } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { TransactionRow } from '@/src/components/transactions/TransactionRow';
import { ACCOUNT_TYPE_LABELS } from '@/src/constants/defaults';
import { useAppStore } from '@/src/store/useAppStore';

export default function AccountDetailScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const accounts = useAppStore((s) => s.accounts);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const settings = useAppStore((s) => s.settings);

  const account = useMemo(() => accounts.find((a) => a.id === id), [accounts, id]);
  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories],
  );
  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const accountTxs = useMemo(
    () => transactions.filter((t) => t.accountId === id || t.toAccountId === id),
    [transactions, id],
  );

  if (!account) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
        <EmptyState title="未找到该账户" />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.hero}>
        <View style={styles.heroTop}>
          <CategoryIcon icon={account.icon} color={account.color} size={44} />
          <View style={{ marginLeft: 12 }}>
            <Text style={[styles.name, { color: colors.text }]}>{account.name}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              {ACCOUNT_TYPE_LABELS[account.type]} · {accountTxs.length} 笔流水
            </Text>
          </View>
        </View>
        <Text style={[styles.balLabel, { color: colors.textSecondary }]}>当前余额</Text>
        <MoneyText
          cents={account.balanceCents}
          options={{ hidden: settings.hideAssets }}
          style={[
            styles.balVal,
            { color: account.balanceCents < 0 ? colors.expense : colors.text },
          ]}
        />
      </Card>

      <Card style={{ paddingVertical: 8, paddingHorizontal: 6 }}>
        {accountTxs.length === 0 ? (
          <EmptyState icon="wallet-outline" title="该账户暂无流水记录" />
        ) : (
          accountTxs.map((tx) => (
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
  hero: { padding: 18 },
  heroTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  name: { fontSize: 17, fontWeight: '700' },
  balLabel: { fontSize: 12 },
  balVal: { fontSize: 28, fontWeight: '800', marginTop: 4 },
});
