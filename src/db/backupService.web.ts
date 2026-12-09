import {
  batchInsertTransactions,
  listAIProfiles,
  listAccounts,
  listAllActiveTransactions,
  listBudgets,
  listCategories,
  listLedgers,
  loadAppSettings,
} from '@/src/db/repositories';
import { webStoreEngine } from '@/src/db/webStoreEngine';
import { CoinlyBackupPayload, Transaction } from '@/src/types/models';
import { exportTransactionsToCsv, importTransactionsFromCsv } from '@/src/utils/csv';
import { pad2, toLocalDateTimeString } from '@/src/utils/date';
import { createId } from '@/src/utils/id';

function triggerBrowserDownload(filename: string, content: string, mimeType: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}

function pickWebTextFile(accept: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';

    let settled = false;
    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    input.onchange = async () => {
      settled = true;
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      try {
        resolve(await file.text());
      } catch (err) {
        reject(err);
      }
    };

    const handleFocus = () => {
      window.removeEventListener('focus', handleFocus);
      setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          cleanup();
          resolve(null);
        }
      }, 400);
    };
    window.addEventListener('focus', handleFocus);

    document.body.appendChild(input);
    input.click();
  });
}

export async function buildBackupPayload(): Promise<CoinlyBackupPayload> {
  const [ledgers, accounts, categories, transactions, budgets, aiProfiles, settings] =
    await Promise.all([
      listLedgers(),
      listAccounts(),
      listCategories(),
      listAllActiveTransactions(),
      listBudgets(),
      listAIProfiles(),
      loadAppSettings(),
    ]);

  return {
    schemaVersion: 1,
    exportedAt: toLocalDateTimeString(),
    appName: 'Coinly',
    ledgers,
    accounts,
    categories,
    transactions,
    budgets,
    aiProfilesMeta: aiProfiles.map(({ isActive: _omit, ...rest }) => rest),
    settings: {
      activeLedgerId: settings.activeLedgerId,
      themePreference: settings.themePreference,
      hideAssets: settings.hideAssets,
      shortcutAutoSave: settings.shortcutAutoSave,
    },
  };
}

export async function exportJsonBackupAndShare(): Promise<string> {
  const payload = await buildBackupPayload();
  const fileName = `coinly_backup_${toLocalDateTimeString().slice(0, 10)}.json`;
  triggerBrowserDownload(
    fileName,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
  );
  return fileName;
}

export async function exportCsvAndShare(ledgerId?: string): Promise<string> {
  const [allTx, categories, accounts] = await Promise.all([
    listAllActiveTransactions(),
    listCategories(),
    listAccounts(),
  ]);
  const filtered = ledgerId ? allTx.filter((t) => t.ledgerId === ledgerId) : allTx;
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
  const accMap = Object.fromEntries(accounts.map((a) => [a.id, a]));
  const csv = exportTransactionsToCsv(filtered, catMap, accMap);

  const fileName = `coinly_transactions_${toLocalDateTimeString().slice(0, 10)}.csv`;
  triggerBrowserDownload(fileName, csv, 'text/csv;charset=utf-8');
  return fileName;
}

export async function restoreFromPickedJson(): Promise<{
  transactionsCount: number;
  ledgersCount: number;
} | null> {
  const content = await pickWebTextFile('.json,application/json');
  if (!content) return null;

  const parsed = JSON.parse(content) as Partial<CoinlyBackupPayload>;
  if (
    parsed.appName !== 'Coinly' ||
    !Array.isArray(parsed.ledgers) ||
    !Array.isArray(parsed.accounts) ||
    !Array.isArray(parsed.categories) ||
    !Array.isArray(parsed.transactions)
  ) {
    throw new Error('备份文件格式无效，请选择 Coinly 导出的 JSON 备份文件。');
  }

  const current = webStoreEngine.getState();
  const nextSettingsMap = { ...current.settingsMap };
  if (parsed.settings?.activeLedgerId) {
    nextSettingsMap.activeLedgerId = parsed.settings.activeLedgerId;
  }

  webStoreEngine.replaceFullState({
    schemaVersion: parsed.schemaVersion ?? 1,
    ledgers: parsed.ledgers,
    accounts: parsed.accounts,
    categories: parsed.categories,
    transactions: parsed.transactions,
    budgets: parsed.budgets ?? [],
    aiProfiles: current.aiProfiles,
    settingsMap: nextSettingsMap,
  });

  return {
    transactionsCount: parsed.transactions.length,
    ledgersCount: parsed.ledgers.length,
  };
}

export async function importFromPickedCsv(ledgerId: string): Promise<{
  importedCount: number;
  skippedCount: number;
} | null> {
  const csvText = await pickWebTextFile('.csv,text/csv,text/plain');
  if (!csvText) return null;

  const [categories, accounts] = await Promise.all([listCategories(), listAccounts()]);
  const { transactions, skippedCount } = importTransactionsFromCsv(
    csvText,
    ledgerId,
    categories,
    accounts,
  );
  await batchInsertTransactions(transactions);
  return { importedCount: transactions.length, skippedCount };
}

export async function seedDemoTransactions(ledgerId: string): Promise<number> {
  const [existingAccounts, existingCategories] = await Promise.all([
    listAccounts(),
    listCategories(),
  ]);
  if (existingAccounts.length === 0) {
    throw new Error('当前没有任何账户，请先新建账户后再生成演示账单');
  }

  const pickAccount = (preferredId: string) =>
    existingAccounts.find((a) => a.id === preferredId)?.id ?? existingAccounts[0].id;
  const pickSecondAccount = (firstId: string, preferredId: string) =>
    existingAccounts.find((a) => a.id === preferredId && a.id !== firstId)?.id ??
    existingAccounts.find((a) => a.id !== firstId)?.id ??
    firstId;
  const pickCat = (preferredId: string, type: 'expense' | 'income') =>
    existingCategories.find((c) => c.id === preferredId)?.id ??
    existingCategories.find((c) => c.type === type)?.id ??
    null;

  const bankAcc = pickAccount('acc_bank');
  const wechatAcc = pickSecondAccount(bankAcc, 'acc_wechat');
  const alipayAcc = pickAccount('acc_alipay');
  const creditAcc = pickAccount('acc_credit');

  const nowDate = new Date();
  const y = nowDate.getFullYear();
  const m = nowDate.getMonth() + 1;
  const maxDay = Math.max(1, nowDate.getDate());
  const d = (dayOffset: number, hh: number, mm: number) => {
    const day = Math.max(1, Math.min(maxDay, maxDay - dayOffset));
    return `${y}-${pad2(m)}-${pad2(day)}T${pad2(hh)}:${pad2(mm)}:00`;
  };
  const now = toLocalDateTimeString(nowDate);

  const samples: Omit<Transaction, 'id' | 'ledgerId' | 'syncStatus' | 'deletedAt' | 'createdAt' | 'updatedAt'>[] = [
    {
      type: 'income',
      amountCents: 1250000,
      categoryId: pickCat('cat_inc_salary', 'income'),
      accountId: bankAcc,
      toAccountId: null,
      occurredAt: d(5, 10, 0),
      note: '本月工资到账',
      merchant: '公司发薪',
      source: 'manual',
      aiConfidence: null,
    },
    {
      type: 'expense',
      amountCents: 3800,
      categoryId: pickCat('cat_exp_food', 'expense'),
      accountId: wechatAcc,
      toAccountId: null,
      occurredAt: d(0, 12, 25),
      note: '工作日午餐盖浇饭',
      merchant: '老乡鸡',
      source: 'ai_image',
      aiConfidence: 0.96,
    },
    {
      type: 'expense',
      amountCents: 2800,
      categoryId: pickCat('cat_exp_coffee', 'expense'),
      accountId: alipayAcc,
      toAccountId: null,
      occurredAt: d(0, 14, 15),
      note: '生椰拿铁',
      merchant: '瑞幸咖啡',
      source: 'ai_image',
      aiConfidence: 0.94,
    },
    {
      type: 'expense',
      amountCents: 600,
      categoryId: pickCat('cat_exp_transport', 'expense'),
      accountId: alipayAcc,
      toAccountId: null,
      occurredAt: d(1, 8, 45),
      note: '早高峰地铁通勤',
      merchant: '地铁乘车码',
      source: 'manual',
      aiConfidence: null,
    },
    {
      type: 'expense',
      amountCents: 16850,
      categoryId: pickCat('cat_exp_shopping', 'expense'),
      accountId: creditAcc,
      toAccountId: null,
      occurredAt: d(2, 20, 10),
      note: '日用品采购',
      merchant: '盒马鲜生',
      source: 'ai_text',
      aiConfidence: 0.91,
    },
    {
      type: 'expense',
      amountCents: 220000,
      categoryId: pickCat('cat_exp_housing', 'expense'),
      accountId: bankAcc,
      toAccountId: null,
      occurredAt: d(4, 9, 30),
      note: '本月房租',
      merchant: '房东转账',
      source: 'manual',
      aiConfidence: null,
    },
    {
      type: 'transfer',
      amountCents: 100000,
      categoryId: null,
      accountId: bankAcc,
      toAccountId: wechatAcc,
      occurredAt: d(3, 18, 0),
      note: '储蓄卡转入微信零钱',
      merchant: '内部转账',
      source: 'manual',
      aiConfidence: null,
    },
  ];

  const txs: Transaction[] = samples.map((s) => ({
    ...s,
    id: createId('tx'),
    ledgerId,
    syncStatus: 'local',
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  }));

  await batchInsertTransactions(txs);
  return txs.length;
}

export async function clearAllTransactions(): Promise<void> {
  webStoreEngine.clearAllTransactions();
}
