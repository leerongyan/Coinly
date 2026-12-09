import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getDatabase } from '@/src/db/database';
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
import { CoinlyBackupPayload, Transaction } from '@/src/types/models';
import { exportTransactionsToCsv, importTransactionsFromCsv } from '@/src/utils/csv';
import { pad2, toLocalDateTimeString } from '@/src/utils/date';
import { createId } from '@/src/utils/id';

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
    // Strictly omit API keys and active flag secrets; metadata only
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
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(payload, null, 2));

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: '导出 Coinly 全量 JSON 备份',
      UTI: 'public.json',
    });
  }
  return file.uri;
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
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(csv);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: '导出 Coinly 账单 CSV',
      UTI: 'public.comma-separated-values-text',
    });
  }
  return file.uri;
}

export async function restoreFromPickedJson(): Promise<{
  transactionsCount: number;
  ledgersCount: number;
} | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled || !picked.assets?.[0]?.uri) return null;

  const file = new File(picked.assets[0].uri);
  const content = await file.text();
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

  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync('DELETE FROM budgets');
    await db.runAsync('DELETE FROM categories');
    await db.runAsync('DELETE FROM accounts');
    await db.runAsync('DELETE FROM ledgers');

    for (const l of parsed.ledgers!) {
      await db.runAsync(
        `INSERT INTO ledgers (id, name, icon, color, currency, monthly_budget_cents, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          l.id,
          l.name,
          l.icon,
          l.color,
          l.currency,
          l.monthlyBudgetCents,
          l.sortOrder,
          l.createdAt,
          l.updatedAt,
        ],
      );
    }

    for (const a of parsed.accounts!) {
      await db.runAsync(
        `INSERT INTO accounts (id, name, type, icon, color, initial_balance_cents, credit_limit_cents, include_in_net_worth, note, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          a.id,
          a.name,
          a.type,
          a.icon,
          a.color,
          a.initialBalanceCents,
          a.creditLimitCents,
          a.includeInNetWorth ? 1 : 0,
          a.note ?? '',
          a.sortOrder,
          a.createdAt,
          a.updatedAt,
        ],
      );
    }

    for (const c of parsed.categories!) {
      await db.runAsync(
        `INSERT INTO categories (id, name, type, icon, color, is_default, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [c.id, c.name, c.type, c.icon, c.color, c.isDefault ? 1 : 0, c.sortOrder, c.createdAt],
      );
    }

    for (const tx of parsed.transactions!) {
      await db.runAsync(
        `INSERT INTO transactions (
           id, ledger_id, type, amount_cents, category_id, account_id, to_account_id,
           occurred_at, note, merchant, source, ai_confidence, sync_status, deleted_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.ledgerId,
          tx.type,
          tx.amountCents,
          tx.categoryId,
          tx.accountId,
          tx.toAccountId,
          tx.occurredAt,
          tx.note ?? '',
          tx.merchant ?? '',
          tx.source ?? 'manual',
          tx.aiConfidence ?? null,
          tx.syncStatus ?? 'local',
          tx.deletedAt ?? null,
          tx.createdAt,
          tx.updatedAt,
        ],
      );
    }

    for (const b of parsed.budgets ?? []) {
      await db.runAsync(
        `INSERT INTO budgets (id, ledger_id, category_id, month, amount_cents, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [b.id, b.ledgerId, b.categoryId, b.month, b.amountCents, b.createdAt, b.updatedAt],
      );
    }

    if (parsed.settings?.activeLedgerId) {
      await db.runAsync(
        `INSERT INTO app_settings (key, value) VALUES ('activeLedgerId', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [parsed.settings.activeLedgerId],
      );
    }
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
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', 'text/plain'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled || !picked.assets?.[0]?.uri) return null;

  const file = new File(picked.assets[0].uri);
  const csvText = await file.text();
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
  const db = await getDatabase();
  await db.runAsync('DELETE FROM transactions');
}
