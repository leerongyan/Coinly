import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Card, CategoryIcon } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { recognizeFromImage, recognizeFromText } from '@/src/services/ai/aiClient';
import { prepareImageForAI } from '@/src/services/ai/imagePrep';
import { aiProfileKeyName, getSecret } from '@/src/services/secureKeys';
import { useAppStore } from '@/src/store/useAppStore';
import { ParsedTransactionDraft, Transaction } from '@/src/types/models';
import { formatCentsPlain, parseYuanStringToCents } from '@/src/utils/currency';
import { toLocalDateTimeString } from '@/src/utils/date';
import { showAlert } from '@/src/utils/dialog';
import { createId } from '@/src/utils/id';

export default function AiCaptureScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    text?: string;
    from?: string;
    source?: string;
    autoSave?: string;
  }>();

  const aiProfiles = useAppStore((s) => s.aiProfiles);
  const categories = useAppStore((s) => s.categories);
  const accounts = useAppStore((s) => s.rawAccounts);
  const transactions = useAppStore((s) => s.transactions);
  const settings = useAppStore((s) => s.settings);
  const saveTransactionsBatch = useAppStore((s) => s.saveTransactionsBatch);

  const activeProfile = useMemo(
    () => aiProfiles.find((p) => p.isActive) ?? aiProfiles[0],
    [aiProfiles],
  );

  const [hasKey, setHasKey] = useState<boolean>(true);
  const [textInput, setTextInput] = useState(params.text ?? '');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [pipelineInfo, setPipelineInfo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [drafts, setDrafts] = useState<ParsedTransactionDraft[]>([]);

  const deepLinkTriggeredRef = useRef(false);

  useEffect(() => {
    if (!activeProfile) return;
    getSecret(aiProfileKeyName(activeProfile.id)).then((k) => {
      setHasKey(Boolean(k.trim()));
    });
  }, [activeProfile]);

  const effectiveHasKey = Boolean(activeProfile) && hasKey;

  const buildContext = useCallback(() => {
    if (!activeProfile) {
      throw new Error('请先在 AI 设置中创建或选择一个模型配置');
    }
    return {
      profile: activeProfile,
      allProfiles: aiProfiles,
      ocrSettings: settings.ocrSettings,
      categories,
      accounts,
      existingTransactions: transactions,
    };
  }, [activeProfile, aiProfiles, settings.ocrSettings, categories, accounts, transactions]);

  const commitDraftsToDb = useCallback(
    async (items: ParsedTransactionDraft[], sourceOverride?: Transaction['source']) => {
      const selected = items.filter((d) => d.selected && d.amountCents > 0);
      if (selected.length === 0) {
        showAlert('提示', '请至少勾选一笔有效账单');
        return;
      }
      const now = toLocalDateTimeString();
      const source: Transaction['source'] =
        sourceOverride ??
        (params.source === 'shortcut'
          ? 'shortcut'
          : selectedImages.length > 0
          ? 'ai_image'
          : 'ai_text');

      const txs: Transaction[] = selected.map((d) => ({
        id: createId('tx'),
        ledgerId: settings.activeLedgerId,
        type: d.type,
        amountCents: d.amountCents,
        categoryId: d.type === 'transfer' ? null : d.categoryId,
        accountId: d.accountId,
        toAccountId: d.type === 'transfer' ? d.toAccountId : null,
        occurredAt: d.occurredAt,
        note: d.note,
        merchant: d.merchant,
        source,
        aiConfidence: d.confidence,
        syncStatus: 'local',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      }));

      await saveTransactionsBatch(txs);
      showAlert('记账成功', `已成功保存 ${txs.length} 笔账单`, () => router.back());
    },
    [params.source, selectedImages.length, settings.activeLedgerId, saveTransactionsBatch, router],
  );

  const runImageBatchRecognition = useCallback(
    async (uris: string[]) => {
      if (uris.length === 0) return;
      setIsRecognizing(true);
      setErrorMsg('');
      setDrafts([]);
      setSelectedImages(uris);

      const collected: ParsedTransactionDraft[] = [];
      let lastPipeline = '';
      try {
        const ctx = buildContext();
        for (let i = 0; i < uris.length; i++) {
          setProgressText(`正在压缩并识别第 ${i + 1}/${uris.length} 张截图…`);
          const prepared = await prepareImageForAI(uris[i]);
          const res = await recognizeFromImage(prepared.dataUri, ctx);
          collected.push(...res.drafts);
          lastPipeline = res.pipelineUsed;
        }
        setPipelineInfo(lastPipeline);
        setDrafts(collected);
        if (collected.length === 0) {
          setErrorMsg('AI 未在截图中检测到有效消费或收入记录，可尝试更换清晰截图或粘贴文本。');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '识别失败');
      } finally {
        setIsRecognizing(false);
        setProgressText('');
      }
    },
    [buildContext],
  );

  const runTextRecognition = useCallback(
    async (rawText: string, allowAutoSave = false) => {
      if (!rawText.trim()) return;
      setIsRecognizing(true);
      setErrorMsg('');
      setProgressText('正在使用 AI 解析账单文本…');

      try {
        const ctx = buildContext();
        const res = await recognizeFromText(rawText, ctx);
        setPipelineInfo(res.pipelineUsed);
        setDrafts(res.drafts);

        if (res.drafts.length === 0) {
          setErrorMsg('未能从文本中识别出金额和账单信息。');
          return;
        }

        const shouldAutoSave =
          allowAutoSave &&
          (params.autoSave === '1' || settings.shortcutAutoSave) &&
          res.drafts.length === 1 &&
          res.drafts[0].confidence >= 0.85 &&
          !res.drafts[0].possibleDuplicate;

        if (shouldAutoSave) {
          await commitDraftsToDb(res.drafts, 'shortcut');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '文本识别失败');
      } finally {
        setIsRecognizing(false);
        setProgressText('');
      }
    },
    [buildContext, params.autoSave, settings.shortcutAutoSave, commitDraftsToDb],
  );

  const handlePasteFromClipboard = useCallback(async () => {
    setErrorMsg('');
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        if (typeof navigator.clipboard.read === 'function') {
          try {
            const clipItems = await navigator.clipboard.read();
            for (const item of clipItems) {
              const imgType = item.types.find((t) => t.startsWith('image/'));
              if (imgType) {
                const blob = await item.getType(imgType);
                const dataUri = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result || ''));
                  reader.onerror = () => reject(new Error('读取剪贴板图片失败'));
                  reader.readAsDataURL(blob);
                });
                if (dataUri) {
                  await runImageBatchRecognition([dataUri]);
                  return;
                }
              }
            }
          } catch {
            // Fall through to readText
          }
        }
        if (typeof navigator.clipboard.readText === 'function') {
          const text = await navigator.clipboard.readText();
          if (text && text.trim()) {
            setTextInput(text.trim());
            await runTextRecognition(text.trim(), params.from === 'clipboard');
            return;
          }
        }
        showAlert('剪贴板为空或未授权', '可直接点击「相册选图」选择截图，或在下方输入框长按粘贴账单文本。');
        return;
      }

      const hasImg = await Clipboard.hasImageAsync();
      if (hasImg) {
        const clipImg = await Clipboard.getImageAsync({
          format: 'jpeg',
          jpegQuality: 0.85,
        });
        if (clipImg?.data) {
          await runImageBatchRecognition([clipImg.data]);
          return;
        }
      }
      const clipText = await Clipboard.getStringAsync();
      if (clipText && clipText.trim()) {
        setTextInput(clipText.trim());
        await runTextRecognition(clipText.trim(), params.from === 'clipboard');
        return;
      }
      showAlert('剪贴板为空', '未在剪贴板中检测到图片或文字，请先截图或复制账单信息。');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '读取剪贴板失败');
    }
  }, [runImageBatchRecognition, runTextRecognition, params.from]);

  // Listen to browser paste events on Web for instant screenshot / text paste
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            const reader = new FileReader();
            reader.onload = () => {
              if (reader.result) {
                runImageBatchRecognition([String(reader.result)]);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [runImageBatchRecognition]);

  // Auto-trigger when launched via iPhone Shortcut Deep Link
  useEffect(() => {
    if (deepLinkTriggeredRef.current) return;
    if (params.text) {
      deepLinkTriggeredRef.current = true;
      const timer = setTimeout(() => {
        runTextRecognition(params.text!, true);
      }, 0);
      return () => clearTimeout(timer);
    } else if (params.from === 'clipboard') {
      deepLinkTriggeredRef.current = true;
      const timer = setTimeout(() => {
        handlePasteFromClipboard();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [params.text, params.from, runTextRecognition, handlePasteFromClipboard]);

  const handlePickLibrary = async () => {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showAlert('需要相册权限', '请在系统设置中允许 Coinly 访问相册以选择账单截图。');
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 9,
      quality: 0.9,
    });
    if (!result.canceled && result.assets.length > 0) {
      await runImageBatchRecognition(result.assets.map((a) => a.uri));
    }
  };

  const handleCamera = async () => {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showAlert('需要相机权限', '请在系统设置中允许 Coinly 使用相机拍摄小票。');
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await runImageBatchRecognition([result.assets[0].uri]);
    }
  };

  const updateDraft = (tempId: string, patch: Partial<ParsedTransactionDraft>) => {
    setDrafts((prev) =>
      prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d)),
    );
  };

  const selectedCount = drafts.filter((d) => d.selected).length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      {/* Active Model Banner */}
      <Card style={styles.modelBanner}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.bannerTitle, { color: colors.text }]}>
            当前引擎：{activeProfile?.name ?? '未配置'}
          </Text>
          <Text style={[styles.bannerSub, { color: colors.textSecondary }]}>
            {activeProfile
              ? `${activeProfile.model} · ${
                  activeProfile.supportsVision
                    ? '支持直接识图'
                    : `纯文本模型（OCR兜底：${settings.ocrSettings.mode}）`
                }`
              : '请先配置模型与 API Key'}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/ai-settings')}
          style={[styles.configBtn, { backgroundColor: colors.primarySoft }]}
        >
          <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
            {effectiveHasKey ? '切换/配置' : '去填 Key'}
          </Text>
        </Pressable>
      </Card>

      {!effectiveHasKey ? (
        <Card style={[styles.warnBox, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
          <Ionicons name="key-outline" size={18} color={colors.warning} />
          <Text style={[styles.warnText, { color: colors.text }]}>
            尚未设置当前模型的 API Key。点击右上角「去填 Key」填入 DeepSeek 或其他兼容接口密钥即可开始识图。
          </Text>
        </Card>
      ) : null}

      {/* Capture Actions */}
      <View style={styles.actionGrid}>
        <Pressable
          onPress={handlePickLibrary}
          style={[styles.actionTile, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
        >
          <Ionicons name="images-outline" size={24} color={colors.primary} />
          <Text style={[styles.actionTitle, { color: colors.text }]}>相册选图</Text>
          <Text style={[styles.actionHint, { color: colors.textMuted }]}>支持多张批量</Text>
        </Pressable>

        <Pressable
          onPress={handlePasteFromClipboard}
          style={[styles.actionTile, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
        >
          <Ionicons name="clipboard-outline" size={24} color="#3B82F6" />
          <Text style={[styles.actionTitle, { color: colors.text }]}>粘贴剪贴板</Text>
          <Text style={[styles.actionHint, { color: colors.textMuted }]}>截图或文本</Text>
        </Pressable>

        <Pressable
          onPress={handleCamera}
          style={[styles.actionTile, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
        >
          <Ionicons name="camera-outline" size={24} color="#10B981" />
          <Text style={[styles.actionTitle, { color: colors.text }]}>拍照识票</Text>
          <Text style={[styles.actionHint, { color: colors.textMuted }]}>纸质小票/发票</Text>
        </Pressable>
      </View>

      {/* Text Fallback Input */}
      <Card>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          或粘贴账单文本 / 短信通知（任意文本模型可用）
        </Text>
        <TextInput
          value={textInput}
          onChangeText={setTextInput}
          placeholder="例如：今天中午在老乡鸡微信支付了38.5元吃午饭"
          placeholderTextColor={colors.textMuted}
          multiline
          style={[styles.textArea, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
        />
        <Pressable
          onPress={() => runTextRecognition(textInput, false)}
          disabled={isRecognizing || !textInput.trim()}
          style={[
            styles.parseTextBtn,
            {
              backgroundColor: textInput.trim() ? colors.primary : colors.surfaceAlt,
            },
          ]}
        >
          <Ionicons
            name="sparkles-outline"
            size={16}
            color={textInput.trim() ? '#FFF' : colors.textMuted}
          />
          <Text
            style={{
              color: textInput.trim() ? '#FFF' : colors.textMuted,
              fontWeight: '700',
              fontSize: 14,
            }}
          >
            AI 解析文本记账
          </Text>
        </Pressable>
      </Card>

      {/* Preview Selected Images */}
      {selectedImages.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {selectedImages.map((uri, i) => (
            <Image key={`${uri}_${i}`} source={{ uri }} style={styles.thumb} />
          ))}
        </ScrollView>
      ) : null}

      {/* Loading */}
      {isRecognizing ? (
        <Card style={styles.loadingCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
            {progressText || 'AI 正在识别账单…'}
          </Text>
        </Card>
      ) : null}

      {/* Error */}
      {errorMsg ? (
        <Card style={[styles.errorCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
          <Text style={{ color: colors.danger, fontSize: 13, lineHeight: 19 }}>{errorMsg}</Text>
          {activeProfile && !activeProfile.supportsVision ? (
            <Pressable
              onPress={() => router.push('/ai-settings')}
              style={[styles.fixBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
                去切换视觉模型或开启 OCR 兜底
              </Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      {/* Draft Results */}
      {drafts.length > 0 ? (
        <View style={{ gap: 10 }}>
          <View style={styles.draftsHeader}>
            <Text style={[styles.draftsTitle, { color: colors.text }]}>
              识别结果（共 {drafts.length} 笔）
            </Text>
            {pipelineInfo ? (
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>{pipelineInfo}</Text>
            ) : null}
          </View>

          {drafts.map((d) => {
            const matchedCat = categories.find((c) => c.id === d.categoryId);
            const selectableCats = categories.filter(
              (c) => c.type === (d.type === 'income' ? 'income' : 'expense'),
            );

            return (
              <Card key={d.tempId} style={styles.draftCard}>
                <View style={styles.draftTop}>
                  <Pressable
                    onPress={() => updateDraft(d.tempId, { selected: !d.selected })}
                    style={styles.checkRow}
                  >
                    <Ionicons
                      name={d.selected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={d.selected ? colors.primary : colors.textMuted}
                    />
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                      {d.type === 'income' ? '收入' : d.type === 'transfer' ? '转账' : '支出'}
                    </Text>
                  </Pressable>

                  <View style={styles.badgesRow}>
                    {d.possibleDuplicate ? (
                      <View style={[styles.tagPill, { backgroundColor: colors.warningSoft }]}>
                        <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '700' }}>
                          疑似重复
                        </Text>
                      </View>
                    ) : null}
                    <View style={[styles.tagPill, { backgroundColor: colors.primarySoft }]}>
                      <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
                        置信度 {Math.round(d.confidence * 100)}%
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Amount & Merchant */}
                <View style={styles.draftEditRow}>
                  <View style={{ width: 110 }}>
                    <Text style={[styles.miniLabel, { color: colors.textMuted }]}>金额(元)</Text>
                    <TextInput
                      defaultValue={formatCentsPlain(d.amountCents)}
                      keyboardType="decimal-pad"
                      onEndEditing={(e) => {
                        const c = parseYuanStringToCents(e.nativeEvent.text);
                        if (c > 0) updateDraft(d.tempId, { amountCents: c });
                      }}
                      style={[styles.smallInput, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.miniLabel, { color: colors.textMuted }]}>商户</Text>
                    <TextInput
                      value={d.merchant}
                      onChangeText={(v) => updateDraft(d.tempId, { merchant: v })}
                      style={[styles.smallInput, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
                    />
                  </View>
                </View>

                {/* Note & Date */}
                <View style={styles.draftEditRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.miniLabel, { color: colors.textMuted }]}>备注</Text>
                    <TextInput
                      value={d.note}
                      onChangeText={(v) => updateDraft(d.tempId, { note: v })}
                      style={[styles.smallInput, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
                    />
                  </View>
                  <View style={{ width: 146 }}>
                    <Text style={[styles.miniLabel, { color: colors.textMuted }]}>时间</Text>
                    <TextInput
                      value={d.occurredAt.replace('T', ' ').slice(0, 16)}
                      onChangeText={(v) => {
                        const norm = v.trim().replace(' ', 'T');
                        updateDraft(d.tempId, {
                          occurredAt: norm.length === 16 ? `${norm}:00` : norm,
                        });
                      }}
                      style={[styles.smallInput, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
                    />
                  </View>
                </View>

                {/* Category Picker */}
                {d.type !== 'transfer' ? (
                  <View>
                    <Text style={[styles.miniLabel, { color: colors.textMuted }]}>
                      分类（当前：{matchedCat?.name ?? d.categoryName}）
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
                      {selectableCats.map((cat) => {
                        const active = cat.id === d.categoryId;
                        return (
                          <Pressable
                            key={cat.id}
                            onPress={() =>
                              updateDraft(d.tempId, { categoryId: cat.id, categoryName: cat.name })
                            }
                            style={[
                              styles.miniChip,
                              {
                                backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                                borderColor: active ? colors.primary : 'transparent',
                                borderWidth: 1,
                              },
                            ]}
                          >
                            <CategoryIcon icon={cat.icon} color={cat.color} size={20} />
                            <Text style={{ color: active ? colors.primary : colors.text, fontSize: 12 }}>
                              {cat.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : null}

                {/* Account Picker */}
                <View>
                  <Text style={[styles.miniLabel, { color: colors.textMuted }]}>账户</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
                    {accounts.map((acc) => {
                      const active = acc.id === d.accountId;
                      return (
                        <Pressable
                          key={acc.id}
                          onPress={() =>
                            updateDraft(d.tempId, { accountId: acc.id, accountName: acc.name })
                          }
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                              borderColor: active ? colors.primary : 'transparent',
                              borderWidth: 1,
                            },
                          ]}
                        >
                          <Text style={{ color: active ? colors.primary : colors.text, fontSize: 12 }}>
                            {acc.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              </Card>
            );
          })}

          <Pressable
            onPress={() => commitDraftsToDb(drafts)}
            style={[styles.saveAllBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.saveAllText}>一键确认入账（{selectedCount} 笔）</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 36,
    gap: 12,
  },
  modelBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  configBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  warnText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  actionTile: {
    flex: 1,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  actionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  actionHint: {
    fontSize: 11,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  textArea: {
    borderRadius: 12,
    padding: 10,
    minHeight: 74,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  parseTextBtn: {
    marginTop: 10,
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  thumb: {
    width: 78,
    height: 110,
    borderRadius: 10,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorCard: {
    gap: 8,
  },
  fixBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  draftsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  draftsTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  draftCard: {
    gap: 10,
  },
  draftTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  draftEditRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniLabel: {
    fontSize: 11,
    marginBottom: 4,
  },
  smallInput: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
  },
  chipScroll: {
    gap: 6,
  },
  miniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  saveAllBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  saveAllText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
