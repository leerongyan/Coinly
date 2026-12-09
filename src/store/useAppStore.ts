import { create } from 'zustand';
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
} from '@/src/types/models';
import {
  deleteAIProfile,
  deleteAccount,
  deleteBudget,
  deleteCategory,
  deleteLedger,
  listAIProfiles,
  listAccounts,
  listAllActiveTransactions,
  listBudgets,
  listCategories,
  listLedgers,
  loadAppSettings,
  saveSetting,
  setActiveAIProfile,
  softDeleteTransaction,
  upsertAIProfile,
  upsertAccount,
  upsertBudget,
  upsertCategory,
  upsertLedger,
  upsertTransaction,
  batchInsertTransactions,
} from '@/src/db/repositories';
import { computeAccountsWithBalances } from '@/src/utils/financeCalc';
import { toMonthKey } from '@/src/utils/date';
import { deleteSecret, aiProfileKeyName } from '@/src/services/secureKeys';

interface AppState {
  isReady: boolean;
  isLoading: boolean;
  ledgers: Ledger[];
  rawAccounts: Account[];
  accounts: AccountWithBalance[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  aiProfiles: AIProviderProfile[];
  settings: AppSettings;
  selectedMonth: string;

  bootstrap: () => Promise<void>;
  refreshAll: () => Promise<void>;
  setSelectedMonth: (month: string) => void;
  setActiveLedger: (ledgerId: string) => Promise<void>;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  toggleHideAssets: () => Promise<void>;
  setShortcutAutoSave: (enabled: boolean) => Promise<void>;
  setOcrSettings: (ocr: OcrSettings) => Promise<void>;

  saveTransaction: (tx: Transaction) => Promise<void>;
  saveTransactionsBatch: (txs: Transaction[]) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;

  saveLedger: (ledger: Ledger) => Promise<void>;
  removeLedger: (ledgerId: string) => Promise<void>;

  saveAccount: (account: Account) => Promise<void>;
  removeAccount: (accountId: string) => Promise<void>;

  saveCategory: (category: Category) => Promise<void>;
  removeCategory: (categoryId: string) => Promise<void>;

  saveBudget: (budget: Budget) => Promise<void>;
  removeBudget: (budgetId: string) => Promise<void>;

  saveAIProfile: (profile: AIProviderProfile) => Promise<void>;
  activateAIProfile: (profileId: string) => Promise<void>;
  removeAIProfile: (profileId: string) => Promise<void>;
}

const initialSettings: AppSettings = {
  activeLedgerId: 'ledger_default',
  themePreference: 'system',
  hideAssets: false,
  shortcutAutoSave: false,
  ocrSettings: { mode: 'none', endpointUrl: '', visionProfileId: null },
};

export const useAppStore = create<AppState>((set, get) => ({
  isReady: false,
  isLoading: false,
  ledgers: [],
  rawAccounts: [],
  accounts: [],
  categories: [],
  transactions: [],
  budgets: [],
  aiProfiles: [],
  settings: initialSettings,
  selectedMonth: toMonthKey(new Date()),

  bootstrap: async () => {
    if (get().isReady) return;
    set({ isLoading: true });
    try {
      await get().refreshAll();
      set({ isReady: true });
    } finally {
      set({ isLoading: false });
    }
  },

  refreshAll: async () => {
    const [ledgers, rawAccounts, categories, transactions, budgets, aiProfiles, settings] =
      await Promise.all([
        listLedgers(),
        listAccounts(),
        listCategories(),
        listAllActiveTransactions(),
        listBudgets(),
        listAIProfiles(),
        loadAppSettings(),
      ]);

    const accounts = computeAccountsWithBalances(rawAccounts, transactions);
    const activeLedgerExists = ledgers.some((l) => l.id === settings.activeLedgerId);
    const resolvedSettings: AppSettings = activeLedgerExists
      ? settings
      : { ...settings, activeLedgerId: ledgers[0]?.id ?? 'ledger_default' };

    set({
      ledgers,
      rawAccounts,
      accounts,
      categories,
      transactions,
      budgets,
      aiProfiles,
      settings: resolvedSettings,
    });
  },

  setSelectedMonth: (month) => set({ selectedMonth: month }),

  setActiveLedger: async (ledgerId) => {
    await saveSetting('activeLedgerId', ledgerId);
    set((s) => ({ settings: { ...s.settings, activeLedgerId: ledgerId } }));
  },

  setThemePreference: async (pref) => {
    await saveSetting('themePreference', pref);
    set((s) => ({ settings: { ...s.settings, themePreference: pref } }));
  },

  toggleHideAssets: async () => {
    const next = !get().settings.hideAssets;
    await saveSetting('hideAssets', next ? '1' : '0');
    set((s) => ({ settings: { ...s.settings, hideAssets: next } }));
  },

  setShortcutAutoSave: async (enabled) => {
    await saveSetting('shortcutAutoSave', enabled ? '1' : '0');
    set((s) => ({ settings: { ...s.settings, shortcutAutoSave: enabled } }));
  },

  setOcrSettings: async (ocr) => {
    await saveSetting('ocrSettings', JSON.stringify(ocr));
    set((s) => ({ settings: { ...s.settings, ocrSettings: ocr } }));
  },

  saveTransaction: async (tx) => {
    await upsertTransaction(tx);
    await get().refreshAll();
  },

  saveTransactionsBatch: async (txs) => {
    await batchInsertTransactions(txs);
    await get().refreshAll();
  },

  removeTransaction: async (id) => {
    await softDeleteTransaction(id);
    await get().refreshAll();
  },

  saveLedger: async (ledger) => {
    await upsertLedger(ledger);
    await get().refreshAll();
  },

  removeLedger: async (ledgerId) => {
    await deleteLedger(ledgerId);
    await get().refreshAll();
  },

  saveAccount: async (account) => {
    await upsertAccount(account);
    await get().refreshAll();
  },

  removeAccount: async (accountId) => {
    await deleteAccount(accountId);
    await get().refreshAll();
  },

  saveCategory: async (category) => {
    await upsertCategory(category);
    await get().refreshAll();
  },

  removeCategory: async (categoryId) => {
    await deleteCategory(categoryId);
    await get().refreshAll();
  },

  saveBudget: async (budget) => {
    await upsertBudget(budget);
    await get().refreshAll();
  },

  removeBudget: async (budgetId) => {
    await deleteBudget(budgetId);
    await get().refreshAll();
  },

  saveAIProfile: async (profile) => {
    await upsertAIProfile(profile);
    await get().refreshAll();
  },

  activateAIProfile: async (profileId) => {
    await setActiveAIProfile(profileId);
    await get().refreshAll();
  },

  removeAIProfile: async (profileId) => {
    await deleteAIProfile(profileId);
    await deleteSecret(aiProfileKeyName(profileId));
    await get().refreshAll();
  },
}));
