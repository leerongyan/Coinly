export type TransactionType = 'expense' | 'income' | 'transfer';

export type AccountType = 'cash' | 'bank' | 'alipay' | 'wechat' | 'credit' | 'investment' | 'other';

export type SyncStatus = 'local' | 'synced' | 'pending';

export type ThemePreference = 'system' | 'light' | 'dark';

export type TransactionSource = 'manual' | 'ai_image' | 'ai_text' | 'shortcut' | 'csv_import';

export interface Ledger {
  id: string;
  name: string;
  icon: string;
  color: string;
  currency: string;
  monthlyBudgetCents: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  icon: string;
  color: string;
  initialBalanceCents: number;
  creditLimitCents: number;
  includeInNetWorth: boolean;
  note: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AccountWithBalance extends Account {
  balanceCents: number;
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Transaction {
  id: string;
  ledgerId: string;
  type: TransactionType;
  amountCents: number;
  categoryId: string | null;
  accountId: string;
  toAccountId: string | null;
  occurredAt: string;
  note: string;
  merchant: string;
  source: TransactionSource;
  aiConfidence: number | null;
  syncStatus: SyncStatus;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionFilter {
  ledgerId?: string;
  startDate?: string;
  endDate?: string;
  type?: TransactionType;
  categoryId?: string;
  accountId?: string;
  keyword?: string;
  limit?: number;
}

export interface Budget {
  id: string;
  ledgerId: string;
  categoryId: string | null; // null = ledger total budget
  month: string; // 'YYYY-MM' or 'default' for recurring monthly budget
  amountCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface AIProviderProfile {
  id: string;
  name: string;
  providerKey: string;
  baseUrl: string;
  model: string;
  supportsVision: boolean;
  customPromptSuffix?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type OcrFallbackMode = 'none' | 'ocr_space' | 'custom_ocr' | 'vision_profile';

export interface OcrSettings {
  mode: OcrFallbackMode;
  endpointUrl: string;
  visionProfileId: string | null;
}

export interface AppSettings {
  activeLedgerId: string;
  themePreference: ThemePreference;
  hideAssets: boolean;
  shortcutAutoSave: boolean;
  ocrSettings: OcrSettings;
}

export interface ParsedTransactionDraft {
  tempId: string;
  type: TransactionType;
  amountCents: number;
  categoryId: string | null;
  categoryName: string;
  accountId: string;
  accountName: string;
  toAccountId: string | null;
  toAccountName: string | null;
  occurredAt: string;
  merchant: string;
  note: string;
  confidence: number;
  rawText?: string;
  possibleDuplicate?: boolean;
  selected: boolean;
}

export interface CoinlyBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  appName: 'Coinly';
  ledgers: Ledger[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  aiProfilesMeta: Omit<AIProviderProfile, 'isActive'>[];
  settings: {
    activeLedgerId: string;
    themePreference: ThemePreference;
    hideAssets: boolean;
    shortcutAutoSave: boolean;
  };
}
