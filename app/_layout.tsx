import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useAppTheme } from '@/src/components/common/ThemeProvider';
import { parseCoinlyDeepLink } from '@/src/services/deepLink';
import { PwaUpdateInfo, applyPwaUpdate, checkForPwaUpdate } from '@/src/services/pwaUpdate';
import { useAppStore } from '@/src/store/useAppStore';

function RootNavigator() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { width } = useWindowDimensions();
  const isReady = useAppStore((s) => s.isReady);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const incomingUrl = Linking.useURL();
  const lastHandledUrlRef = useRef<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<PwaUpdateInfo | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    bootstrap().catch((err) => {
      console.error('Bootstrap error:', err);
    });
  }, [bootstrap]);

  useEffect(() => {
    if (!isReady || !incomingUrl) return;
    if (lastHandledUrlRef.current === incomingUrl) return;

    const parsed = parseCoinlyDeepLink(incomingUrl);
    if (parsed?.isAiCapture) {
      lastHandledUrlRef.current = incomingUrl;
      router.push({
        pathname: '/ai-capture',
        params: {
          ...(parsed.text ? { text: parsed.text } : {}),
          ...(parsed.from ? { from: parsed.from } : {}),
          ...(parsed.source ? { source: parsed.source } : {}),
          autoSave: parsed.autoSave ? '1' : '0',
        },
      });
    }
  }, [incomingUrl, isReady, router]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    let active = true;

    const runCheck = () => {
      checkForPwaUpdate()
        .then((info) => {
          if (active && info.hasUpdate) {
            setUpdateInfo(info);
          }
        })
        .catch(() => {});
    };

    runCheck();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  if (!isReady) {
    return (
      <View style={[styles.loadingWrap, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          正在初始化 Coinly 本地账本…
        </Text>
      </View>
    );
  }

  const isDesktopWeb = Platform.OS === 'web' && width > 540;

  return (
    <View
      style={[
        styles.outerShell,
        { backgroundColor: isDesktopWeb ? colors.surfaceAlt : colors.background },
      ]}
    >
      <View
        style={[
          styles.appFrame,
          { backgroundColor: colors.background },
          isDesktopWeb && [
            styles.desktopFrame,
            { borderColor: colors.cardBorder },
          ],
        ]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        {updateInfo?.hasUpdate ? (
          <Pressable
            onPress={() => {
              if (updating) return;
              setUpdating(true);
              applyPwaUpdate();
            }}
            style={[styles.updateBanner, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="cloud-download-outline" size={16} color="#FFFFFF" />
            <Text style={styles.updateBannerText}>
              {updating
                ? '正在更新到最新版本…'
                : `发现新版本 (${updateInfo.remoteBuildId}) · 点击立即更新`}
            </Text>
          </Pressable>
        ) : null}
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
            headerBackTitle: '返回',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="add-transaction"
            options={{
              presentation: 'modal',
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="ai-capture"
            options={{
              presentation: 'modal',
              title: 'AI 截图识别记账',
            }}
          />
          <Stack.Screen name="ai-settings" options={{ title: 'AI 模型与识图配置' }} />
          <Stack.Screen name="shortcuts-guide" options={{ title: 'iPhone 快捷指令联动' }} />
          <Stack.Screen name="ledgers" options={{ title: '多账本管理' }} />
          <Stack.Screen name="budgets" options={{ title: '月度预算管理' }} />
          <Stack.Screen name="categories" options={{ title: '收支分类管理' }} />
          <Stack.Screen name="backup" options={{ title: '数据备份与导入导出' }} />
          <Stack.Screen name="account/[id]" options={{ title: '账户明细' }} />
          <Stack.Screen name="category-detail" options={{ title: '分类明细' }} />
        </Stack>
      </View>
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  outerShell: {
    flex: 1,
    alignItems: 'center',
  },
  appFrame: {
    flex: 1,
    width: '100%',
  },
  desktopFrame: {
    maxWidth: 480,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 20,
  },
  updateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  updateBannerText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
