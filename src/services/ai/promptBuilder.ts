import { Account, Category } from '@/src/types/models';
import { toLocalDateTimeString } from '@/src/utils/date';

export function buildBookkeepingSystemPrompt(
  categories: Category[],
  accounts: Account[],
  customSuffix?: string,
): string {
  const expenseCats = categories
    .filter((c) => c.type === 'expense')
    .map((c) => c.name)
    .join('、');
  const incomeCats = categories
    .filter((c) => c.type === 'income')
    .map((c) => c.name)
    .join('、');
  const accountNames = accounts.map((a) => a.name).join('、');
  const nowStr = toLocalDateTimeString().replace('T', ' ');

  const parts = [
    '你是一个高精度的中文个人记账助手（Coinly）。你的任务是从用户的账单截图、支付凭证、购物小票或账单文本中提取所有记账条目。',
    `当前本地时间：${nowStr}。`,
    `可选支出分类：[${expenseCats}]`,
    `可选收入分类：[${incomeCats}]`,
    `用户已有账户：[${accountNames}]`,
    '',
    '请严格遵守以下输出规则：',
    '1. 只输出合法 JSON，不要输出任何解释文字、Markdown 标题或额外说明。',
    '2. JSON 结构必须为：',
    '{',
    '  "transactions": [',
    '    {',
    '      "type": "expense" | "income" | "transfer",',
    '      "amount": 35.50,',
    '      "category": "分类名称（优先从上述分类列表中选择最贴近的一项；transfer 时填 转账）",',
    '      "account": "付款/收款账户名称（尽量从上述已有账户中匹配，例如微信支付对应微信钱包、支付宝/花呗对应支付宝或信用卡；无法判断留空字符串）",',
    '      "toAccount": "仅 transfer 时填写转入账户名称，否则为空字符串",',
    '      "occurredAt": "YYYY-MM-DDTHH:mm:ss（若截图无年份默认用今年，无具体时间用 12:00:00，完全无日期用今天）",',
    '      "merchant": "商户或交易对方名称（如 瑞幸咖啡、美团外卖、老乡鸡）",',
    '      "note": "简短商品或交易摘要（15字以内）",',
    '      "confidence": 0.95',
    '    }',
    '  ]',
    '}',
    '3. 如果一张截图（如微信/支付宝账单列表、消费记录长图）包含多笔交易，请全部提取到 transactions 数组中；若只看到一笔，数组包含 1 个元素；若图中没有任何消费/收入信息，返回 {"transactions": []}。',
    '4. amount 必须为正数（元为单位的数值），不要带负号或货币符号。退款/退回若属于原消费退款可记为 income（分类选 报销/退款）。',
  ];

  if (customSuffix && customSuffix.trim()) {
    parts.push('', `用户附加偏好：${customSuffix.trim()}`);
  }

  return parts.join('\n');
}
