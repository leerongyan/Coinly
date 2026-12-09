import { getDatabase } from '@/src/db/database';
import {
  Account,
  AccountWithBalance,
  AIProviderProfile,
  AppSettings,
  Budget,
  Category,
  Ledger,
  OcrSettings,
  ThemePreference,
  Transaction,
  TransactionFilter,
} from '@/src/types/models';
import { computeAccountsWithBalances } from '@/src/utils/financeCalc';
import { toLocalDateTimeString } from '@/src/utils/date';

interface LedgerRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  currency: string;
  monthly_budget_cents: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface AccountRow {
  id: string;
  name: string;
  type: Account['type'];
  icon: string;
  color: string;
  initial_balance_cents: number;
  credit_limit_cents: number;
  include_in_net_worth: number;
  note: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface CategoryRow {
  id: string;
  name: string;
  type: Category['type'];
  icon: string;
  color: string;
  is_default: number;
  sort_order: number;
  created_at: string;
}

interface TransactionRow {
  id: string;
  ledger_id: string;
  type: Transaction['type'];
  amount_cents: number;
  category_id: string | null;
  account_id: string;
  to_account_id: string | null;
  occurred_at: string;
  note: string;
  merchant: string;
  source: Transaction['source'];
  ai_confidence: number | null;
  sync_status: Transaction['syncStatus'];
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

interface BudgetRow {
  id: string;
  ledger_id: string;
  category_id: string | null;
  month: string;
  amount_cents: number;
  created_at: string;
  updated_at: string;
}

interface AIProfileRow {
  id: string;
  name: string;
  provider_key: string;
  base_url: string;
  model: string;
  supports_vision: number;
  custom_prompt_suffix: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

function mapLedger(r: LedgerRow): Ledger {
  return {
    id: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    currency: r.currency,
    monthlyBudgetCents: r.monthly_budget_cents,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapAccount(r: AccountRow): Account {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    icon: r.icon,
    color: r.color,
    initialBalanceCents: r.initial_balance_cents,
    creditLimitCents: r.credit_limit_cents,
    includeInNetWorth: r.include_in_net_worth === 1,
    note: r.note,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapCategory(r: CategoryRow): Category {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    icon: r.icon,
    color: r.color,
    isDefault: r.is_default === 1,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
  };
}

function mapTransaction(r: TransactionRow): Transaction {
  return {
    id: r.id,
    ledgerId: r.ledger_id,
    type: r.type,
    amountCents: r.amount_cents,
    categoryId: r.category_id,
    accountId: r.account_id,
    toAccountId: r.to_account_id,
    occurredAt: r.occurred_at,
    note: r.note,
    merchant: r.merchant,
    source: r.source,
    aiConfidence: r.ai_confidence,
    syncStatus: r.sync_status,
    deletedAt: r.deleted_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapBudget(r: BudgetRow): Budget {
  return {
    id: r.id,
    ledgerId: r.ledger_id,
    categoryId: r.category_id,
    month: r.month,
    amountCents: r.amount_cents,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapAIProfile(r: AIProfileRow): AIProviderProfile {
  return {
    id: r.id,
    name: r.name,
    providerKey: r.provider_key,
    baseUrl: r.base_url,
    model: r.model,
    supportsVision: r.supports_vision === 1,
    customPromptSuffix: r.custom_prompt_suffix,
    isActive: r.is_active === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ---------- Ledgers ----------

export async function listLedgers(): Promise<Ledger[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<LedgerRow>(
    'SELECT * FROM ledgers ORDER BY sort_order ASC, created_at ASC',
  );
  return rows.map(mapLedger);
}

export async function upsertLedger(ledger: Ledger): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO ledgers (id, name, icon, color, currency, monthly_budget_cents, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       icon = excluded.icon,
       color = excluded.color,
       currency = excluded.currency,
       monthly_budget_cents = excluded.monthly_budget_cents,
       sort_order = excluded.sort_order,
       updated_at = excluded.updated_at`,
    [
      ledger.id,
      ledger.name,
      ledger.icon,
      ledger.color,
      ledger.currency,
      ledger.monthlyBudgetCents,
      ledger.sortOrder,
      ledger.createdAt,
      ledger.updatedAt,
    ],
  );
}

export async function deleteLedger(ledgerId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM ledgers WHERE id = ?', [ledgerId]);
}

// ---------- Accounts ----------

export async function listAccounts(): Promise<Account[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AccountRow>(
    'SELECT * FROM accounts ORDER BY sort_order ASC, created_at ASC',
  );
  return rows.map(mapAccount);
}

export async function listAccountsWithBalances(): Promise<AccountWithBalance[]> {
  const [accounts, txs] = await Promise.all([listAccounts(), listAllActiveTransactions()]);
  return computeAccountsWithBalances(accounts, txs);
}

export async function upsertAccount(account: Account): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO accounts (id, name, type, icon, color, initial_balance_cents, credit_limit_cents, include_in_net_worth, note, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       type = excluded.type,
       icon = excluded.icon,
       color = excluded.color,
       initial_balance_cents = excluded.initial_balance_cents,
       credit_limit_cents = excluded.credit_limit_cents,
       include_in_net_worth = excluded.include_in_net_worth,
       note = excluded.note,
       sort_order = excluded.sort_order,
       updated_at = excluded.updated_at`,
    [
      account.id,
      account.name,
      account.type,
      account.icon,
      account.color,
      account.initialBalanceCents,
      account.creditLimitCents,
      account.includeInNetWorth ? 1 : 0,
      account.note,
      account.sortOrder,
      account.createdAt,
      account.updatedAt,
    ],
  );
}

export async function deleteAccount(accountId: string): Promise<void> {
  const db = await getDatabase();
  const usedRow = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM transactions WHERE (account_id = ? OR to_account_id = ?) AND deleted_at IS NULL',
    [accountId, accountId],
  );
  if (usedRow && usedRow.cnt > 0) {
    throw new Error('该账户下仍有账单记录，请先清理或迁移相关账单后再删除。');
  }
  await db.runAsync('DELETE FROM accounts WHERE id = ?', [accountId]);
}

// ---------- Categories ----------

export async function listCategories(): Promise<Category[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<CategoryRow>(
    'SELECT * FROM categories ORDER BY type ASC, sort_order ASC, created_at ASC',
  );
  return rows.map(mapCategory);
}

export async function upsertCategory(category: Category): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO categories (id, name, type, icon, color, is_default, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       type = excluded.type,
       icon = excluded.icon,
       color = excluded.color,
       sort_order = excluded.sort_order`,
    [
      category.id,
      category.name,
      category.type,
      category.icon,
      category.color,
      category.isDefault ? 1 : 0,
      category.sortOrder,
      category.createdAt,
    ],
  );
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE transactions SET category_id = NULL WHERE category_id = ?', [
      categoryId,
    ]);
    await db.runAsync('DELETE FROM budgets WHERE category_id = ?', [categoryId]);
    await db.runAsync('DELETE FROM categories WHERE id = ?', [categoryId]);
  });
}

// ---------- Transactions ----------

export async function listAllActiveTransactions(): Promise<Transaction[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions WHERE deleted_at IS NULL ORDER BY occurred_at DESC, created_at DESC',
  );
  return rows.map(mapTransaction);
}

export async function queryTransactions(filter: TransactionFilter = {}): Promise<Transaction[]> {
  const db = await getDatabase();
  const clauses: string[] = ['deleted_at IS NULL'];
  const params: (string | number)[] = [];

  if (filter.ledgerId) {
    clauses.push('ledger_id = ?');
    params.push(filter.ledgerId);
  }
  if (filter.startDate) {
    clauses.push('occurred_at >= ?');
    params.push(filter.startDate);
  }
  if (filter.endDate) {
    clauses.push('occurred_at <= ?');
    params.push(filter.endDate);
  }
  if (filter.type) {
    clauses.push('type = ?');
    params.push(filter.type);
  }
  if (filter.categoryId) {
    clauses.push('category_id = ?');
    params.push(filter.categoryId);
  }
  if (filter.accountId) {
    clauses.push('(account_id = ? OR to_account_id = ?)');
    params.push(filter.accountId, filter.accountId);
  }
  if (filter.keyword && filter.keyword.trim()) {
    const kw = `%${filter.keyword.trim()}%`;
    clauses.push('(note LIKE ? OR merchant LIKE ?)');
    params.push(kw, kw);
  }

  let sql = `SELECT * FROM transactions WHERE ${clauses.join(' AND ')} ORDER BY occurred_at DESC, created_at DESC`;
  if (filter.limit && filter.limit > 0) {
    sql += ` LIMIT ${Math.floor(filter.limit)}`;
  }

  const rows = await db.getAllAsync<TransactionRow>(sql, params);
  return rows.map(mapTransaction);
}

export async function getTransactionById(id: string): Promise<Transaction | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<TransactionRow>(
    'SELECT * FROM transactions WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return row ? mapTransaction(row) : null;
}

export async function upsertTransaction(tx: Transaction): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO transactions (
       id, ledger_id, type, amount_cents, category_id, account_id, to_account_id,
       occurred_at, note, merchant, source, ai_confidence, sync_status, deleted_at, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       ledger_id = excluded.ledger_id,
       type = excluded.type,
       amount_cents = excluded.amount_cents,
       category_id = excluded.category_id,
       account_id = excluded.account_id,
       to_account_id = excluded.to_account_id,
       occurred_at = excluded.occurred_at,
       note = excluded.note,
       merchant = excluded.merchant,
       source = excluded.source,
       ai_confidence = excluded.ai_confidence,
       sync_status = excluded.sync_status,
       deleted_at = excluded.deleted_at,
       updated_at = excluded.updated_at`,
    [
      tx.id,
      tx.ledgerId,
      tx.type,
      tx.amountCents,
      tx.categoryId,
      tx.accountId,
      tx.toAccountId,
      tx.occurredAt,
      tx.note,
      tx.merchant,
      tx.source,
      tx.aiConfidence,
      tx.syncStatus,
      tx.deletedAt,
      tx.createdAt,
      tx.updatedAt,
    ],
  );
}

export async function batchInsertTransactions(txs: Transaction[]): Promise<void> {
  if (txs.length === 0) return;
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const tx of txs) {
      await db.runAsync(
        `INSERT OR REPLACE INTO transactions (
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
          tx.note,
          tx.merchant,
          tx.source,
          tx.aiConfidence,
          tx.syncStatus,
          tx.deletedAt,
          tx.createdAt,
          tx.updatedAt,
        ],
      );
    }
  });
}

export async function softDeleteTransaction(id: string): Promise<void> {
  const db = await getDatabase();
  const now = toLocalDateTimeString();
  await db.runAsync(
    'UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?',
    [now, now, id],
  );
}

// ---------- Budgets ----------

export async function listBudgets(ledgerId?: string): Promise<Budget[]> {
  const db = await getDatabase();
  if (ledgerId) {
    const rows = await db.getAllAsync<BudgetRow>(
      'SELECT * FROM budgets WHERE ledger_id = ?',
      [ledgerId],
    );
    return rows.map(mapBudget);
  }
  const rows = await db.getAllAsync<BudgetRow>('SELECT * FROM budgets');
  return rows.map(mapBudget);
}

export async function upsertBudget(budget: Budget): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO budgets (id, ledger_id, category_id, month, amount_cents, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       amount_cents = excluded.amount_cents,
       updated_at = excluded.updated_at`,
    [
      budget.id,
      budget.ledgerId,
      budget.categoryId,
      budget.month,
      budget.amountCents,
      budget.createdAt,
      budget.updatedAt,
    ],
  );
}

export async function deleteBudget(budgetId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM budgets WHERE id = ?', [budgetId]);
}

// ---------- AI Profiles & Settings ----------

export async function listAIProfiles(): Promise<AIProviderProfile[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AIProfileRow>(
    'SELECT * FROM ai_profiles ORDER BY created_at ASC',
  );
  return rows.map(mapAIProfile);
}

export async function upsertAIProfile(profile: AIProviderProfile): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    if (profile.isActive) {
      await db.runAsync('UPDATE ai_profiles SET is_active = 0');
    }
    await db.runAsync(
      `INSERT INTO ai_profiles (
         id, name, provider_key, base_url, model, supports_vision, custom_prompt_suffix, is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         provider_key = excluded.provider_key,
         base_url = excluded.base_url,
         model = excluded.model,
         supports_vision = excluded.supports_vision,
         custom_prompt_suffix = excluded.custom_prompt_suffix,
         is_active = excluded.is_active,
         updated_at = excluded.updated_at`,
      [
        profile.id,
        profile.name,
        profile.providerKey,
        profile.baseUrl,
        profile.model,
        profile.supportsVision ? 1 : 0,
        profile.customPromptSuffix ?? '',
        profile.isActive ? 1 : 0,
        profile.createdAt,
        profile.updatedAt,
      ],
    );
  });
}

export async function setActiveAIProfile(profileId: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE ai_profiles SET is_active = 0');
    await db.runAsync('UPDATE ai_profiles SET is_active = 1 WHERE id = ?', [profileId]);
  });
}

export async function deleteAIProfile(profileId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM ai_profiles WHERE id = ?', [profileId]);
}

export async function loadAppSettings(): Promise<AppSettings> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM app_settings',
  );
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  let ocrSettings: OcrSettings = { mode: 'none', endpointUrl: '', visionProfileId: null };
  if (map.ocrSettings) {
    try {
      const parsed = JSON.parse(map.ocrSettings) as Partial<OcrSettings>;
      ocrSettings = {
        mode: parsed.mode ?? 'none',
        endpointUrl: parsed.endpointUrl ?? '',
        visionProfileId: parsed.visionProfileId ?? null,
      };
    } catch {
      // keep default
    }
  }

  return {
    activeLedgerId: map.activeLedgerId || 'ledger_default',
    themePreference: (map.themePreference as ThemePreference) || 'system',
    hideAssets: map.hideAssets === '1',
    shortcutAutoSave: map.shortcutAutoSave === '1',
    ocrSettings,
  };
}

export async function saveSetting(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}
