import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import {
  clearAllTransactions,
  exportCsvAndShare,
  exportJsonBackupAndShare,
  importFromPickedCsv,
  restoreFromPickedJson,
  seedDemoTransactions,
} from '@/src/db/backupService';
import { useAppStore } from '@/src/store/useAppStore';
import { showAlert, showConfirm } from '@/src/utils/dialog';

function ActionButton({
  icon,
  color,
  title,
  sub,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  sub: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={styles.actionRow}>
      <View style={[styles.iconBox, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[styles.actionTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.actionSub, { color: colors.textSecondary }]}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function BackupScreen() {
  const { colors } = useAppTheme();
  const settings = useAppStore((s) => s.settings);
  const transactions = useAppStore((s) => s.transactions);
  const refreshAll = useAppStore((s) => s.refreshAll);
  const [busy, setBusy] = useState(false);

  const runAction = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      showAlert('操作失败', err instanceof Error ? err.message : '未知错误');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          全量 JSON 备份与恢复（当前共 {transactions.length} 笔账单）
        </Text>
        <ActionButton
          icon="cloud-upload-outline"
          color={colors.primary}
          title="导出 JSON 全量备份"
          sub="包含账本、账户、分类、预算和全部账单（不含任何 API 密钥）"
          onPress={() =>
            runAction(async () => {
              await exportJsonBackupAndShare();
            })
          }
        />
        <ActionButton
          icon="download-outline"
          color="#3B82F6"
          title="从 JSON 备份恢复"
          sub="选择 Coinly 导出的 .json 文件覆盖恢复数据"
          disabled={busy}
          onPress={() =>
            showConfirm(
              '确认恢复',
              '恢复 JSON 备份将替换当前的账本和账单数据，确定继续？',
              () =>
                runAction(async () => {
                  const res = await restoreFromPickedJson();
                  if (res) {
                    await refreshAll();
                    showAlert(
                      '恢复成功',
                      `已恢复 ${res.ledgersCount} 个账本，共 ${res.transactionsCount} 笔账单`,
                    );
                  }
                }),
              '选择文件恢复',
            )
          }
        />
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>CSV 表格导入导出（Excel / 微信支付宝）</Text>
        <ActionButton
          icon="document-text-outline"
          color="#10B981"
          title="导出当前账本 CSV"
          sub="带 UTF-8 BOM，Excel / Numbers 直接打开不乱码"
          disabled={busy}
          onPress={() =>
            runAction(async () => {
              await exportCsvAndShare(settings.activeLedgerId);
            })
          }
        />
        <ActionButton
          icon="add-circle-outline"
          color="#8B5CF6"
          title="导入 CSV 账单"
          sub="兼容 Coinly、常见账单 CSV（日期/类型/金额/分类/账户/备注）"
          disabled={busy}
          onPress={() =>
            runAction(async () => {
              const res = await importFromPickedCsv(settings.activeLedgerId);
              if (res) {
                await refreshAll();
                showAlert(
                  '导入完成',
                  `成功导入 ${res.importedCount} 笔，跳过 ${res.skippedCount} 行无效记录`,
                );
              }
            })
          }
        />
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>演示与数据管理</Text>
        <ActionButton
          icon="sparkles-outline"
          color="#F59E0B"
          title="生成本月演示账单（7笔）"
          sub="快速体验明细、日历、环形图、预算与多账户余额变化"
          disabled={busy}
          onPress={() =>
            runAction(async () => {
              const cnt = await seedDemoTransactions(settings.activeLedgerId);
              await refreshAll();
              showAlert('已生成', `已添加 ${cnt} 笔演示账单`);
            })
          }
        />
        <ActionButton
          icon="trash-outline"
          color={colors.danger}
          title="清空所有账单数据"
          sub="仅清空账单流水，保留账本、账户与 AI 模型配置"
          disabled={busy}
          onPress={() =>
            showConfirm(
              '危险操作',
              '确定要清空所有账单吗？建议先导出 JSON 备份。',
              () =>
                runAction(async () => {
                  await clearAllTransactions();
                  await refreshAll();
                  showAlert('已清空', '全部账单已清空');
                }),
              '确定清空',
            )
          }
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  section: { gap: 6 },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  iconBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontSize: 15, fontWeight: '600' },
  actionSub: { fontSize: 12, marginTop: 2, lineHeight: 17 },
});
