import { createDefaultAccounts, createDefaultCategories } from '@/src/constants/defaults';
import { Transaction } from '@/src/types/models';
import { exportTransactionsToCsv, importTransactionsFromCsv } from '@/src/utils/csv';

const now = '2026-12-08T12:00:00';
const categories = createDefaultCategories(now);
const accounts = createDefaultAccounts(now);

describe('CSV export & import', () => {
  test('exports UTF-8 BOM CSV with escaped quotes and round-trips cleanly', () => {
    const txs: Transaction[] = [
      {
        id: 'tx_1',
        ledgerId: 'ledger_default',
        type: 'expense',
        amountCents: 3850,
        categoryId: 'cat_exp_food',
        accountId: 'acc_wechat',
        toAccountId: null,
        occurredAt: '2026-12-08T12:30:00',
        note: '午餐, "加鸡腿"',
        merchant: '老乡鸡',
        source: 'manual',
        aiConfidence: null,
        syncStatus: 'local',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tx_2',
        ledgerId: 'ledger_default',
        type: 'transfer',
        amountCents: 50000,
        categoryId: null,
        accountId: 'acc_bank',
        toAccountId: 'acc_alipay',
        occurredAt: '2026-12-08T15:00:00',
        note: '充值',
        merchant: '',
        source: 'manual',
        aiConfidence: null,
        syncStatus: 'local',
        deletedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const accMap = Object.fromEntries(accounts.map((a) => [a.id, a]));
    const csv = exportTransactionsToCsv(txs, catMap, accMap);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"午餐, ""加鸡腿"""');

    const imported = importTransactionsFromCsv(csv, 'ledger_default', categories, accounts);
    expect(imported.skippedCount).toBe(0);
    expect(imported.transactions).toHaveLength(2);
    expect(imported.transactions[0].amountCents).toBe(3850);
    expect(imported.transactions[0].note).toBe('午餐, "加鸡腿"');
    expect(imported.transactions[0].categoryId).toBe('cat_exp_food');
    expect(imported.transactions[1].type).toBe('transfer');
    expect(imported.transactions[1].toAccountId).toBe('acc_alipay');
  });
});
