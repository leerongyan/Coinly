import { Account, AccountWithBalance, Transaction } from '@/src/types/models';

export function computeAccountsWithBalances(
  accounts: Account[],
  transactions: Transaction[],
): AccountWithBalance[] {
  const deltaMap: Record<string, number> = {};
  for (const acc of accounts) {
    deltaMap[acc.id] = acc.initialBalanceCents;
  }

  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    if (tx.type === 'income') {
      deltaMap[tx.accountId] = (deltaMap[tx.accountId] ?? 0) + tx.amountCents;
    } else if (tx.type === 'expense') {
      deltaMap[tx.accountId] = (deltaMap[tx.accountId] ?? 0) - tx.amountCents;
    } else if (tx.type === 'transfer') {
      deltaMap[tx.accountId] = (deltaMap[tx.accountId] ?? 0) - tx.amountCents;
      if (tx.toAccountId) {
        deltaMap[tx.toAccountId] = (deltaMap[tx.toAccountId] ?? 0) + tx.amountCents;
      }
    }
  }

  return accounts.map((acc) => ({
    ...acc,
    balanceCents: deltaMap[acc.id] ?? acc.initialBalanceCents,
  }));
}

export interface NetWorthSummary {
  totalAssetsCents: number;
  totalLiabilitiesCents: number;
  netWorthCents: number;
}

export function computeNetWorthSummary(accounts: AccountWithBalance[]): NetWorthSummary {
  let totalAssetsCents = 0;
  let totalLiabilitiesCents = 0;

  for (const acc of accounts) {
    if (!acc.includeInNetWorth) continue;
    if (acc.balanceCents >= 0) {
      totalAssetsCents += acc.balanceCents;
    } else {
      totalLiabilitiesCents += Math.abs(acc.balanceCents);
    }
  }

  return {
    totalAssetsCents,
    totalLiabilitiesCents,
    netWorthCents: totalAssetsCents - totalLiabilitiesCents,
  };
}

export interface PeriodSummary {
  expenseCents: number;
  incomeCents: number;
  balanceCents: number;
}

export function computePeriodSummary(transactions: Transaction[]): PeriodSummary {
  let expenseCents = 0;
  let incomeCents = 0;
  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    if (tx.type === 'expense') expenseCents += tx.amountCents;
    else if (tx.type === 'income') incomeCents += tx.amountCents;
  }
  return {
    expenseCents,
    incomeCents,
    balanceCents: incomeCents - expenseCents,
  };
}

export function computeBudgetUsage(spentCents: number, budgetCents: number): {
  remainingCents: number;
  ratio: number;
  isOverBudget: boolean;
} {
  if (budgetCents <= 0) {
    return { remainingCents: 0, ratio: 0, isOverBudget: false };
  }
  const remainingCents = budgetCents - spentCents;
  return {
    remainingCents,
    ratio: spentCents / budgetCents,
    isOverBudget: spentCents > budgetCents,
  };
}
