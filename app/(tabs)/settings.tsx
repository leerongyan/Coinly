import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, SegmentedControl } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { BUILD_INFO } from '@/src/constants/buildInfo';
import {
  applyPwaUpdate,
  checkForPwaUpdate,
  isMobileSafariBrowser,
} from '@/src/services/pwaUpdate';
import { useAppStore } from '@/src/store/useAppStore';
import { showAlert, showConfirm } from '@/src/utils/dialog';

function MenuItem({
  icon,
  iconColor,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  title: string;
  subtitle?: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} style={styles.menuRow}>
      <View style={[styles.menuIconBox, { backgroundColor: `${iconColor}18` }]}>
        <Ionicons name={icon} size={19} color={iconColor} />
      </View>
      <View style={styles.menuMid}>
        <Text style={[styles.menuTitle, { color: colors.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.menuSub, { color: colors.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const aiProfiles = useAppStore((s) => s.aiProfiles);
  const transactions = useAppStore((s) => s.transactions);
  const ledgers = useAppStore((s) => s.ledgers);
  const settings = useAppStore((s) => s.settings);
  const setThemePreference = useAppStore((s) => s.setThemePreference);

  const activeProfile = aiProfiles.find((p) => p.isActive) ?? aiProfiles[0];
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const showInstallHint = isMobileSafariBrowser();

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    if (Platform.OS !== 'web') {
      showAlert('当前版本', `Coinly v${BUILD_INFO.version} (${BUILD_INFO.buildId})`);
      return;
    }
    setCheckingUpdate(true);
    try {
      const info = await checkForPwaUpdate();
      if (info.hasUpdate) {
        showConfirm(
          '发现新版本',
          `当前：${info.currentBuildId}\n最新：${info.remoteBuildId}\n是否立即更新？`,
          () => applyPwaUpdate(),
          '立即更新',
        );
      } else {
        showAlert('已是最新版本', `当前版本 v${info.currentVersion} (${info.currentBuildId})`);
      }
    } catch (err) {
      showAlert('检查更新失败', err instanceof Error ? err.message : '请检查网络连接');
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>我的与设置</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero Card */}
        <Card style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={[styles.logoCircle, { backgroundColor: colors.primary }]}>
              <Ionicons name="logo-yen" size={26} color="#FFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.appName, { color: colors.text }]}>Coinly 记账</Text>
              <Text style={[styles.appSub, { color: colors.textSecondary }]}>
                本地优先存储 · 已记录 {transactions.length} 笔 · {ledgers.length} 个账本
              </Text>
            </View>
          </View>
        </Card>

        {showInstallHint ? (
          <Card style={[styles.installHintCard, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
            <Ionicons name="share-outline" size={20} color={colors.primary} />
            <Text style={[styles.installHintText, { color: colors.text }]}>
              点击 Safari 底部「分享」图标 →「添加到主屏幕」，即可像原生 App 一样全屏使用 Coinly 并永久保留本地账单。
            </Text>
          </Card>
        ) : null}

        {/* AI Section */}
        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>AI 截图识图引擎</Text>
          <MenuItem
            icon="sparkles-outline"
            iconColor={colors.primary}
            title="AI 模型与 API 配置"
            subtitle={
              activeProfile
                ? `当前：${activeProfile.name} (${activeProfile.model})`
                : '配置 DeepSeek / 通义千问 / OpenAI 兼容 API'
            }
            onPress={() => router.push('/ai-settings')}
          />
          <MenuItem
            icon="camera-outline"
            iconColor="#3B82F6"
            title="立即体验 AI 截图识别记账"
            subtitle="相册选图、剪贴板粘贴或输入小票文本"
            onPress={() => router.push('/ai-capture')}
          />
          <MenuItem
            icon="flash-outline"
            iconColor="#8B5CF6"
            title="iPhone 快捷指令联动向导"
            subtitle="轻点背面截屏自动唤起 Coinly 识图记账"
            onPress={() => router.push('/shortcuts-guide')}
          />
        </Card>

        {/* Bookkeeping Management */}
        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>账本与分类设置</Text>
          <MenuItem
            icon="book-outline"
            iconColor="#F59E0B"
            title="多账本管理"
            subtitle="新建、切换日常/旅行/家庭/装修账本"
            onPress={() => router.push('/ledgers')}
          />
          <MenuItem
            icon="pie-chart-outline"
            iconColor="#EF4444"
            title="预算管理"
            subtitle="设置总预算与各分类月度预算"
            onPress={() => router.push('/budgets')}
          />
          <MenuItem
            icon="pricetags-outline"
            iconColor="#10B981"
            title="收支分类管理"
            subtitle="自定义支出与收入分类图标及颜色"
            onPress={() => router.push('/categories')}
          />
        </Card>

        {/* Data & Appearance */}
        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>数据与外观</Text>
          <MenuItem
            icon="cloud-download-outline"
            iconColor="#06B6D4"
            title="数据备份与导入导出"
            subtitle="JSON 全量备份恢复、CSV 导出与账单导入"
            onPress={() => router.push('/backup')}
          />
          <MenuItem
            icon="refresh-circle-outline"
            iconColor={colors.primary}
            title={checkingUpdate ? '正在检查更新…' : '检查新版本更新'}
            subtitle={`当前版本 v${BUILD_INFO.version} (${BUILD_INFO.buildId})`}
            onPress={handleCheckUpdate}
          />
          <View style={styles.themeBlock}>
            <Text style={[styles.menuTitle, { color: colors.text, marginBottom: 8 }]}>
              外观模式
            </Text>
            <SegmentedControl
              items={[
                { key: 'system', label: '跟随系统' },
                { key: 'light', label: '浅色' },
                { key: 'dark', label: '深色' },
              ]}
              value={settings.themePreference}
              onChange={setThemePreference}
            />
          </View>
        </Card>

        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          Coinly v{BUILD_INFO.version} ({BUILD_INFO.buildId}) · 数据仅保存在你的设备本地，建议定期在「数据备份」导出 JSON 备份。
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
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
  heroCard: {
    padding: 16,
  },
  installHintCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  installHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 18,
    fontWeight: '800',
  },
  appSub: {
    fontSize: 12,
    marginTop: 3,
  },
  sectionCard: {
    padding: 14,
    gap: 4,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuMid: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  menuSub: {
    fontSize: 12,
    marginTop: 2,
  },
  themeBlock: {
    paddingTop: 8,
  },
  footerNote: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: 12,
    marginTop: 4,
  },
});
