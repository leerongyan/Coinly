import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, CategoryIcon, MoneyText } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { ACCOUNT_TYPE_LABELS, COLOR_PALETTE } from '@/src/constants/defaults';
import { useAppStore } from '@/src/store/useAppStore';
import { Account, AccountType, AccountWithBalance } from '@/src/types/models';
import { formatCentsPlain, parseYuanStringToCents } from '@/src/utils/currency';
import { toLocalDateTimeString } from '@/src/utils/date';
import { showAlert } from '@/src/utils/dialog';
import { computeNetWorthSummary } from '@/src/utils/financeCalc';
import { createId } from '@/src/utils/id';

const ACCOUNT_TYPES: AccountType[] = [
  'wechat',
  'alipay',
  'bank',
  'cash',
  'credit',
  'investment',
  'other',
];

const ACCOUNT_ICONS: Record<AccountType, string> = {
  cash: 'cash-outline',
  bank: 'card-outline',
  alipay: 'wallet-outline',
  wechat: 'chatbubble-ellipses-outline',
  credit: 'card-outline',
  investment: 'trending-up-outline',
  other: 'ellipse-outline',
};

export default function AssetsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const accounts = useAppStore((s) => s.accounts);
  const settings = useAppStore((s) => s.settings);
  const toggleHideAssets = useAppStore((s) => s.toggleHideAssets);
  const saveAccount = useAppStore((s) => s.saveAccount);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAcc, setEditingAcc] = useState<AccountWithBalance | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [targetBalanceInput, setTargetBalanceInput] = useState('0.00');
  const [creditLimitInput, setCreditLimitInput] = useState('0');
  const [includeNetWorth, setIncludeNetWorth] = useState(true);
  const [note, setNote] = useState('');

  const netWorth = useMemo(() => computeNetWorthSummary(accounts), [accounts]);

  const grouped = useMemo(() => {
    const creditAccounts = accounts.filter((a) => a.type === 'credit');
    const investAccounts = accounts.filter((a) => a.type === 'investment');
    const cashAccounts = accounts.filter(
      (a) => a.type !== 'credit' && a.type !== 'investment',
    );
    return [
      { title: '资金账户', items: cashAccounts },
      { title: '信用账户', items: creditAccounts },
      { title: '投资理财', items: investAccounts },
    ].filter((g) => g.items.length > 0);
  }, [accounts]);

  const openCreateModal = () => {
    setEditingAcc(null);
    setName('');
    setType('bank');
    setColor('#3B82F6');
    setTargetBalanceInput('0.00');
    setCreditLimitInput('0');
    setIncludeNetWorth(true);
    setNote('');
    setModalOpen(true);
  };

  const openEditModal = (acc: AccountWithBalance) => {
    setEditingAcc(acc);
    setName(acc.name);
    setType(acc.type);
    setColor(acc.color);
    setTargetBalanceInput(formatCentsPlain(acc.balanceCents));
    setCreditLimitInput(formatCentsPlain(acc.creditLimitCents));
    setIncludeNetWorth(acc.includeInNetWorth);
    setNote(acc.note);
    setModalOpen(true);
  };

  const handleSaveAccount = async () => {
    if (!name.trim()) {
      showAlert('提示', '请输入账户名称');
      return;
    }
    const desiredBalanceCents = parseYuanStringToCents(targetBalanceInput);
    const creditLimitCents = Math.max(0, parseYuanStringToCents(creditLimitInput));
    const now = toLocalDateTimeString();

    let nextInitialCents = desiredBalanceCents;
    if (editingAcc) {
      // Preserve transaction sum: balance = initial + txDelta => newInitial = desired - (currentBalance - oldInitial)
      const txDelta = editingAcc.balanceCents - editingAcc.initialBalanceCents;
      nextInitialCents = desiredBalanceCents - txDelta;
    }

    const payload: Account = {
      id: editingAcc?.id ?? createId('acc'),
      name: name.trim(),
      type,
      icon: ACCOUNT_ICONS[type],
      color,
      initialBalanceCents: nextInitialCents,
      creditLimitCents,
      includeInNetWorth: includeNetWorth,
      note: note.trim(),
      sortOrder: editingAcc?.sortOrder ?? accounts.length,
      createdAt: editingAcc?.createdAt ?? now,
      updatedAt: now,
    };

    await saveAccount(payload);
    setModalOpen(false);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>资产账户</Text>
        <View style={styles.headerBtns}>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/add-transaction', params: { type: 'transfer' } })
            }
            style={[styles.smallAction, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
          >
            <Ionicons name="swap-horizontal" size={16} color={colors.transfer} />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>转账</Text>
          </Pressable>
          <Pressable
            onPress={openCreateModal}
            style={[styles.smallAction, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="add" size={16} color="#FFF" />
            <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '600' }}>新账户</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Net Worth Card */}
        <Card style={[styles.netCard, { backgroundColor: colors.primary }]}>
          <View style={styles.netTop}>
            <Text style={styles.netTitle}>净资产（元）</Text>
            <Pressable onPress={toggleHideAssets} hitSlop={8}>
              <Ionicons
                name={settings.hideAssets ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#FFF"
              />
            </Pressable>
          </View>
          <MoneyText
            cents={netWorth.netWorthCents}
            options={{ hidden: settings.hideAssets }}
            style={styles.netAmount}
          />
          <View style={styles.netSubRow}>
            <View>
              <Text style={styles.netSubLabel}>总资产</Text>
              <MoneyText
                cents={netWorth.totalAssetsCents}
                options={{ hidden: settings.hideAssets }}
                style={styles.netSubVal}
              />
            </View>
            <View>
              <Text style={styles.netSubLabel}>总负债</Text>
              <MoneyText
                cents={netWorth.totalLiabilitiesCents}
                options={{ hidden: settings.hideAssets }}
                style={styles.netSubVal}
              />
            </View>
          </View>
        </Card>

        {grouped.map((group) => (
          <Card key={group.title} style={styles.groupCard}>
            <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>{group.title}</Text>
            {group.items.map((acc) => (
              <Pressable
                key={acc.id}
                onPress={() =>
                  router.push({ pathname: '/account/[id]', params: { id: acc.id } })
                }
                onLongPress={() => openEditModal(acc)}
                style={styles.accRow}
              >
                <CategoryIcon icon={acc.icon} color={acc.color} size={40} />
                <View style={styles.accMid}>
                  <View style={styles.accTitleRow}>
                    <Text style={[styles.accName, { color: colors.text }]}>{acc.name}</Text>
                    {!acc.includeInNetWorth ? (
                      <Text style={[styles.badgeMuted, { color: colors.textMuted }]}>不计入净资产</Text>
                    ) : null}
                  </View>
                  <Text style={[styles.accSub, { color: colors.textSecondary }]} numberOfLines={1}>
                    {acc.note || ACCOUNT_TYPE_LABELS[acc.type]}
                  </Text>
                </View>
                <View style={styles.accRight}>
                  <MoneyText
                    cents={acc.balanceCents}
                    options={{ hidden: settings.hideAssets }}
                    style={[
                      styles.accBal,
                      { color: acc.balanceCents < 0 ? colors.expense : colors.text },
                    ]}
                  />
                  <Pressable onPress={() => openEditModal(acc)} hitSlop={8}>
                    <Text style={[styles.editLink, { color: colors.primary }]}>调账/编辑</Text>
                  </Pressable>
                </View>
              </Pressable>
            ))}
          </Card>
        ))}
      </ScrollView>

      {/* Add / Edit Account Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalBody, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {editingAcc ? '编辑与校准账户' : '新建账户'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <View>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>账户名称</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="例如：招商银行卡 / 支付宝"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
                />
              </View>

              <View>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>账户类型</Text>
                <View style={styles.chipGrid}>
                  {ACCOUNT_TYPES.map((t) => {
                    const active = t === type;
                    return (
                      <Pressable
                        key={t}
                        onPress={() => setType(t)}
                        style={[
                          styles.typeChip,
                          {
                            backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                            borderColor: active ? colors.primary : 'transparent',
                            borderWidth: 1,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? colors.primary : colors.text, fontSize: 12, fontWeight: '600' }}>
                          {ACCOUNT_TYPE_LABELS[t]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  {editingAcc ? '校准当前余额（元，负债填负数如 -1200）' : '初始余额（元）'}
                </Text>
                <TextInput
                  value={targetBalanceInput}
                  onChangeText={setTargetBalanceInput}
                  keyboardType="numbers-and-punctuation"
                  style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
                />
              </View>

              {type === 'credit' ? (
                <View>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>信用额度（元）</Text>
                  <TextInput
                    value={creditLimitInput}
                    onChangeText={setCreditLimitInput}
                    keyboardType="decimal-pad"
                    style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
                  />
                </View>
              ) : null}

              <View>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>图标颜色</Text>
                <View style={styles.colorRow}>
                  {COLOR_PALETTE.map((c) => (
                    <Pressable
                      key={c}
                      onPress={() => setColor(c)}
                      style={[
                        styles.colorDot,
                        { backgroundColor: c },
                        color === c && styles.colorDotSelected,
                      ]}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>计入总资产/净资产</Text>
                <Switch
                  value={includeNetWorth}
                  onValueChange={setIncludeNetWorth}
                  trackColor={{ true: colors.primary }}
                />
              </View>

              <View>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>备注</Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="可选说明"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
                />
              </View>

              <Pressable
                onPress={handleSaveAccount}
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.saveBtnText}>保存账户</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  headerBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  smallAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  netCard: {
    borderWidth: 0,
    padding: 18,
  },
  netTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  netTitle: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 13,
    fontWeight: '600',
  },
  netAmount: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 6,
    marginBottom: 14,
  },
  netSubRow: {
    flexDirection: 'row',
    gap: 32,
  },
  netSubLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
  },
  netSubVal: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  groupCard: {
    padding: 14,
    gap: 4,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  accRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  accMid: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  accTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accName: {
    fontSize: 15,
    fontWeight: '600',
  },
  badgeMuted: {
    fontSize: 10,
  },
  accSub: {
    fontSize: 12,
    marginTop: 2,
  },
  accRight: {
    alignItems: 'flex-end',
  },
  accBal: {
    fontSize: 16,
    fontWeight: '700',
  },
  editLink: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBody: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '86%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  saveBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 12,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
