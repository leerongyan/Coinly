import { Ionicons } from '@expo/vector-icons';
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
import { Card, CategoryIcon } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { BudgetProgressBar } from '@/src/components/transactions/BudgetProgressBar';
import { useAppStore } from '@/src/store/useAppStore';
import { Budget } from '@/src/types/models';
import { formatCents, formatCentsPlain, parseYuanStringToCents } from '@/src/utils/currency';
import { toLocalDateTimeString } from '@/src/utils/date';
import { showAlert } from '@/src/utils/dialog';
import { createId } from '@/src/utils/id';

export default function BudgetsScreen() {
  const { colors } = useAppTheme();
  const ledgers = useAppStore((s) => s.ledgers);
  const categories = useAppStore((s) => s.categories);
  const budgets = useAppStore((s) => s.budgets);
  const transactions = useAppStore((s) => s.transactions);
  const settings = useAppStore((s) => s.settings);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const saveBudget = useAppStore((s) => s.saveBudget);
  const removeBudget = useAppStore((s) => s.removeBudget);
  const saveLedger = useAppStore((s) => s.saveLedger);

  const activeLedger = useMemo(
    () => ledgers.find((l) => l.id === settings.activeLedgerId) ?? ledgers[0],
    [ledgers, settings.activeLedgerId],
  );

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );

  const monthExpenses = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.ledgerId === activeLedger?.id &&
          t.type === 'expense' &&
          t.occurredAt.startsWith(selectedMonth),
      ),
    [transactions, activeLedger?.id, selectedMonth],
  );

  const totalSpentCents = useMemo(
    () => monthExpenses.reduce((s, t) => s + t.amountCents, 0),
    [monthExpenses],
  );

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of monthExpenses) {
      if (tx.categoryId) {
        map[tx.categoryId] = (map[tx.categoryId] ?? 0) + tx.amountCents;
      }
    }
    return map;
  }, [monthExpenses]);

  const totalBudgetObj = useMemo(
    () =>
      budgets.find(
        (b) => b.ledgerId === activeLedger?.id && b.categoryId === null && b.month === 'default',
      ),
    [budgets, activeLedger?.id],
  );
  const totalBudgetCents = totalBudgetObj?.amountCents ?? activeLedger?.monthlyBudgetCents ?? 0;

  const categoryBudgets = useMemo(
    () =>
      budgets.filter(
        (b) => b.ledgerId === activeLedger?.id && b.categoryId !== null && b.month === 'default',
      ),
    [budgets, activeLedger?.id],
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [targetCategoryId, setTargetCategoryId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');

  const openTotalEditor = () => {
    setTargetCategoryId(null);
    setAmountInput(totalBudgetCents > 0 ? formatCentsPlain(totalBudgetCents) : '');
    setModalOpen(true);
  };

  const openCategoryEditor = (catId: string) => {
    const existing = categoryBudgets.find((b) => b.categoryId === catId);
    setTargetCategoryId(catId);
    setAmountInput(existing ? formatCentsPlain(existing.amountCents) : '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!activeLedger) return;
    const cents = Math.max(0, parseYuanStringToCents(amountInput));
    const now = toLocalDateTimeString();

    if (targetCategoryId === null) {
      const b: Budget = {
        id: totalBudgetObj?.id ?? createId('bdg'),
        ledgerId: activeLedger.id,
        categoryId: null,
        month: 'default',
        amountCents: cents,
        createdAt: totalBudgetObj?.createdAt ?? now,
        updatedAt: now,
      };
      await saveBudget(b);
      await saveLedger({ ...activeLedger, monthlyBudgetCents: cents, updatedAt: now });
    } else {
      const existing = categoryBudgets.find((b) => b.categoryId === targetCategoryId);
      if (cents === 0 && existing) {
        await removeBudget(existing.id);
      } else if (cents > 0) {
        await saveBudget({
          id: existing?.id ?? createId('bdg'),
          ledgerId: activeLedger.id,
          categoryId: targetCategoryId,
          month: 'default',
          amountCents: cents,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        });
      }
    }
    setModalOpen(false);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card>
        <View style={styles.rowBetween}>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>
              {activeLedger?.name ?? '当前账本'} · {selectedMonth} 总预算
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4 }}>
              预算：{totalBudgetCents > 0 ? formatCents(totalBudgetCents) : '未设置'} · 已花费 {formatCents(totalSpentCents)}
            </Text>
          </View>
          <Pressable
            onPress={openTotalEditor}
            style={[styles.editBtn, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>设置</Text>
          </Pressable>
        </View>
        {totalBudgetCents > 0 ? (
          <BudgetProgressBar
            label="本月总支出进度"
            spentCents={totalSpentCents}
            budgetCents={totalBudgetCents}
            hidden={settings.hideAssets}
          />
        ) : null}
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={[styles.title, { color: colors.text }]}>分类月度预算</Text>
        {expenseCategories.map((cat) => {
          const b = categoryBudgets.find((item) => item.categoryId === cat.id);
          const spent = spentByCategory[cat.id] ?? 0;
          return (
            <Pressable
              key={cat.id}
              onPress={() => openCategoryEditor(cat.id)}
              style={[styles.catRow, { borderBottomColor: colors.divider }]}
            >
              <View style={styles.catTop}>
                <View style={styles.catLeft}>
                  <CategoryIcon icon={cat.icon} color={cat.color} size={32} />
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                    {cat.name}
                  </Text>
                </View>
                <Text style={{ color: b ? colors.primary : colors.textMuted, fontSize: 13, fontWeight: '600' }}>
                  {b ? formatCents(b.amountCents) : '未设置'}
                </Text>
              </View>
              {b ? (
                <BudgetProgressBar
                  label={`已用 ${formatCents(spent)}`}
                  spentCents={spent}
                  budgetCents={b.amountCents}
                  hidden={settings.hideAssets}
                />
              ) : null}
            </Pressable>
          );
        })}
      </Card>

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.dialog, { backgroundColor: colors.surface }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.title, { color: colors.text }]}>
                {targetCategoryId
                  ? `设置「${expenseCategories.find((c) => c.id === targetCategoryId)?.name ?? ''}」月预算`
                  : '设置账本月度总预算'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <TextInput
              value={amountInput}
              onChangeText={setAmountInput}
              keyboardType="decimal-pad"
              placeholder="输入预算金额（元，填 0 清除）"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
              autoFocus
            />
            <Pressable
              onPress={() => {
                if (!amountInput.trim()) {
                  showAlert('提示', '请输入金额');
                  return;
                }
                handleSave();
              }}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 15 }}>保存预算</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '700' },
  editBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  catRow: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  overlay: { flex: 1, justifyContent: 'center', padding: 24 },
  dialog: { borderRadius: 20, padding: 20, gap: 14 },
  input: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  saveBtn: { borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
});
