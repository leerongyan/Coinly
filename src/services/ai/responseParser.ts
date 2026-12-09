import {
  Account,
  Category,
  ParsedTransactionDraft,
  Transaction,
  TransactionType,
} from '@/src/types/models';
import { toDateKey, toLocalDateTimeString } from '@/src/utils/date';
import { createId } from '@/src/utils/id';

interface RawAIItem {
  type?: unknown;
  amount?: unknown;
  category?: unknown;
  account?: unknown;
  toAccount?: unknown;
  occurredAt?: unknown;
  date?: unknown;
  merchant?: unknown;
  note?: unknown;
  confidence?: unknown;
}

export function stripReasoningAndCodeFences(raw: string): string {
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    cleaned = fenceMatch[1].trim();
  }
  return cleaned;
}

function extractJsonString(cleaned: string): string {
  const firstObj = cleaned.indexOf('{');
  const firstArr = cleaned.indexOf('[');

  if (firstObj === -1 && firstArr === -1) {
    throw new Error('AI 未返回可识别的 JSON 内容');
  }

  if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
    const lastArr = cleaned.lastIndexOf(']');
    if (lastArr > firstArr) {
      return cleaned.slice(firstArr, lastArr + 1);
    }
  }

  if (firstObj !== -1) {
    const lastObj = cleaned.lastIndexOf('}');
    if (lastObj > firstObj) {
      return cleaned.slice(firstObj, lastObj + 1);
    }
  }

  throw new Error('AI 返回的 JSON 结构不完整');
}

function normalizeType(val: unknown): TransactionType {
  const s = String(val ?? '').trim().toLowerCase();
  if (s === 'income' || s.includes('收')) return 'income';
  if (s === 'transfer' || s.includes('转')) return 'transfer';
  return 'expense';
}

function normalizeAmountCents(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.abs(Math.round(val * 100));
  }
  const str = String(val ?? '').replace(/[,，¥￥$\s]/g, '');
  const num = Number(str);
  if (!Number.isFinite(num)) return 0;
  return Math.abs(Math.round(num * 100));
}

function normalizeOccurredAt(raw: unknown, fallbackNow: string): string {
  const s = String(raw ?? '').trim().replace(/\//g, '-');
  if (!s) return fallbackNow;

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return `${s}:00`;
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    const [d, t] = s.split(/\s+/);
    return `${d}T${t.length === 5 ? `${t}:00` : t}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T12:00:00`;

  // Handle MM-DD HH:mm
  const mdMatch = s.match(/^(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (mdMatch) {
    const year = fallbackNow.slice(0, 4);
    const mm = mdMatch[1].padStart(2, '0');
    const dd = mdMatch[2].padStart(2, '0');
    const hh = (mdMatch[3] ?? '12').padStart(2, '0');
    const min = (mdMatch[4] ?? '00').padStart(2, '0');
    const sec = (mdMatch[5] ?? '00').padStart(2, '0');
    return `${year}-${mm}-${dd}T${hh}:${min}:${sec}`;
  }

  return fallbackNow;
}

export function matchCategory(
  rawCategory: string,
  type: TransactionType,
  categories: Category[],
): Category | null {
  if (type === 'transfer') return null;
  const candidates = categories.filter((c) => c.type === type);
  if (candidates.length === 0) return null;

  const q = rawCategory.trim();
  if (q) {
    const exact = candidates.find((c) => c.name === q);
    if (exact) return exact;
    const partial = candidates.find((c) => c.name.includes(q) || q.includes(c.name));
    if (partial) return partial;

    // Keyword heuristics for common Chinese receipt terms
    const keywordMap: [RegExp, string][] = [
      [/外卖|快餐|奶茶|早餐|午餐|晚餐|火锅|烧烤|食堂|餐厅|饭/i, '餐饮'],
      [/咖啡|瑞幸|星巴克|茶|蜜雪|零食|甜品|饮料/i, '饮品零食'],
      [/地铁|公交|单车|火车|高铁|机票|停车|加油/i, '交通'],
      [/滴滴|打车|高德|曹操|网约车/i, '打车/养车'],
      [/淘宝|京东|拼多多|超市|便利店|盒马|山姆|购物/i, '购物'],
      [/水费|电费|燃气|房租|物业|宽带/i, '住房/水电'],
      [/医院|药店|挂号|体检/i, '医疗'],
    ];
    for (const [regex, targetName] of keywordMap) {
      if (regex.test(q)) {
        const hit = candidates.find((c) => c.name === targetName || c.name.includes(targetName));
        if (hit) return hit;
      }
    }
  }

  return (
    candidates.find((c) => c.name.includes('其他')) ??
    candidates[0] ??
    null
  );
}

export function matchAccount(rawAccount: string, accounts: Account[]): Account | null {
  if (accounts.length === 0) return null;
  const q = rawAccount.trim();
  if (!q) return accounts[0];

  const exact = accounts.find((a) => a.name === q);
  if (exact) return exact;

  const partial = accounts.find((a) => a.name.includes(q) || q.includes(a.name));
  if (partial) return partial;

  if (/微信|零钱|wx/i.test(q)) {
    const hit = accounts.find((a) => a.type === 'wechat' || a.name.includes('微信'));
    if (hit) return hit;
  }
  if (/支付宝|余额宝|alipay/i.test(q)) {
    const hit = accounts.find((a) => a.type === 'alipay' || a.name.includes('支付宝'));
    if (hit) return hit;
  }
  if (/花呗|信用卡|credit|招行|建行|工行|农行|中行/i.test(q)) {
    if (/花呗|信用卡|credit/i.test(q)) {
      const credit = accounts.find((a) => a.type === 'credit' || a.name.includes('信用'));
      if (credit) return credit;
    }
    const bank = accounts.find((a) => a.type === 'bank' || a.name.includes('卡'));
    if (bank) return bank;
  }
  if (/现金|cash/i.test(q)) {
    const cash = accounts.find((a) => a.type === 'cash');
    if (cash) return cash;
  }

  return accounts[0];
}

export function parseAIResponseToDrafts(
  rawResponse: string,
  categories: Category[],
  accounts: Account[],
  rawTextContext?: string,
): ParsedTransactionDraft[] {
  const cleaned = stripReasoningAndCodeFences(rawResponse);
  const jsonStr = extractJsonString(cleaned);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error(
      `AI 返回 JSON 解析失败：${err instanceof Error ? err.message : '格式错误'}`,
    );
  }

  let items: RawAIItem[] = [];
  if (Array.isArray(parsed)) {
    items = parsed as RawAIItem[];
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as { transactions?: unknown; items?: unknown };
    if (Array.isArray(obj.transactions)) {
      items = obj.transactions as RawAIItem[];
    } else if (Array.isArray(obj.items)) {
      items = obj.items as RawAIItem[];
    } else if ('amount' in obj) {
      items = [obj as RawAIItem];
    }
  }

  const fallbackNow = toLocalDateTimeString();
  const drafts: ParsedTransactionDraft[] = [];

  for (const item of items) {
    const amountCents = normalizeAmountCents(item.amount);
    if (amountCents <= 0) continue;

    const type = normalizeType(item.type);
    const merchant = String(item.merchant ?? '').trim();
    const note = String(item.note ?? '').trim();
    const rawCategoryHint = String(item.category ?? '').trim() || merchant || note;
    const matchedCategory = matchCategory(rawCategoryHint, type, categories);

    const rawAccountHint = String(item.account ?? '').trim();
    const matchedAccount = matchAccount(rawAccountHint, accounts);
    if (!matchedAccount) continue;

    let toAccount: Account | null = null;
    if (type === 'transfer') {
      const rawTo = String(item.toAccount ?? '').trim();
      toAccount =
        accounts.find((a) => a.id !== matchedAccount.id && (a.name === rawTo || (rawTo && a.name.includes(rawTo)))) ??
        accounts.find((a) => a.id !== matchedAccount.id) ??
        null;
    }

    const rawConf = Number(item.confidence);
    const confidence = Number.isFinite(rawConf)
      ? Math.max(0, Math.min(1, rawConf))
      : 0.85;

    drafts.push({
      tempId: createId('draft'),
      type,
      amountCents,
      categoryId: matchedCategory?.id ?? null,
      categoryName: type === 'transfer' ? '转账' : matchedCategory?.name ?? '其他',
      accountId: matchedAccount.id,
      accountName: matchedAccount.name,
      toAccountId: toAccount?.id ?? null,
      toAccountName: toAccount?.name ?? null,
      occurredAt: normalizeOccurredAt(item.occurredAt ?? item.date, fallbackNow),
      merchant,
      note: note || merchant || (type === 'transfer' ? 'AI 识别转账' : 'AI 识别记账'),
      confidence,
      rawText: rawTextContext,
      possibleDuplicate: false,
      selected: true,
    });
  }

  return drafts;
}

export function markPossibleDuplicates(
  drafts: ParsedTransactionDraft[],
  existingTransactions: Transaction[],
): ParsedTransactionDraft[] {
  return drafts.map((draft) => {
    const draftDate = toDateKey(draft.occurredAt);
    const isDup = existingTransactions.some((tx) => {
      if (tx.deletedAt) return false;
      if (tx.type !== draft.type) return false;
      if (tx.amountCents !== draft.amountCents) return false;
      if (toDateKey(tx.occurredAt) !== draftDate) return false;
      // Same date, type and exact amount
      return true;
    });
    return {
      ...draft,
      possibleDuplicate: isDup,
    };
  });
}
