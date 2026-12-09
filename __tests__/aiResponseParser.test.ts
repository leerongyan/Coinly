import { createDefaultAccounts, createDefaultCategories } from '@/src/constants/defaults';
import {
  markPossibleDuplicates,
  parseAIResponseToDrafts,
  stripReasoningAndCodeFences,
} from '@/src/services/ai/responseParser';
import { Transaction } from '@/src/types/models';

const now = '2026-12-08T12:00:00';
const categories = createDefaultCategories(now);
const accounts = createDefaultAccounts(now);

describe('AI response parser', () => {
  test('strips <think> reasoning tags and markdown code fences', () => {
    const raw = `<think>分析一下这张瑞幸咖啡截图</think>
\`\`\`json
{
  "transactions": [
    {
      "type": "expense",
      "amount": 19.9,
      "category": "饮品零食",
      "account": "微信支付",
      "occurredAt": "2026-12-08 09:30:00",
      "merchant": "瑞幸咖啡",
      "note": "生椰拿铁",
      "confidence": 0.95
    }
  ]
}
\`\`\``;

    const cleaned = stripReasoningAndCodeFences(raw);
    expect(cleaned.startsWith('{')).toBe(true);

    const drafts = parseAIResponseToDrafts(raw, categories, accounts);
    expect(drafts).toHaveLength(1);
    expect(drafts[0].amountCents).toBe(1990);
    expect(drafts[0].categoryId).toBe('cat_exp_coffee');
    expect(drafts[0].accountId).toBe('acc_wechat');
    expect(drafts[0].occurredAt).toBe('2026-12-08T09:30:00');
    expect(drafts[0].merchant).toBe('瑞幸咖啡');
  });

  test('supports multiple transactions in one receipt and keyword fallback matching', () => {
    const raw = JSON.stringify({
      transactions: [
        {
          type: 'expense',
          amount: '38.00',
          category: '外卖午餐',
          account: '花呗',
          occurredAt: '2026-12-08',
          merchant: '老乡鸡',
        },
        {
          type: 'income',
          amount: 120,
          category: '退款',
          account: '支付宝',
          occurredAt: '12-08 14:15',
          merchant: '淘宝退货',
        },
      ],
    });

    const drafts = parseAIResponseToDrafts(raw, categories, accounts);
    expect(drafts).toHaveLength(2);
    expect(drafts[0].categoryId).toBe('cat_exp_food');
    expect(drafts[0].accountId).toBe('acc_credit');
    expect(drafts[1].type).toBe('income');
    expect(drafts[1].categoryId).toBe('cat_inc_refund');
    expect(drafts[1].accountId).toBe('acc_alipay');
  });

  test('marks possible duplicate transactions on same date/type/amount', () => {
    const drafts = parseAIResponseToDrafts(
      JSON.stringify({
        transactions: [{ type: 'expense', amount: 28, category: '餐饮', merchant: '瑞幸' }],
      }),
      categories,
      accounts,
    );
    const todayPrefix = drafts[0].occurredAt.slice(0, 10);

    const existing: Transaction[] = [
      {
        id: 'tx_1',
        ledgerId: 'ledger_default',
        type: 'expense',
        amountCents: 2800,
        categoryId: 'cat_exp_coffee',
        accountId: 'acc_wechat',
        toAccountId: null,
        occurredAt: `${todayPrefix}T10:00:00`,
        note: '咖啡',
        merchant: '瑞幸',
        source: 'manual',
        aiConfidence: null,
        syncStatus: 'local',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const marked = markPossibleDuplicates(drafts, existing);
    expect(marked[0].possibleDuplicate).toBe(true);
  });

  test('throws descriptive error when no JSON is present', () => {
    expect(() => parseAIResponseToDrafts('抱歉我无法理解这张图', categories, accounts)).toThrow();
  });
});
