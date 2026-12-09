import { Platform } from 'react-native';
import {
  AIProviderProfile,
  Account,
  Category,
  OcrSettings,
  ParsedTransactionDraft,
  Transaction,
} from '@/src/types/models';
import { buildBookkeepingSystemPrompt } from '@/src/services/ai/promptBuilder';
import {
  markPossibleDuplicates,
  parseAIResponseToDrafts,
} from '@/src/services/ai/responseParser';
import { extractTextWithOcrFallback } from '@/src/services/ocr/ocrService';
import { aiProfileKeyName, getSecret } from '@/src/services/secureKeys';

export interface RecognitionContext {
  profile: AIProviderProfile;
  allProfiles: AIProviderProfile[];
  ocrSettings: OcrSettings;
  categories: Category[];
  accounts: Account[];
  existingTransactions: Transaction[];
}

export interface RecognitionOutput {
  drafts: ParsedTransactionDraft[];
  pipelineUsed: string;
  extractedText?: string;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function canUseSameOriginProxy(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const { protocol, hostname } = window.location;
  if (protocol !== 'https:') return false;
  return hostname !== 'localhost' && hostname !== '127.0.0.1';
}

async function fetchWithWebProxyFallback(
  endpoint: string,
  apiKey: string,
  payloadJson: string,
  signal: AbortSignal,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };

  try {
    return await fetch(endpoint, {
      method: 'POST',
      headers,
      body: payloadJson,
      signal,
    });
  } catch (err) {
    // Browser CORS block throws TypeError; retry via same-origin /api/proxy on deployed HTTPS host
    if (canUseSameOriginProxy() && err instanceof TypeError) {
      return await fetch('/api/proxy', {
        method: 'POST',
        headers: {
          ...headers,
          'X-Target-URL': endpoint,
        },
        body: payloadJson,
        signal,
      });
    }
    if (Platform.OS === 'web' && err instanceof TypeError) {
      throw new Error(
        '浏览器跨域拦截或网络不可达。若使用智谱等不支持浏览器直连的模型，请通过 HTTPS 托管部署（自动走内置 /api/proxy 代理）或切换 DeepSeek / 通义千问。',
      );
    }
    throw err;
  }
}

async function callChatCompletions(
  profile: AIProviderProfile,
  apiKey: string,
  messages: unknown[],
  timeoutMs = 45000,
): Promise<string> {
  const endpoint = `${normalizeBaseUrl(profile.baseUrl)}/chat/completions`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const payloadJson = JSON.stringify({
      model: profile.model.trim(),
      temperature: 0.1,
      messages,
    });
    const resp = await fetchWithWebProxyFallback(endpoint, apiKey, payloadJson, controller.signal);

    const rawBody = await resp.text();
    if (!resp.ok) {
      let detail = rawBody.slice(0, 200);
      try {
        const parsedErr = JSON.parse(rawBody) as { error?: { message?: string }; message?: string };
        detail = parsedErr.error?.message || parsedErr.message || detail;
      } catch {
        // keep slice
      }
      throw new Error(`API 请求失败（HTTP ${resp.status}）：${detail}`);
    }

    const data = JSON.parse(rawBody) as {
      choices?: { message?: { content?: string | { text?: string }[] } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content.map((c) => c.text ?? '').join('\n');
    }
    throw new Error('模型响应中缺少 choices[0].message.content');
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('AI 请求超时（45秒），请检查网络或更换响应更快的模型');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function testAIConnection(
  profile: AIProviderProfile,
  apiKeyOverride?: string,
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const apiKey = (apiKeyOverride ?? (await getSecret(aiProfileKeyName(profile.id)))).trim();
  if (!apiKey) {
    return { ok: false, latencyMs: 0, message: '请先填写 API Key' };
  }
  if (!profile.baseUrl.trim() || !profile.model.trim()) {
    return { ok: false, latencyMs: 0, message: '请填写完整的 Base URL 和模型名称' };
  }

  const start = Date.now();
  try {
    const reply = await callChatCompletions(
      profile,
      apiKey,
      [{ role: 'user', content: '请只回复：OK' }],
      20000,
    );
    const latencyMs = Date.now() - start;
    return {
      ok: true,
      latencyMs,
      message: `连接成功（${latencyMs}ms），模型回应：${reply.slice(0, 40)}`,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : '连接测试失败',
    };
  }
}

export async function recognizeFromText(
  text: string,
  ctx: RecognitionContext,
): Promise<RecognitionOutput> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('请输入或粘贴需要识别的账单文本');
  }

  const apiKey = (await getSecret(aiProfileKeyName(ctx.profile.id))).trim();
  if (!apiKey) {
    throw new Error(`请先在「AI 模型配置」中为「${ctx.profile.name}」设置 API Key`);
  }

  const systemPrompt = buildBookkeepingSystemPrompt(
    ctx.categories,
    ctx.accounts,
    ctx.profile.customPromptSuffix,
  );

  const rawReply = await callChatCompletions(ctx.profile, apiKey, [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: `请从以下账单/小票/支付文本中提取结构化记账记录：\n\n${trimmed}`,
    },
  ]);

  const drafts = markPossibleDuplicates(
    parseAIResponseToDrafts(rawReply, ctx.categories, ctx.accounts, trimmed),
    ctx.existingTransactions,
  );

  return {
    drafts,
    pipelineUsed: `${ctx.profile.model} (文本解析)`,
    extractedText: trimmed,
  };
}

export async function recognizeFromImage(
  imageDataUri: string,
  ctx: RecognitionContext,
): Promise<RecognitionOutput> {
  const apiKey = (await getSecret(aiProfileKeyName(ctx.profile.id))).trim();
  if (!apiKey) {
    throw new Error(`请先在「AI 模型配置」中为「${ctx.profile.name}」设置 API Key`);
  }

  // Fallback path for text-only models (e.g. deepseek-chat / deepseek-reasoner)
  if (!ctx.profile.supportsVision) {
    const ocrResult = await extractTextWithOcrFallback(
      imageDataUri,
      ctx.ocrSettings,
      ctx.allProfiles,
    );
    const textOut = await recognizeFromText(ocrResult.text, ctx);
    return {
      drafts: textOut.drafts,
      pipelineUsed: `${ocrResult.providerLabel} -> ${ctx.profile.model}`,
      extractedText: ocrResult.text,
    };
  }

  const systemPrompt = buildBookkeepingSystemPrompt(
    ctx.categories,
    ctx.accounts,
    ctx.profile.customPromptSuffix,
  );

  const rawReply = await callChatCompletions(ctx.profile, apiKey, [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: '请识别这张账单截图或小票中的所有交易记录，并严格按照要求的 JSON 格式输出。',
        },
        {
          type: 'image_url',
          image_url: { url: imageDataUri },
        },
      ],
    },
  ]);

  const drafts = markPossibleDuplicates(
    parseAIResponseToDrafts(rawReply, ctx.categories, ctx.accounts),
    ctx.existingTransactions,
  );

  return {
    drafts,
    pipelineUsed: `${ctx.profile.model} (视觉识图)`,
  };
}
