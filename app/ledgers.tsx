import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Card } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { COLOR_PALETTE } from '@/src/constants/defaults';
import { useAppStore } from '@/src/store/useAppStore';
import { Ledger } from '@/src/types/models';
import { formatCents, formatCentsPlain, parseYuanStringToCents } from '@/src/utils/currency';
import { toLocalDateTimeString } from '@/src/utils/date';
import { showAlert, showConfirm } from '@/src/utils/dialog';
import { createId } from '@/src/utils/id';

const LEDGER_ICONS = ['book-outline', 'airplane-outline', 'home-outline', 'heart-outline', 'briefcase-outline', 'cart-outline'];

export default function LedgersScreen() {
  const { colors } = useAppTheme();
  const ledgers = useAppStore((s) => s.ledgers);
  const settings = useAppStore((s) => s.settings);
  const setActiveLedger = useAppStore((s) => s.setActiveLedger);
  const saveLedger = useAppStore((s) => s.saveLedger);
  const removeLedger = useAppStore((s) => s.removeLedger);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Ledger | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('book-outline');
  const [color, setColor] = useState('#FF7A00');
  const [budgetStr, setBudgetStr] = useState('3000');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setIcon('book-outline');
    setColor('#FF7A00');
    setBudgetStr('3000');
    setModalOpen(true);
  };

  const openEdit = (l: Ledger) => {
    setEditing(l);
    setName(l.name);
    setIcon(l.icon);
    setColor(l.color);
    setBudgetStr(formatCentsPlain(l.monthlyBudgetCents));
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showAlert('提示', '请输入账本名称');
      return;
    }
    const now = toLocalDateTimeString();
    const payload: Ledger = {
      id: editing?.id ?? createId('ledger'),
      name: name.trim(),
      icon,
      color,
      currency: 'CNY',
      monthlyBudgetCents: Math.max(0, parseYuanStringToCents(budgetStr)),
      sortOrder: editing?.sortOrder ?? ledgers.length,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    await saveLedger(payload);
    setModalOpen(false);
  };

  const handleDelete = (l: Ledger) => {
    if (ledgers.length <= 1) {
      showAlert('提示', '至少需要保留一个账本');
      return;
    }
    showConfirm(
      '删除账本',
      `确定删除「${l.name}」及其所有账单记录？此操作不可撤销。`,
      async () => {
        await removeLedger(l.id);
        if (settings.activeLedgerId === l.id) {
          const next = ledgers.find((item) => item.id !== l.id);
          if (next) await setActiveLedger(next.id);
        }
      },
      '删除',
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      {ledgers.map((l) => {
        const active = l.id === settings.activeLedgerId;
        return (
          <Card key={l.id} style={styles.card}>
            <Pressable style={styles.row} onPress={() => setActiveLedger(l.id)}>
              <View style={[styles.iconBox, { backgroundColor: `${l.color}20` }]}>
                <Ionicons name={l.icon as keyof typeof Ionicons.glyphMap} size={22} color={l.color} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.titleLine}>
                  <Text style={[styles.name, { color: colors.text }]}>{l.name}</Text>
                  {active ? (
                    <View style={[styles.tag, { backgroundColor: colors.primarySoft }]}>
                      <Text style={{ color: colors.primary, fontSize: 10, fontWeight: '700' }}>当前使用</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>
                  默认月预算：{l.monthlyBudgetCents > 0 ? formatCents(l.monthlyBudgetCents) : '未设置'}
                </Text>
              </View>
              <View style={styles.actions}>
                <Pressable onPress={() => openEdit(l)} hitSlop={8}>
                  <Ionicons name="create-outline" size={20} color={colors.textSecondary} />
                </Pressable>
                {ledgers.length > 1 ? (
                  <Pressable onPress={() => handleDelete(l)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                ) : null}
              </View>
            </Pressable>
          </Card>
        );
      })}

      <Pressable onPress={openCreate} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
        <Ionicons name="add" size={20} color="#FFF" />
        <Text style={{ color: '#FFF', fontSize: 15, fontWeight: '700' }}>新建账本</Text>
      </Pressable>

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {editing ? '编辑账本' : '新建账本'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>账本名称</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="例如：旅行账本 / 装修账本"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            />

            <Text style={[styles.label, { color: colors.textSecondary }]}>月度默认预算（元，0 表示不限）</Text>
            <TextInput
              value={budgetStr}
              onChangeText={setBudgetStr}
              keyboardType="decimal-pad"
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            />

            <Text style={[styles.label, { color: colors.textSecondary }]}>图标</Text>
            <View style={styles.iconGrid}>
              {LEDGER_ICONS.map((ic) => (
                <Pressable
                  key={ic}
                  onPress={() => setIcon(ic)}
                  style={[
                    styles.iconOption,
                    { backgroundColor: icon === ic ? colors.primarySoft : colors.surfaceAlt },
                  ]}
                >
                  <Ionicons name={ic as keyof typeof Ionicons.glyphMap} size={20} color={icon === ic ? colors.primary : colors.text} />
                </Pressable>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>颜色</Text>
            <View style={styles.colorRow}>
              {COLOR_PALETTE.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setColor(c)}
                  style={[styles.dot, { backgroundColor: c }, color === c && styles.dotActive]}
                />
              ))}
            </View>

            <Pressable onPress={handleSave} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
              <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '700' }}>保存</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  card: { padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 15, fontWeight: '700' },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  actions: { flexDirection: 'row', gap: 12 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 6,
  },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '600' },
  input: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  iconGrid: { flexDirection: 'row', gap: 10 },
  iconOption: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dot: { width: 24, height: 24, borderRadius: 12 },
  dotActive: { borderWidth: 3, borderColor: '#FFF' },
  saveBtn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
});
