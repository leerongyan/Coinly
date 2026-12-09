import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryIcon, SegmentedControl } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { CalculatorKeypad } from '@/src/components/keypad/CalculatorKeypad';
import { useAppStore } from '@/src/store/useAppStore';
import { Transaction, TransactionType } from '@/src/types/models';
import {
  appendKeypadKey,
  evaluateKeypadExpression,
  hasPendingOperator,
} from '@/src/utils/calculator';
import { formatCentsPlain } from '@/src/utils/currency';
import { pad2, toDateKey, toLocalDateTimeString } from '@/src/utils/date';
import { showAlert, showConfirm } from '@/src/utils/dialog';
import { createId } from '@/src/utils/id';

export default function AddTransactionScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; type?: TransactionType }>();

  const transactions = useAppStore((s) => s.transactions);
  const categories = useAppStore((s) => s.categories);
  const accounts = useAppStore((s) => s.rawAccounts);
  const settings = useAppStore((s) => s.settings);
  const saveTransaction = useAppStore((s) => s.saveTransaction);
  const removeTransaction = useAppStore((s) => s.removeTransaction);

  const editingTx = useMemo(
    () => (params.id ? transactions.find((t) => t.id === params.id) : undefined),
    [params.id, transactions],
  );

  const [txType, setTxType] = useState<TransactionType>(
    editingTx?.type ?? params.type ?? 'expense',
  );
  const [expression, setExpression] = useState<string>(
    editingTx ? formatCentsPlain(editingTx.amountCents) : '0',
  );
  const [categoryId, setCategoryId] = useState<string | null>(editingTx?.categoryId ?? null);
  const [accountId, setAccountId] = useState<string>(
    editingTx?.accountId ?? accounts[0]?.id ?? '',
  );
  const [toAccountId, setToAccountId] = useState<string>(
    editingTx?.toAccountId ?? accounts[1]?.id ?? accounts[0]?.id ?? '',
  );
  const [occurredAt, setOccurredAt] = useState<string>(
    editingTx?.occurredAt ?? toLocalDateTimeString(),
  );
  const [merchant, setMerchant] = useState<string>(editingTx?.merchant ?? '');
  const [note, setNote] = useState<string>(editingTx?.note ?? '');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === (txType === 'income' ? 'income' : 'expense')),
    [categories, txType],
  );

  const effectiveCategoryId = useMemo(() => {
    if (txType === 'transfer') return null;
    if (categoryId && filteredCategories.some((c) => c.id === categoryId)) {
      return categoryId;
    }
    return filteredCategories[0]?.id ?? null;
  }, [txType, categoryId, filteredCategories]);

  const effectiveAccountId = accountId || accounts[0]?.id || '';
  const effectiveToAccountId = toAccountId || accounts[1]?.id || accounts[0]?.id || '';

  const handleTypeChange = (nextType: TransactionType) => {
    setTxType(nextType);
    if (nextType === 'transfer') {
      setCategoryId(null);
    } else {
      const nextCats = categories.filter((c) => c.type === nextType);
      setCategoryId(nextCats[0]?.id ?? null);
    }
  };

  const setRelativeDay = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const timePart = occurredAt.slice(11, 19) || '12:00:00';
    setOccurredAt(
      `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${timePart}`,
    );
  };

  const todayKey = toDateKey(new Date());
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yestKey = toDateKey(yestDate);
  const currentDateKey = toDateKey(occurredAt);

  const commitTransaction = async (stayForNext: boolean) => {
    const evaluatedYuan = evaluateKeypadExpression(expression);
    const amountCents = Math.round(evaluatedYuan * 100);
    if (amountCents <= 0) {
      showAlert('提示', '请输入大于 0 的金额');
      return;
    }
    if (!effectiveAccountId) {
      showAlert('提示', '请先选择账户');
      return;
    }
    if (txType === 'transfer' && (!effectiveToAccountId || effectiveToAccountId === effectiveAccountId)) {
      showAlert('提示', '转账请选择不同的转入账户');
      return;
    }

    const now = toLocalDateTimeString();
    const tx: Transaction = {
      id: editingTx?.id ?? createId('tx'),
      ledgerId: editingTx?.ledgerId ?? settings.activeLedgerId,
      type: txType,
      amountCents,
      categoryId: effectiveCategoryId,
      accountId: effectiveAccountId,
      toAccountId: txType === 'transfer' ? effectiveToAccountId : null,
      occurredAt,
      note: note.trim(),
      merchant: merchant.trim(),
      source: editingTx?.source ?? 'manual',
      aiConfidence: editingTx?.aiConfidence ?? null,
      syncStatus: 'local',
      deletedAt: null,
      createdAt: editingTx?.createdAt ?? now,
      updatedAt: now,
    };

    await saveTransaction(tx);
    if (stayForNext && !editingTx) {
      setExpression('0');
      setMerchant('');
      setNote('');
      showAlert('已保存', '已入账，可以继续记下一笔');
    } else {
      router.back();
    }
  };

  const handleEqualOrDone = () => {
    if (hasPendingOperator(expression)) {
      const result = evaluateKeypadExpression(expression);
      setExpression(result > 0 ? String(Number(result.toFixed(2))) : '0');
      return;
    }
    commitTransaction(false);
  };

  const handleDelete = () => {
    if (!editingTx) return;
    showConfirm(
      '删除账单',
      '确定要删除这笔账单吗？',
      async () => {
        await removeTransaction(editingTx.id);
        router.back();
      },
      '删除',
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      {/* Modal Header */}
      <View style={[styles.header, { borderBottomColor: colors.divider }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={{ color: colors.textSecondary, fontSize: 15 }}>取消</Text>
        </Pressable>

        <View style={{ width: 200 }}>
          <SegmentedControl
            items={[
              { key: 'expense', label: '支出' },
              { key: 'income', label: '收入' },
              { key: 'transfer', label: '转账' },
            ]}
            value={txType}
            onChange={handleTypeChange}
          />
        </View>

        {editingTx ? (
          <Pressable onPress={handleDelete} hitSlop={8}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              router.replace('/ai-capture');
            }}
            style={[styles.aiBtn, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons name="sparkles" size={14} color={colors.primary} />
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>识图</Text>
          </Pressable>
        )}
      </View>

      {/* Amount Banner */}
      <View style={[styles.amountBar, { backgroundColor: colors.surface, borderBottomColor: colors.divider }]}>
        <Text style={[styles.currencySign, { color: colors.textSecondary }]}>¥</Text>
        <Text
          style={[
            styles.amountDisplay,
            {
              color:
                txType === 'income'
                  ? colors.income
                  : txType === 'transfer'
                  ? colors.transfer
                  : colors.text,
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {expression}
        </Text>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {/* Category Grid or Transfer Account */}
        {txType === 'transfer' ? (
          <View style={[styles.sectionBox, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>转出账户</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {accounts.map((acc) => {
                const active = acc.id === effectiveAccountId;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => setAccountId(acc.id)}
                    style={[
                      styles.accChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                        borderColor: active ? colors.primary : 'transparent',
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? colors.primary : colors.text, fontWeight: '600', fontSize: 13 }}>
                      {acc.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: 12 }]}>转入账户</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {accounts.map((acc) => {
                const active = acc.id === effectiveToAccountId;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => setToAccountId(acc.id)}
                    style={[
                      styles.accChip,
                      {
                        backgroundColor: active ? colors.transferSoft : colors.surfaceAlt,
                        borderColor: active ? colors.transfer : 'transparent',
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? colors.transfer : colors.text, fontWeight: '600', fontSize: 13 }}>
                      {acc.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.catGrid}>
            {filteredCategories.map((cat) => {
              const active = cat.id === effectiveCategoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryId(cat.id)}
                  style={styles.catCell}
                >
                  <View
                    style={[
                      styles.catIconWrap,
                      active && { borderColor: cat.color, borderWidth: 2, borderRadius: 24 },
                    ]}
                  >
                    <CategoryIcon icon={cat.icon} color={cat.color} size={42} />
                  </View>
                  <Text
                    style={[
                      styles.catName,
                      {
                        color: active ? colors.primary : colors.textSecondary,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Account & Date & Note */}
        <View style={[styles.sectionBox, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          {txType !== 'transfer' ? (
            <>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>支付账户</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {accounts.map((acc) => {
                  const active = acc.id === effectiveAccountId;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => setAccountId(acc.id)}
                      style={[
                        styles.accChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                          borderColor: active ? colors.primary : 'transparent',
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? colors.primary : colors.text, fontWeight: '600', fontSize: 13 }}>
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          <View style={styles.dateRow}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginBottom: 0 }]}>
              时间：{currentDateKey} {occurredAt.slice(11, 16)}
            </Text>
            <View style={styles.quickDateBtns}>
              <Pressable
                onPress={() => setRelativeDay(0)}
                style={[
                  styles.datePill,
                  { backgroundColor: currentDateKey === todayKey ? colors.primarySoft : colors.surfaceAlt },
                ]}
              >
                <Text style={{ color: currentDateKey === todayKey ? colors.primary : colors.textSecondary, fontSize: 12 }}>
                  今天
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setRelativeDay(1)}
                style={[
                  styles.datePill,
                  { backgroundColor: currentDateKey === yestKey ? colors.primarySoft : colors.surfaceAlt },
                ]}
              >
                <Text style={{ color: currentDateKey === yestKey ? colors.primary : colors.textSecondary, fontSize: 12 }}>
                  昨天
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.inputRow}>
            <TextInput
              value={merchant}
              onChangeText={setMerchant}
              placeholder="商户/对方（选填）"
              placeholderTextColor={colors.textMuted}
              style={[styles.metaInput, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            />
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="备注说明（选填）"
              placeholderTextColor={colors.textMuted}
              style={[styles.metaInput, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            />
          </View>
        </View>
      </ScrollView>

      <CalculatorKeypad
        expression={expression}
        onPressKey={(k) => setExpression((prev) => appendKeypadKey(prev, k))}
        onEqualOrDone={handleEqualOrDone}
        onSaveAndContinue={() => commitTransaction(true)}
        showContinueButton={!editingTx}
      />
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  amountBar: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  currencySign: {
    fontSize: 20,
    fontWeight: '700',
    marginRight: 6,
  },
  amountDisplay: {
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    maxWidth: '88%',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 14,
    gap: 12,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  catCell: {
    width: '20%',
    alignItems: 'center',
    paddingVertical: 8,
  },
  catIconWrap: {
    padding: 2,
  },
  catName: {
    fontSize: 11,
    marginTop: 4,
  },
  sectionBox: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  accChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  quickDateBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  datePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  metaInput: {
    flex: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
});
