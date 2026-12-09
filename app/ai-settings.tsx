import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Card } from '@/src/components/common/Primitives';
import { useAppTheme } from '@/src/components/common/ThemeProvider';
import { AI_PRESETS, AIPreset } from '@/src/constants/aiPresets';
import { testAIConnection } from '@/src/services/ai/aiClient';
import {
  OCR_API_KEY_NAME,
  aiProfileKeyName,
  getSecret,
  setSecret,
} from '@/src/services/secureKeys';
import { useAppStore } from '@/src/store/useAppStore';
import { AIProviderProfile, OcrFallbackMode } from '@/src/types/models';
import { toLocalDateTimeString } from '@/src/utils/date';
import { showAlert, showConfirm } from '@/src/utils/dialog';
import { createId } from '@/src/utils/id';

export default function AiSettingsScreen() {
  const { colors } = useAppTheme();
  const aiProfiles = useAppStore((s) => s.aiProfiles);
  const settings = useAppStore((s) => s.settings);
  const saveAIProfile = useAppStore((s) => s.saveAIProfile);
  const activateAIProfile = useAppStore((s) => s.activateAIProfile);
  const removeAIProfile = useAppStore((s) => s.removeAIProfile);
  const setOcrSettings = useAppStore((s) => s.setOcrSettings);

  const initialProfile = aiProfiles.find((p) => p.isActive) ?? aiProfiles[0];

  const [editingId, setEditingId] = useState<string | null>(initialProfile?.id ?? null);
  const [name, setName] = useState(initialProfile?.name ?? 'DeepSeek Flash（视觉识图）');
  const [providerKey, setProviderKey] = useState(
    initialProfile?.providerKey ?? 'deepseek_flash',
  );
  const [baseUrl, setBaseUrl] = useState(
    initialProfile?.baseUrl ?? 'https://api.deepseek.com/v1',
  );
  const [model, setModel] = useState(initialProfile?.model ?? 'deepseek-flash');
  const [supportsVision, setSupportsVision] = useState(
    initialProfile?.supportsVision ?? true,
  );
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [customSuffix, setCustomSuffix] = useState(
    initialProfile?.customPromptSuffix ?? '',
  );
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // OCR Fallback State
  const [ocrMode, setOcrMode] = useState<OcrFallbackMode>(settings.ocrSettings.mode);
  const [ocrEndpoint, setOcrEndpoint] = useState(settings.ocrSettings.endpointUrl);
  const [ocrKeyInput, setOcrKeyInput] = useState('');
  const [ocrVisionId, setOcrVisionId] = useState<string | null>(
    settings.ocrSettings.visionProfileId,
  );

  const loadProfileIntoEditor = async (p: AIProviderProfile) => {
    setEditingId(p.id);
    setName(p.name);
    setProviderKey(p.providerKey);
    setBaseUrl(p.baseUrl);
    setModel(p.model);
    setSupportsVision(p.supportsVision);
    setCustomSuffix(p.customPromptSuffix ?? '');
    setTestResult(null);
    const savedKey = await getSecret(aiProfileKeyName(p.id));
    setApiKeyInput(savedKey);
  };

  useEffect(() => {
    if (initialProfile?.id) {
      getSecret(aiProfileKeyName(initialProfile.id)).then(setApiKeyInput);
    }
    getSecret(OCR_API_KEY_NAME).then(setOcrKeyInput);
  }, [initialProfile?.id]);

  const applyPreset = (preset: AIPreset) => {
    setEditingId(null);
    setName(preset.label);
    setProviderKey(preset.key);
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    setSupportsVision(preset.supportsVision);
    setApiKeyInput('');
    setTestResult(null);
  };

  const handleSaveProfile = async (activate = true) => {
    if (!name.trim() || !baseUrl.trim() || !model.trim()) {
      showAlert('提示', '请填写配置名称、Base URL 和模型名称');
      return;
    }
    const now = toLocalDateTimeString();
    const id = editingId ?? createId('ai');
    const existing = aiProfiles.find((p) => p.id === id);

    const profile: AIProviderProfile = {
      id,
      name: name.trim(),
      providerKey,
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      supportsVision,
      customPromptSuffix: customSuffix.trim(),
      isActive: activate || Boolean(existing?.isActive),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await saveAIProfile(profile);
    if (apiKeyInput.trim()) {
      await setSecret(aiProfileKeyName(id), apiKeyInput.trim());
    }
    setEditingId(id);
    showAlert('保存成功', `已保存并${activate ? '启用' : '更新'}「${profile.name}」`);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const now = toLocalDateTimeString();
    const tempProfile: AIProviderProfile = {
      id: editingId ?? 'temp_test',
      name,
      providerKey,
      baseUrl,
      model,
      supportsVision,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    const res = await testAIConnection(tempProfile, apiKeyInput);
    setTestResult({ ok: res.ok, msg: res.message });
    setTesting(false);
  };

  const handleSaveOcr = async () => {
    await setOcrSettings({
      mode: ocrMode,
      endpointUrl: ocrEndpoint.trim(),
      visionProfileId: ocrVisionId,
    });
    if (ocrKeyInput.trim()) {
      await setSecret(OCR_API_KEY_NAME, ocrKeyInput.trim());
    }
    showAlert('已保存', 'OCR 兜底设置已更新');
  };

  const visionProfiles = aiProfiles.filter((p) => p.supportsVision);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      {/* Existing Profiles */}
      <Card style={styles.section}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>已保存的模型配置</Text>
          <Pressable
            onPress={() => {
              setEditingId(null);
              setName('');
              setApiKeyInput('');
              setTestResult(null);
            }}
          >
            <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '700' }}>+ 新建配置</Text>
          </Pressable>
        </View>
        {aiProfiles.map((p) => (
          <View
            key={p.id}
            style={[
              styles.profileItem,
              {
                backgroundColor: p.isActive ? colors.primarySoft : colors.surfaceAlt,
                borderColor: p.isActive ? colors.primary : 'transparent',
                borderWidth: 1,
              },
            ]}
          >
            <Pressable style={{ flex: 1 }} onPress={() => loadProfileIntoEditor(p)}>
              <View style={styles.rowGap}>
                <Text style={[styles.profileName, { color: colors.text }]}>{p.name}</Text>
                {p.isActive ? (
                  <View style={[styles.activeTag, { backgroundColor: colors.primary }]}>
                    <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '700' }}>使用中</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                {p.model} · {p.supportsVision ? '视觉识图' : '纯文本'}
              </Text>
            </Pressable>
            <View style={styles.profileBtns}>
              {!p.isActive ? (
                <Pressable onPress={() => activateAIProfile(p.id)} style={styles.miniAction}>
                  <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>启用</Text>
                </Pressable>
              ) : null}
              {aiProfiles.length > 1 ? (
                <Pressable
                  onPress={() =>
                    showConfirm(
                      '删除配置',
                      `确定删除「${p.name}」？`,
                      () => removeAIProfile(p.id),
                      '删除',
                    )
                  }
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </Card>

      {/* Quick Presets */}
      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>快速套用官方/常见预设</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {AI_PRESETS.map((preset) => (
            <Pressable
              key={preset.key}
              onPress={() => applyPreset(preset)}
              style={[styles.presetChip, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}
            >
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
                {preset.label.split('（')[0]}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 10 }}>
                {preset.supportsVision ? '视觉识图' : '纯文本'}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </Card>

      {/* Profile Editor */}
      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {editingId ? '编辑模型配置' : '新增模型配置'}
        </Text>

        <Text style={[styles.label, { color: colors.textSecondary }]}>配置名称</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="例如：我的 DeepSeek Flash"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
        />

        <Text style={[styles.label, { color: colors.textSecondary }]}>API Base URL（OpenAI 兼容）</Text>
        <TextInput
          value={baseUrl}
          onChangeText={setBaseUrl}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="https://api.deepseek.com/v1"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
        />

        <Text style={[styles.label, { color: colors.textSecondary }]}>模型 ID（Model）</Text>
        <TextInput
          value={model}
          onChangeText={setModel}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="deepseek-flash 或 deepseek-chat"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
        />

        <Text style={[styles.label, { color: colors.textSecondary }]}>
          API Key（仅安全保存在本机 iOS Keychain）
        </Text>
        <TextInput
          value={apiKeyInput}
          onChangeText={setApiKeyInput}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          placeholder="sk-..."
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
        />

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
              支持图片视觉输入（Vision）
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>
              DeepSeek Flash / Qwen-VL / GLM-4V / GPT-4o-mini 请开启；deepseek-chat 请关闭
            </Text>
          </View>
          <Switch
            value={supportsVision}
            onValueChange={setSupportsVision}
            trackColor={{ true: colors.primary }}
          />
        </View>

        <Text style={[styles.label, { color: colors.textSecondary }]}>
          自定义记账偏好提示词（选填）
        </Text>
        <TextInput
          value={customSuffix}
          onChangeText={setCustomSuffix}
          placeholder="例如：默认使用支付宝记账，星巴克归类到饮品零食"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
        />

        {testResult ? (
          <View
            style={[
              styles.testBanner,
              { backgroundColor: testResult.ok ? colors.incomeSoft : colors.dangerSoft },
            ]}
          >
            <Text style={{ color: testResult.ok ? colors.income : colors.danger, fontSize: 12 }}>
              {testResult.msg}
            </Text>
          </View>
        ) : null}

        <View style={styles.btnRow}>
          <Pressable
            onPress={handleTest}
            disabled={testing}
            style={[styles.secondaryBtn, { borderColor: colors.primary }]}
          >
            {testing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>测试连接</Text>
            )}
          </Pressable>
          <Pressable
            onPress={() => handleSaveProfile(true)}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 14 }}>保存并启用</Text>
          </Pressable>
        </View>
      </Card>

      {/* OCR Fallback Configuration */}
      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          纯文本模型 OCR 识图兜底（选配）
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
          当你使用 deepseek-chat 等纯文本模型直接识图时，可先通过以下 OCR 方案提取截图文字，再交给文本模型解析记账：
        </Text>

        <View style={styles.ocrModeGrid}>
          {(
            [
              ['none', '不使用兜底'],
              ['ocr_space', 'OCR.space API'],
              ['custom_ocr', '自定义 OCR 接口'],
              ['vision_profile', '备用视觉模型'],
            ] as [OcrFallbackMode, string][]
          ).map(([m, label]) => {
            const active = ocrMode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setOcrMode(m)}
                style={[
                  styles.ocrChip,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                    borderColor: active ? colors.primary : 'transparent',
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={{ color: active ? colors.primary : colors.text, fontSize: 12, fontWeight: '600' }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {ocrMode === 'ocr_space' || ocrMode === 'custom_ocr' ? (
          <>
            <Text style={[styles.label, { color: colors.textSecondary }]}>OCR 接口地址</Text>
            <TextInput
              value={ocrEndpoint}
              onChangeText={setOcrEndpoint}
              autoCapitalize="none"
              placeholder={
                ocrMode === 'ocr_space'
                  ? '默认 https://api.ocr.space/parse/image'
                  : 'https://your-ocr-service.example.com/ocr'
              }
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            />
            <Text style={[styles.label, { color: colors.textSecondary }]}>OCR API Key / Token</Text>
            <TextInput
              value={ocrKeyInput}
              onChangeText={setOcrKeyInput}
              secureTextEntry
              autoCapitalize="none"
              placeholder={ocrMode === 'ocr_space' ? '留空将使用测试 Key (helloworld)' : 'Bearer Token'}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text }]}
            />
          </>
        ) : null}

        {ocrMode === 'vision_profile' ? (
          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>选择备用视觉模型</Text>
            {visionProfiles.map((vp) => (
              <Pressable
                key={vp.id}
                onPress={() => setOcrVisionId(vp.id)}
                style={[
                  styles.ocrChip,
                  {
                    backgroundColor: ocrVisionId === vp.id ? colors.primarySoft : colors.surfaceAlt,
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontSize: 13 }}>{vp.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Pressable
          onPress={handleSaveOcr}
          style={[styles.secondaryBtn, { borderColor: colors.cardBorder, backgroundColor: colors.surfaceAlt }]}
        >
          <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>保存 OCR 兜底设置</Text>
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
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  profileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
  },
  profileName: {
    fontSize: 14,
    fontWeight: '700',
  },
  activeTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  profileBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  miniAction: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  testBanner: {
    padding: 10,
    borderRadius: 10,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 1.3,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ocrModeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ocrChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
});
