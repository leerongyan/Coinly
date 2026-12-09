import { webStoreEngine } from '@/src/db/webStoreEngine';
import {
  AIProviderProfile,
  Account,
  AccountWithBalance,
  AppSettings,
  Budget,
  Category,
  Ledger,
  Transaction,
  TransactionFilter,
} from '@/src/types/models';

export async function listLedgers(): Promise<Ledger[]> {
  return webStoreEngine.listLedgers();
}

export async function upsertLedger(ledger: Ledger): Promise<void> {
  webStoreEngine.upsertLedger(ledger);
}

export async function deleteLedger(ledgerId: string): Promise<void> {
  webStoreEngine.deleteLedger(ledgerId);
}

export async function listAccounts(): Promise<Account[]> {
  return webStoreEngine.listAccounts();
}

export async function listAccountsWithBalances(): Promise<AccountWithBalance[]> {
  return webStoreEngine.listAccountsWithBalances();
}

export async function upsertAccount(account: Account): Promise<void> {
  webStoreEngine.upsertAccount(account);
}

export async function deleteAccount(accountId: string): Promise<void> {
  webStoreEngine.deleteAccount(accountId);
}

export async function listCategories(): Promise<Category[]> {
  return webStoreEngine.listCategories();
}

export async function upsertCategory(category: Category): Promise<void> {
  webStoreEngine.upsertCategory(category);
}

export async function deleteCategory(categoryId: string): Promise<void> {
  webStoreEngine.deleteCategory(categoryId);
}

export async function listAllActiveTransactions(): Promise<Transaction[]> {
  return webStoreEngine.listAllActiveTransactions();
}

export async function queryTransactions(filter: TransactionFilter = {}): Promise<Transaction[]> {
  return webStoreEngine.queryTransactions(filter);
}

export async function getTransactionById(id: string): Promise<Transaction | null> {
  return webStoreEngine.getTransactionById(id);
}

export async function upsertTransaction(tx: Transaction): Promise<void> {
  webStoreEngine.upsertTransaction(tx);
}

export async function batchInsertTransactions(txs: Transaction[]): Promise<void> {
  webStoreEngine.batchInsertTransactions(txs);
}

export async function softDeleteTransaction(id: string): Promise<void> {
  webStoreEngine.softDeleteTransaction(id);
}

export async function listBudgets(ledgerId?: string): Promise<Budget[]> {
  return webStoreEngine.listBudgets(ledgerId);
}

export async function upsertBudget(budget: Budget): Promise<void> {
  webStoreEngine.upsertBudget(budget);
}

export async function deleteBudget(budgetId: string): Promise<void> {
  webStoreEngine.deleteBudget(budgetId);
}

export async function listAIProfiles(): Promise<AIProviderProfile[]> {
  return webStoreEngine.listAIProfiles();
}

export async function upsertAIProfile(profile: AIProviderProfile): Promise<void> {
  webStoreEngine.upsertAIProfile(profile);
}

export async function setActiveAIProfile(profileId: string): Promise<void> {
  webStoreEngine.setActiveAIProfile(profileId);
}

export async function deleteAIProfile(profileId: string): Promise<void> {
  webStoreEngine.deleteAIProfile(profileId);
}

export async function loadAppSettings(): Promise<AppSettings> {
  return webStoreEngine.loadAppSettings();
}

export async function saveSetting(key: string, value: string): Promise<void> {
  webStoreEngine.saveSetting(key, value);
}
