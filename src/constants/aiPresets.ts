export interface AIPreset {
  key: string;
  label: string;
  description: string;
  baseUrl: string;
  model: string;
  supportsVision: boolean;
  docsHint: string;
}

export const AI_PRESETS: AIPreset[] = [
  {
    key: 'deepseek_flash',
    label: 'DeepSeek Flash（视觉识图推荐）',
    description: 'DeepSeek 官方原生多模态视觉模型，支持直接识别账单截图，OpenAI 接口兼容',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-flash',
    supportsVision: true,
    docsHint: '若账号暂未开通视觉模型，可改用 deepseek-chat 并开启 OCR 兜底或 iPhone 快捷指令 OCR',
  },
  {
    key: 'deepseek_chat',
    label: 'DeepSeek Chat（纯文本/OCR配合）',
    description: '高性价比中文文本解析模型，适合搭配 iPhone 快捷指令自带 OCR 或 OCR 兜底接口',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    supportsVision: false,
    docsHint: '纯文本模型不能直接传图片，可配合快捷指令原生 OCR 或在下方配置 OCR 服务自动识图',
  },
  {
    key: 'qwen_vl',
    label: '通义千问 Qwen-VL（阿里云百炼）',
    description: '阿里云 DashScope OpenAI 兼容视觉模型，中文小票与微信支付宝截图识别准确',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-vl-max-latest',
    supportsVision: true,
    docsHint: '填写阿里云百炼 API Key 即可使用',
  },
  {
    key: 'zhipu_glm4v',
    label: '智谱 GLM-4V-Flash（免费/低成本视觉）',
    description: '智谱开放平台视觉模型，兼容 OpenAI 协议，适合中文支付截图识别',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4v-flash',
    supportsVision: true,
    docsHint: '填写智谱开放平台 API Key',
  },
  {
    key: 'openai_mini',
    label: 'OpenAI GPT-4o-mini（视觉）',
    description: 'OpenAI 官方多模态轻量模型（也可填入任意中转站 Base URL）',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    supportsVision: true,
    docsHint: '支持自定义中转 Base URL',
  },
  {
    key: 'custom',
    label: '自定义 OpenAI 兼容接口',
    description: '豆包火山方舟、SiliconFlow、OpenRouter、本地 Ollama 等任意兼容服务',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-VL-72B-Instruct',
    supportsVision: true,
    docsHint: '可自由开关“支持图片视觉输入”以匹配所用模型',
  },
];
