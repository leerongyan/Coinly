import { createWebStoreEngine, StorageAdapter } from '@/src/db/webStoreEngine';
import { Transaction } from '@/src/types/models';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('webStoreEngine persistence', () => {
  test('seeds defaults on first boot and persists across engine reloads', () => {
    const storage = createMemoryStorage();
    const engine1 = createWebStoreEngine(storage);

    expect(engine1.listLedgers()).toHaveLength(1);
    expect(engine1.listAccounts().length).toBeGreaterThanOrEqual(5);
    expect(engine1.listCategories().length).toBeGreaterThanOrEqual(20);
    expect(engine1.listAIProfiles()[0].model).toBe('deepseek-flash');

    const tx: Transaction = {
      id: 'tx_web_1',
      ledgerId: 'ledger_default',
      type: 'expense',
      amountCents: 3550,
      categoryId: 'cat_exp_food',
      accountId: 'acc_wechat',
      toAccountId: null,
      occurredAt: '2026-12-09T12:30:00',
      note: '午饭',
      merchant: '老乡鸡',
      source: 'ai_image',
      aiConfidence: 0.96,
      syncStatus: 'local',
      deletedAt: null,
      createdAt: '2026-12-09T12:30:00',
      updatedAt: '2026-12-09T12:30:00',
    };

    engine1.upsertTransaction(tx);

    // Simulate closing and reopening the iPhone PWA with the same localStorage
    const engine2 = createWebStoreEngine(storage);
    const loadedTxs = engine2.listAllActiveTransactions();
    expect(loadedTxs).toHaveLength(1);
    expect(loadedTxs[0].amountCents).toBe(3550);

    const balances = engine2.listAccountsWithBalances();
    const wechat = balances.find((a) => a.id === 'acc_wechat')!;
    expect(wechat.balanceCents).toBe(-3550);
  });

  test('prevents deleting account with active transactions and supports soft delete', () => {
    const storage = createMemoryStorage();
    const engine = createWebStoreEngine(storage);

    engine.upsertTransaction({
      id: 'tx_web_2',
      ledgerId: 'ledger_default',
      type: 'income',
      amountCents: 10000,
      categoryId: 'cat_inc_salary',
      accountId: 'acc_bank',
      toAccountId: null,
      occurredAt: '2026-12-09T09:00:00',
      note: '奖金',
      merchant: '',
      source: 'manual',
      aiConfidence: null,
      syncStatus: 'local',
      deletedAt: null,
      createdAt: '2026-12-09T09:00:00',
      updatedAt: '2026-12-09T09:00:00',
    });

    expect(() => engine.deleteAccount('acc_bank')).toThrow();
    engine.softDeleteTransaction('tx_web_2');
    expect(engine.listAllActiveTransactions()).toHaveLength(0);
    expect(() => engine.deleteAccount('acc_bank')).not.toThrow();
  });
});
