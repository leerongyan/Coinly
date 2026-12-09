import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CategoryIcon, MoneyText } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { Account, Category, Transaction } from '@/src/types/models';
import { formatTimeHHmm } from '@/src/utils/date';

export function TransactionRow({
  transaction,
  category,
  account,
  toAccount,
  hidden = false,
  onPress,
}: {
  transaction: Transaction;
  category?: Category;
  account?: Account;
  toAccount?: Account;
  hidden?: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();

  const isTransfer = transaction.type === 'transfer';
  const isIncome = transaction.type === 'income';
  const icon = isTransfer
    ? 'swap-horizontal-outline'
    : category?.icon ?? 'pricetag-outline';
  const iconColor = isTransfer
    ? colors.transfer
    : category?.color ?? colors.primary;

  const title = isTransfer
    ? `${account?.name ?? '账户'} → ${toAccount?.name ?? '账户'}`
    : category?.name ?? (isIncome ? '其他收入' : '其他支出');

  const subtitleParts: string[] = [];
  if (transaction.merchant) subtitleParts.push(transaction.merchant);
  if (transaction.note && transaction.note !== transaction.merchant) {
    subtitleParts.push(transaction.note);
  }
  const subtitle = subtitleParts.join(' · ') || formatTimeHHmm(transaction.occurredAt);

  const amountColor = isTransfer
    ? colors.transfer
    : isIncome
    ? colors.income
    : colors.text;

  const displayCents =
    transaction.type === 'expense' ? -transaction.amountCents : transaction.amountCents;

  const isAiSource =
    transaction.source === 'ai_image' ||
    transaction.source === 'ai_text' ||
    transaction.source === 'shortcut';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' },
      ]}
    >
      <CategoryIcon icon={icon} color={iconColor} size={40} />
      <View style={styles.mid}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
          {isAiSource ? (
            <View style={[styles.aiBadge, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="sparkles" size={10} color={colors.primary} />
              <Text style={[styles.aiBadgeText, { color: colors.primary }]}>AI</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <View style={styles.right}>
        <MoneyText
          cents={displayCents}
          options={{
            showSymbol: true,
            showSign: transaction.type !== 'transfer',
            hidden,
          }}
          style={[styles.amount, { color: amountColor }]}
        />
        <Text style={[styles.accText, { color: colors.textMuted }]} numberOfLines={1}>
          {isTransfer ? formatTimeHHmm(transaction.occurredAt) : account?.name ?? '默认账户'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  mid: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  aiBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
  },
  accText: {
    fontSize: 11,
    marginTop: 2,
  },
});
