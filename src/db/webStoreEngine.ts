import {
  createDefaultAccounts,
  createDefaultCategories,
  createDefaultLedgers,
} from '@/src/constants/defaults';
import {
  AIProviderProfile,
  Account,
  AccountWithBalance,
  AppSettings,
  Budget,
  Category,
  Ledger,
  OcrSettings,
  ThemePreference,
  Transaction,
  TransactionFilter,
} from '@/src/types/models';
import { toLocalDateTimeString } from '@/src/utils/date';
import { computeAccountsWithBalances } from '@/src/utils/financeCalc';

export const WEB_DB_STORAGE_KEY = 'coinly_web_db_v1';

export interface StorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface WebDatabaseState {
  schemaVersion: number;
  ledgers: Ledger[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  aiProfiles: AIProviderProfile[];
  settingsMap: Record<string, string>;
}

const inMemoryFallback = new Map<string, string>();

const defaultStorageAdapter: StorageAdapter = {
  getItem: (key) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignore storage access errors
    }
    return inMemoryFallback.get(key) ?? null;
  },
  setItem: (key, value) => {
    inMemoryFallback.set(key, value);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // ignore quota/private mode errors
    }
  },
};

export function createInitialWebDbState(now: string = toLocalDateTimeString()): WebDatabaseState {
  return {
    schemaVersion: 1,
    ledgers: createDefaultLedgers(now),
    accounts: createDefaultAccounts(now),
    categories: createDefaultCategories(now),
    transactions: [],
    budgets: [],
    aiProfiles: [
      {
        id: 'ai_deepseek_flash',
        name: 'DeepSeek Flash（视觉识图）',
        providerKey: 'deepseek_flash',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-flash',
        supportsVision: true,
        customPromptSuffix: '',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    settingsMap: {
      activeLedgerId: 'ledger_default',
      themePreference: 'system',
      hideAssets: '0',
      shortcutAutoSave: '0',
      ocrSettings: JSON.stringify({
        mode: 'none',
        endpointUrl: '',
        visionProfileId: null,
      }),
    },
  };
}

export function createWebStoreEngine(storage: StorageAdapter = defaultStorageAdapter) {
  function readState(): WebDatabaseState {
    const raw = storage.getItem(WEB_DB_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<WebDatabaseState>;
        if (
          Array.isArray(parsed.ledgers) &&
          parsed.ledgers.length > 0 &&
          Array.isArray(parsed.accounts) &&
          Array.isArray(parsed.categories)
        ) {
          const fallback = createInitialWebDbState();
          return {
            schemaVersion: parsed.schemaVersion ?? 1,
            ledgers: parsed.ledgers,
            accounts: parsed.accounts,
            categories: parsed.categories,
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
            budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
            aiProfiles:
              Array.isArray(parsed.aiProfiles) && parsed.aiProfiles.length > 0
                ? parsed.aiProfiles
                : fallback.aiProfiles,
            settingsMap: { ...fallback.settingsMap, ...(parsed.settingsMap ?? {}) },
          };
        }
      } catch {
        // re-seed corrupted payload
      }
    }
    const fresh = createInitialWebDbState();
    storage.setItem(WEB_DB_STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  function writeState(state: WebDatabaseState): void {
    storage.setItem(WEB_DB_STORAGE_KEY, JSON.stringify(state));
  }

  return {
    getState: readState,
    replaceFullState: (next: WebDatabaseState) => writeState(next),

    listLedgers: (): Ledger[] => {
      return [...readState().ledgers].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt),
      );
    },

    upsertLedger: (ledger: Ledger): void => {
      const state = readState();
      const idx = state.ledgers.findIndex((l) => l.id === ledger.id);
      if (idx >= 0) state.ledgers[idx] = ledger;
      else state.ledgers.push(ledger);
      writeState(state);
    },

    deleteLedger: (ledgerId: string): void => {
      const state = readState();
      state.ledgers = state.ledgers.filter((l) => l.id !== ledgerId);
      state.transactions = state.transactions.filter((t) => t.ledgerId !== ledgerId);
      state.budgets = state.budgets.filter((b) => b.ledgerId !== ledgerId);
      writeState(state);
    },

    listAccounts: (): Account[] => {
      return [...readState().accounts].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt),
      );
    },

    listAccountsWithBalances: (): AccountWithBalance[] => {
      const state = readState();
      const sorted = [...state.accounts].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt),
      );
      const activeTxs = state.transactions.filter((t) => !t.deletedAt);
      return computeAccountsWithBalances(sorted, activeTxs);
    },

    upsertAccount: (account: Account): void => {
      const state = readState();
      const idx = state.accounts.findIndex((a) => a.id === account.id);
      if (idx >= 0) state.accounts[idx] = account;
      else state.accounts.push(account);
      writeState(state);
    },

    deleteAccount: (accountId: string): void => {
      const state = readState();
      const hasTx = state.transactions.some(
        (t) => !t.deletedAt && (t.accountId === accountId || t.toAccountId === accountId),
      );
      if (hasTx) {
        throw new Error('该账户下仍有账单记录，请先清理或迁移相关账单后再删除。');
      }
      state.accounts = state.accounts.filter((a) => a.id !== accountId);
      writeState(state);
    },

    listCategories: (): Category[] => {
      return [...readState().categories].sort(
        (a, b) =>
          a.type.localeCompare(b.type) ||
          a.sortOrder - b.sortOrder ||
          a.createdAt.localeCompare(b.createdAt),
      );
    },

    upsertCategory: (category: Category): void => {
      const state = readState();
      const idx = state.categories.findIndex((c) => c.id === category.id);
      if (idx >= 0) state.categories[idx] = category;
      else state.categories.push(category);
      writeState(state);
    },

    deleteCategory: (categoryId: string): void => {
      const state = readState();
      state.transactions = state.transactions.map((t) =>
        t.categoryId === categoryId ? { ...t, categoryId: null } : t,
      );
      state.budgets = state.budgets.filter((b) => b.categoryId !== categoryId);
      state.categories = state.categories.filter((c) => c.id !== categoryId);
      writeState(state);
    },

    listAllActiveTransactions: (): Transaction[] => {
      return readState()
        .transactions.filter((t) => !t.deletedAt)
        .sort(
          (a, b) =>
            b.occurredAt.localeCompare(a.occurredAt) ||
            b.createdAt.localeCompare(a.createdAt),
        );
    },

    queryTransactions: (filter: TransactionFilter = {}): Transaction[] => {
      let list = readState().transactions.filter((t) => !t.deletedAt);
      if (filter.ledgerId) list = list.filter((t) => t.ledgerId === filter.ledgerId);
      if (filter.startDate) list = list.filter((t) => t.occurredAt >= filter.startDate!);
      if (filter.endDate) list = list.filter((t) => t.occurredAt <= filter.endDate!);
      if (filter.type) list = list.filter((t) => t.type === filter.type);
      if (filter.categoryId) list = list.filter((t) => t.categoryId === filter.categoryId);
      if (filter.accountId) {
        list = list.filter(
          (t) => t.accountId === filter.accountId || t.toAccountId === filter.accountId,
        );
      }
      if (filter.keyword && filter.keyword.trim()) {
        const kw = filter.keyword.trim().toLowerCase();
        list = list.filter(
          (t) =>
            t.note.toLowerCase().includes(kw) || t.merchant.toLowerCase().includes(kw),
        );
      }
      list.sort(
        (a, b) =>
          b.occurredAt.localeCompare(a.occurredAt) ||
          b.createdAt.localeCompare(a.createdAt),
      );
      if (filter.limit && filter.limit > 0) {
        list = list.slice(0, Math.floor(filter.limit));
      }
      return list;
    },

    getTransactionById: (id: string): Transaction | null => {
      return (
        readState().transactions.find((t) => t.id === id && !t.deletedAt) ?? null
      );
    },

    upsertTransaction: (tx: Transaction): void => {
      const state = readState();
      const idx = state.transactions.findIndex((t) => t.id === tx.id);
      if (idx >= 0) state.transactions[idx] = tx;
      else state.transactions.push(tx);
      writeState(state);
    },

    batchInsertTransactions: (txs: Transaction[]): void => {
      if (txs.length === 0) return;
      const state = readState();
      const map = new Map(state.transactions.map((t) => [t.id, t]));
      for (const tx of txs) map.set(tx.id, tx);
      state.transactions = Array.from(map.values());
      writeState(state);
    },

    softDeleteTransaction: (id: string): void => {
      const state = readState();
      const now = toLocalDateTimeString();
      state.transactions = state.transactions.map((t) =>
        t.id === id ? { ...t, deletedAt: now, updatedAt: now } : t,
      );
      writeState(state);
    },

    clearAllTransactions: (): void => {
      const state = readState();
      state.transactions = [];
      writeState(state);
    },

    listBudgets: (ledgerId?: string): Budget[] => {
      const list = readState().budgets;
      return ledgerId ? list.filter((b) => b.ledgerId === ledgerId) : list;
    },

    upsertBudget: (budget: Budget): void => {
      const state = readState();
      const idx = state.budgets.findIndex((b) => b.id === budget.id);
      if (idx >= 0) state.budgets[idx] = budget;
      else state.budgets.push(budget);
      writeState(state);
    },

    deleteBudget: (budgetId: string): void => {
      const state = readState();
      state.budgets = state.budgets.filter((b) => b.id !== budgetId);
      writeState(state);
    },

    listAIProfiles: (): AIProviderProfile[] => {
      return [...readState().aiProfiles].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      );
    },

    upsertAIProfile: (profile: AIProviderProfile): void => {
      const state = readState();
      if (profile.isActive) {
        state.aiProfiles = state.aiProfiles.map((p) => ({ ...p, isActive: false }));
      }
      const idx = state.aiProfiles.findIndex((p) => p.id === profile.id);
      if (idx >= 0) state.aiProfiles[idx] = profile;
      else state.aiProfiles.push(profile);
      writeState(state);
    },

    setActiveAIProfile: (profileId: string): void => {
      const state = readState();
      state.aiProfiles = state.aiProfiles.map((p) => ({
        ...p,
        isActive: p.id === profileId,
      }));
      writeState(state);
    },

    deleteAIProfile: (profileId: string): void => {
      const state = readState();
      state.aiProfiles = state.aiProfiles.filter((p) => p.id !== profileId);
      writeState(state);
    },

    loadAppSettings: (): AppSettings => {
      const map = readState().settingsMap;
      let ocrSettings: OcrSettings = {
        mode: 'none',
        endpointUrl: '',
        visionProfileId: null,
      };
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
    },

    saveSetting: (key: string, value: string): void => {
      const state = readState();
      state.settingsMap[key] = value;
      writeState(state);
    },
  };
}

export const webStoreEngine = createWebStoreEngine();
