import { createDefaultAccounts } from '@/src/constants/defaults';
import { Transaction } from '@/src/types/models';
import {
  computeAccountsWithBalances,
  computeBudgetUsage,
  computeNetWorthSummary,
  computePeriodSummary,
} from '@/src/utils/financeCalc';

const now = '2026-12-08T12:00:00';

describe('finance calculations', () => {
  test('computes multi-account balances and net worth accurately', () => {
    const accounts = createDefaultAccounts(now).map((a) =>
      a.id === 'acc_bank' ? { ...a, initialBalanceCents: 100000 } : a,
    );

    const txs: Transaction[] = [
      {
        id: 't1',
        ledgerId: 'ledger_default',
        type: 'income',
        amountCents: 500000,
        categoryId: 'cat_inc_salary',
        accountId: 'acc_bank',
        toAccountId: null,
        occurredAt: now,
        note: '',
        merchant: '',
        source: 'manual',
        aiConfidence: null,
        syncStatus: 'local',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 't2',
        ledgerId: 'ledger_default',
        type: 'transfer',
        amountCents: 200000,
        categoryId: null,
        accountId: 'acc_bank',
        toAccountId: 'acc_wechat',
        occurredAt: now,
        note: '',
        merchant: '',
        source: 'manual',
        aiConfidence: null,
        syncStatus: 'local',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 't3',
        ledgerId: 'ledger_default',
        type: 'expense',
        amountCents: 50000,
        categoryId: 'cat_exp_shopping',
        accountId: 'acc_credit',
        toAccountId: null,
        occurredAt: now,
        note: '',
        merchant: '',
        source: 'manual',
        aiConfidence: null,
        syncStatus: 'local',
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 't4_deleted',
        ledgerId: 'ledger_default',
        type: 'expense',
        amountCents: 99999,
        categoryId: 'cat_exp_food',
        accountId: 'acc_wechat',
        toAccountId: null,
        occurredAt: now,
        note: '',
        merchant: '',
        source: 'manual',
        aiConfidence: null,
        syncStatus: 'local',
        deletedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const withBalances = computeAccountsWithBalances(accounts, txs);
    const bank = withBalances.find((a) => a.id === 'acc_bank')!;
    const wechat = withBalances.find((a) => a.id === 'acc_wechat')!;
    const credit = withBalances.find((a) => a.id === 'acc_credit')!;

    expect(bank.balanceCents).toBe(400000); // 1000 + 5000 - 2000 = 4000元
    expect(wechat.balanceCents).toBe(200000); // 2000元 (t4 deleted ignored)
    expect(credit.balanceCents).toBe(-50000); // -500元

    const nw = computeNetWorthSummary(withBalances);
    expect(nw.totalAssetsCents).toBe(600000);
    expect(nw.totalLiabilitiesCents).toBe(50000);
    expect(nw.netWorthCents).toBe(550000);

    const period = computePeriodSummary(txs);
    expect(period.incomeCents).toBe(500000);
    expect(period.expenseCents).toBe(50000);
    expect(period.balanceCents).toBe(450000);
  });

  test('computes budget usage and overspend flag', () => {
    const ok = computeBudgetUsage(150000, 300000);
    expect(ok.remainingCents).toBe(150000);
    expect(ok.ratio).toBe(0.5);
    expect(ok.isOverBudget).toBe(false);

    const over = computeBudgetUsage(350000, 300000);
    expect(over.remainingCents).toBe(-50000);
    expect(over.isOverBudget).toBe(true);
  });
});
