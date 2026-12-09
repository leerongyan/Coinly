import { AIProviderProfile, OcrSettings } from '@/src/types/models';
import { getSecret, OCR_API_KEY_NAME, aiProfileKeyName } from '@/src/services/secureKeys';

export interface OcrResult {
  text: string;
  providerLabel: string;
}

/**
 * Fallback OCR service used when the active LLM profile does not support vision input.
 */
export async function extractTextWithOcrFallback(
  imageDataUri: string,
  ocrSettings: OcrSettings,
  allProfiles: AIProviderProfile[],
): Promise<OcrResult> {
  if (ocrSettings.mode === 'none') {
    throw new Error(
      '当前 AI 模型不支持直接识图，且未配置 OCR 兜底。请切换为支持视觉的模型（如 DeepSeek Flash / 通义千问 VL），或在 AI 设置中开启 OCR 兜底，也可使用 iPhone 快捷指令自带 OCR。',
    );
  }

  if (ocrSettings.mode === 'vision_profile') {
    const visionProfile = allProfiles.find(
      (p) => p.id === ocrSettings.visionProfileId && p.supportsVision,
    );
    if (!visionProfile) {
      throw new Error('未找到可用的备用视觉模型配置，请在 AI 设置中重新选择');
    }
    const apiKey = await getSecret(aiProfileKeyName(visionProfile.id));
    if (!apiKey) {
      throw new Error(`备用视觉模型「${visionProfile.name}」尚未填写 API Key`);
    }
    const text = await callVisionModelForPlainOcr(visionProfile, apiKey, imageDataUri);
    return { text, providerLabel: `视觉OCR (${visionProfile.model})` };
  }

  if (ocrSettings.mode === 'ocr_space') {
    const ocrKey = (await getSecret(OCR_API_KEY_NAME)) || 'helloworld';
    const formData = new FormData();
    formData.append('base64Image', imageDataUri);
    formData.append('language', 'chs');
    formData.append('isOverlayRequired', 'false');
    formData.append('OCREngine', '2');

    const endpoint = ocrSettings.endpointUrl.trim() || 'https://api.ocr.space/parse/image';
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { apikey: ocrKey },
      body: formData,
    });
    if (!resp.ok) {
      throw new Error(`OCR.space 请求失败（HTTP ${resp.status}）`);
    }
    const data = (await resp.json()) as {
      IsErroredOnProcessing?: boolean;
      ErrorMessage?: string[] | string;
      ParsedResults?: { ParsedText?: string }[];
    };
    if (data.IsErroredOnProcessing) {
      const msg = Array.isArray(data.ErrorMessage)
        ? data.ErrorMessage.join('; ')
        : data.ErrorMessage || 'OCR 处理失败';
      throw new Error(msg);
    }
    const text = (data.ParsedResults ?? [])
      .map((r) => r.ParsedText ?? '')
      .join('\n')
      .trim();
    if (!text) {
      throw new Error('OCR 未能从图片中提取到文字');
    }
    return { text, providerLabel: 'OCR.space' };
  }

  // custom_ocr
  const endpoint = ocrSettings.endpointUrl.trim();
  if (!endpoint) {
    throw new Error('自定义 OCR 接口地址不能为空，请在 AI 设置中配置');
  }
  const ocrKey = await getSecret(OCR_API_KEY_NAME);
  const rawBase64 = imageDataUri.replace(/^data:image\/[^;]+;base64,/, '');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (ocrKey) {
    headers.Authorization = `Bearer ${ocrKey}`;
  }
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      dataUri: imageDataUri,
      imageBase64: rawBase64,
    }),
  });
  if (!resp.ok) {
    throw new Error(`自定义 OCR 接口失败（HTTP ${resp.status}）`);
  }
  const json = (await resp.json()) as {
    text?: string;
    result?: string;
    data?: { text?: string };
  };
  const extracted = (json.text ?? json.result ?? json.data?.text ?? '').trim();
  if (!extracted) {
    throw new Error('自定义 OCR 接口未返回有效文本字段（需包含 text/result/data.text）');
  }
  return { text: extracted, providerLabel: '自定义 OCR' };
}

async function callVisionModelForPlainOcr(
  profile: AIProviderProfile,
  apiKey: string,
  imageDataUri: string,
): Promise<string> {
  const baseUrl = profile.baseUrl.replace(/\/+$/, '');
  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: profile.model,
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: '请完整准确地提取这张账单/小票截图中的全部文字、金额、日期和商户信息，保留原文，不要总结。',
            },
            {
              type: 'image_url',
              image_url: { url: imageDataUri },
            },
          ],
        },
      ],
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`备用视觉OCR请求失败（HTTP ${resp.status}）：${errText.slice(0, 120)}`);
  }
  const json = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = json.choices?.[0]?.message?.content?.trim() ?? '';
  if (!text) throw new Error('备用视觉模型未返回 OCR 文字');
  return text;
}
