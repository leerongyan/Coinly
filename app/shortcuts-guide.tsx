import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Card } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { BUILD_INFO } from '@/src/constants/buildInfo';
import { useAppStore } from '@/src/store/useAppStore';
import { showAlert } from '@/src/utils/dialog';

export default function ShortcutsGuideScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const settings = useAppStore((s) => s.settings);
  const setShortcutAutoSave = useAppStore((s) => s.setShortcutAutoSave);

  const dynamicBaseUrl = useMemo(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return `${window.location.origin}${BUILD_INFO.basePath || ''}/ai-capture`;
    }
    return Linking.createURL('ai-capture');
  }, []);
  const textUrlExample = `${dynamicBaseUrl}?text=[URL编码后的文本]&source=shortcut&autoSave=${
    settings.shortcutAutoSave ? '1' : '0'
  }`;
  const clipboardUrlExample = `${dynamicBaseUrl}?from=clipboard&source=shortcut`;

  const copyText = async (val: string, label: string) => {
    await Clipboard.setStringAsync(val);
    showAlert('已复制', `${label}已复制到剪贴板`);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.section}>
        <View style={styles.titleRow}>
          <Ionicons name="flash" size={20} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>
            iPhone「轻点背面」一键识图记账
          </Text>
        </View>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          在任意付款成功页面（微信、支付宝、美团等），轻点 iPhone 背面两下，系统自动截屏并唤起 Coinly 调用你的 DeepSeek / AI 模型完成记账。
        </Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
              高置信度自动入账（≥85% 且非重复单笔）
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>
              开启后，快捷指令唤起且识别为单笔高置信度账单时自动保存，否则弹窗给你核对
            </Text>
          </View>
          <Switch
            value={settings.shortcutAutoSave}
            onValueChange={setShortcutAutoSave}
            trackColor={{ true: colors.primary }}
          />
        </View>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text }]}>方案 A：Apple 原生 OCR + 文本模型（推荐，省流量极速）</Text>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          利用 iOS 自带免费离线 OCR 提取截图文字再传给 Coinly（DeepSeek Chat / Flash 均完美支持）：
        </Text>
        <View style={styles.stepList}>
          <Text style={[styles.stepText, { color: colors.text }]}>1. 打开 iPhone「快捷指令」App，右上角新建快捷指令，命名为「Coinly 记账」。</Text>
          <Text style={[styles.stepText, { color: colors.text }]}>2. 添加动作：「截屏」。</Text>
          <Text style={[styles.stepText, { color: colors.text }]}>3. 添加动作：「从图像提取文本」（输入选“截屏”）。</Text>
          <Text style={[styles.stepText, { color: colors.text }]}>4. 添加动作：「URL 编码」（编码“图像中的文本”）。</Text>
          <Text style={[styles.stepText, { color: colors.text }]}>5. 添加动作：「打开 URL」，填入下方链接并把占位符替换为第 4 步编码结果：</Text>
        </View>
        <View style={[styles.codeBox, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={[styles.codeText, { color: colors.text }]} selectable>
            {textUrlExample}
          </Text>
        </View>
        <Pressable
          onPress={() => copyText(textUrlExample, '文本方案 URL')}
          style={[styles.copyBtn, { backgroundColor: colors.primarySoft }]}
        >
          <Ionicons name="copy-outline" size={16} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>复制此 URL 模板</Text>
        </Pressable>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text }]}>方案 B：剪贴板图片 + 视觉模型（最准）</Text>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          直接把截图发给 DeepSeek Flash / 通义千问 VL 等视觉模型识图，适合复杂排版或列表长图：
        </Text>
        <View style={styles.stepList}>
          <Text style={[styles.stepText, { color: colors.text }]}>1. 添加动作：「截屏」。</Text>
          <Text style={[styles.stepText, { color: colors.text }]}>2. 添加动作：「拷贝至剪贴板」（内容选“截屏”）。</Text>
          <Text style={[styles.stepText, { color: colors.text }]}>3. 添加动作：「打开 URL」，填入下方链接：</Text>
        </View>
        <View style={[styles.codeBox, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={[styles.codeText, { color: colors.text }]} selectable>
            {clipboardUrlExample}
          </Text>
        </View>
        <Pressable
          onPress={() => copyText(clipboardUrlExample, '图片方案 URL')}
          style={[styles.copyBtn, { backgroundColor: colors.primarySoft }]}
        >
          <Ionicons name="copy-outline" size={16} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>复制此 URL</Text>
        </Pressable>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text }]}>绑定「轻点背面」触发</Text>
        <Text style={[styles.stepText, { color: colors.textSecondary }]}>
          打开 iPhone「设置」→「辅助功能」→「触控」→「轻点背面」→「轻点两下」，滑到底部选中「Coinly 记账」即可！
        </Text>
        <Text style={[styles.note, { color: colors.textMuted }]}>
          提示：Expo Go 调试期间请使用上方自动生成的 `exp://...` 链接；通过 EAS 打包正式 App 后链接会自动变为 `coinly://ai-capture`。
        </Text>

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/ai-capture',
              params: {
                text: '微信支付凭证：向瑞幸咖啡付款 26.50 元，支付方式：微信零钱',
                source: 'shortcut',
                autoSave: '0',
              },
            })
          }
          style={[styles.testBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 14 }}>
            立即模拟一次快捷指令记账回调
          </Text>
        </Pressable>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 36,
    gap: 12,
  },
  section: {
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
  stepList: {
    gap: 5,
  },
  stepText: {
    fontSize: 13,
    lineHeight: 19,
  },
  codeBox: {
    borderRadius: 10,
    padding: 10,
  },
  codeText: {
    fontSize: 12,
    fontFamily: 'Courier',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  note: {
    fontSize: 11,
    lineHeight: 17,
  },
  testBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
});
