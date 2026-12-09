import {
  Account,
  Category,
  Transaction,
  TransactionType,
} from '@/src/types/models';
import { formatCentsPlain, parseYuanStringToCents } from '@/src/utils/currency';
import { createId } from '@/src/utils/id';
import { toLocalDateTimeString } from '@/src/utils/date';

const UTF8_BOM = '\uFEFF';

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  categoryMap: Record<string, Category>,
  accountMap: Record<string, Account>,
): string {
  const headers = [
    '日期时间',
    '类型',
    '金额',
    '分类',
    '账户',
    '转入账户',
    '商户',
    '备注',
    '来源',
  ];
  const typeLabelMap: Record<TransactionType, string> = {
    expense: '支出',
    income: '收入',
    transfer: '转账',
  };

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const tx of transactions) {
    const catName = tx.categoryId ? categoryMap[tx.categoryId]?.name ?? '其他' : tx.type === 'transfer' ? '转账' : '其他';
    const accName = accountMap[tx.accountId]?.name ?? '默认账户';
    const toAccName = tx.toAccountId ? accountMap[tx.toAccountId]?.name ?? '' : '';
    const row = [
      tx.occurredAt.replace('T', ' '),
      typeLabelMap[tx.type],
      formatCentsPlain(tx.amountCents),
      catName,
      accName,
      toAccName,
      tx.merchant || '',
      tx.note || '',
      tx.source,
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return UTF8_BOM + lines.join('\r\n');
}

export function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }

  return rows;
}

function normalizeDateTime(raw: string): string {
  const trimmed = raw.trim().replace(/\//g, '-');
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const [d, t] = trimmed.split(/\s+/);
    const fullTime = t.length === 5 ? `${t}:00` : t;
    return `${d}T${fullTime}`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    return trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T12:00:00`;
  }
  return toLocalDateTimeString();
}

function parseTransactionType(raw: string): TransactionType | null {
  const t = raw.trim().toLowerCase();
  if (t.includes('支出') || t === 'expense' || t === '出') return 'expense';
  if (t.includes('收入') || t === 'income' || t === '入') return 'income';
  if (t.includes('转账') || t === 'transfer' || t.includes('不计收支')) return 'transfer';
  return null;
}

export interface CsvImportResult {
  transactions: Transaction[];
  skippedCount: number;
}

export function importTransactionsFromCsv(
  csvText: string,
  ledgerId: string,
  categories: Category[],
  accounts: Account[],
): CsvImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return { transactions: [], skippedCount: 0 };

  // Find header row (supports Alipay/WeChat exports that may have preamble lines)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const joined = rows[i].join('|');
    if (
      (joined.includes('金额') || joined.toLowerCase().includes('amount')) &&
      (joined.includes('日期') || joined.includes('时间') || joined.toLowerCase().includes('date'))
    ) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) headerIdx = 0;

  const headers = rows[headerIdx].map((h) => h.trim().toLowerCase());
  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const dateCol = findCol(['日期', '时间', 'date', 'time']);
  const typeCol = findCol(['类型', '收/支', '收支', 'type']);
  const amountCol = findCol(['金额', 'amount']);
  const categoryCol = findCol(['分类', '交易类型', 'category']);
  const accountCol = findCol(['账户', '支付方式', '收/付款方式', 'account']);
  const toAccountCol = findCol(['转入账户', 'toaccount']);
  const merchantCol = findCol(['商户', '交易对方', 'merchant']);
  const noteCol = findCol(['备注', '商品', '说明', 'note']);

  if (amountCol === -1) {
    return { transactions: [], skippedCount: rows.length - headerIdx - 1 };
  }

  const fallbackAccount = accounts[0];
  if (!fallbackAccount) return { transactions: [], skippedCount: rows.length - headerIdx - 1 };

  const now = toLocalDateTimeString();
  const transactions: Transaction[] = [];
  let skippedCount = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    const rawAmount = row[amountCol] ?? '';
    const amountCents = Math.abs(parseYuanStringToCents(rawAmount));
    if (amountCents <= 0) {
      skippedCount++;
      continue;
    }

    const type =
      (typeCol !== -1 ? parseTransactionType(row[typeCol] ?? '') : null) ?? 'expense';
    const rawCat = categoryCol !== -1 ? (row[categoryCol] ?? '').trim() : '';
    const rawAcc = accountCol !== -1 ? (row[accountCol] ?? '').trim() : '';
    const rawToAcc = toAccountCol !== -1 ? (row[toAccountCol] ?? '').trim() : '';

    const matchedCat =
      type === 'transfer'
        ? null
        : categories.find((c) => c.type === type && c.name === rawCat) ??
          categories.find((c) => c.type === type && rawCat && c.name.includes(rawCat)) ??
          categories.find((c) => c.type === type) ??
          null;

    const matchedAcc =
      accounts.find((a) => a.name === rawAcc) ??
      accounts.find((a) => rawAcc && (a.name.includes(rawAcc) || rawAcc.includes(a.name))) ??
      fallbackAccount;

    const matchedToAcc =
      type === 'transfer'
        ? accounts.find((a) => a.id !== matchedAcc.id && a.name === rawToAcc) ??
          accounts.find((a) => a.id !== matchedAcc.id) ??
          null
        : null;

    const occurredAt = dateCol !== -1 ? normalizeDateTime(row[dateCol] ?? '') : now;
    const merchant = merchantCol !== -1 ? (row[merchantCol] ?? '').trim() : '';
    const note = noteCol !== -1 ? (row[noteCol] ?? '').trim() : '';

    transactions.push({
      id: createId('tx'),
      ledgerId,
      type,
      amountCents,
      categoryId: matchedCat?.id ?? null,
      accountId: matchedAcc.id,
      toAccountId: matchedToAcc?.id ?? null,
      occurredAt,
      note,
      merchant,
      source: 'csv_import',
      aiConfidence: null,
      syncStatus: 'local',
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  return { transactions, skippedCount };
}
