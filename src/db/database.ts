import * as SQLite from 'expo-sqlite';
import {
  createDefaultAccounts,
  createDefaultCategories,
  createDefaultLedgers,
} from '@/src/constants/defaults';
import { toLocalDateTimeString } from '@/src/utils/date';

const DB_NAME = 'coinly_v1.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initSchemaAndSeeds(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS ledgers (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'CNY',
      monthly_budget_cents INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      initial_balance_cents INTEGER NOT NULL DEFAULT 0,
      credit_limit_cents INTEGER NOT NULL DEFAULT 0,
      include_in_net_worth INTEGER NOT NULL DEFAULT 1,
      note TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY NOT NULL,
      ledger_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      category_id TEXT,
      account_id TEXT NOT NULL,
      to_account_id TEXT,
      occurred_at TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      merchant TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'manual',
      ai_confidence REAL,
      sync_status TEXT NOT NULL DEFAULT 'local',
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (ledger_id) REFERENCES ledgers(id) ON DELETE CASCADE,
      FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_tx_ledger_date
      ON transactions(ledger_id, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tx_account
      ON transactions(account_id);
    CREATE INDEX IF NOT EXISTS idx_tx_category
      ON transactions(category_id);

    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY NOT NULL,
      ledger_id TEXT NOT NULL,
      category_id TEXT,
      month TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (ledger_id) REFERENCES ledgers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_profiles (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      provider_key TEXT NOT NULL,
      base_url TEXT NOT NULL,
      model TEXT NOT NULL,
      supports_vision INTEGER NOT NULL DEFAULT 1,
      custom_prompt_suffix TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);

  const ledgerCountRow = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM ledgers',
  );
  const now = toLocalDateTimeString();

  if (!ledgerCountRow || ledgerCountRow.cnt === 0) {
    const defaultLedgers = createDefaultLedgers(now);
    const defaultAccounts = createDefaultAccounts(now);
    const defaultCategories = createDefaultCategories(now);

    await db.withTransactionAsync(async () => {
      for (const l of defaultLedgers) {
        await db.runAsync(
          `INSERT OR IGNORE INTO ledgers (id, name, icon, color, currency, monthly_budget_cents, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [l.id, l.name, l.icon, l.color, l.currency, l.monthlyBudgetCents, l.sortOrder, l.createdAt, l.updatedAt],
        );
      }

      for (const a of defaultAccounts) {
        await db.runAsync(
          `INSERT OR IGNORE INTO accounts (id, name, type, icon, color, initial_balance_cents, credit_limit_cents, include_in_net_worth, note, sort_order, created_at, updated_at)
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
            a.note,
            a.sortOrder,
            a.createdAt,
            a.updatedAt,
          ],
        );
      }

      for (const c of defaultCategories) {
        await db.runAsync(
          `INSERT OR IGNORE INTO categories (id, name, type, icon, color, is_default, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [c.id, c.name, c.type, c.icon, c.color, c.isDefault ? 1 : 0, c.sortOrder, c.createdAt],
        );
      }

      await db.runAsync(
        `INSERT OR IGNORE INTO ai_profiles (id, name, provider_key, base_url, model, supports_vision, custom_prompt_suffix, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'ai_deepseek_flash',
          'DeepSeek Flash（视觉识图）',
          'deepseek_flash',
          'https://api.deepseek.com/v1',
          'deepseek-flash',
          1,
          '',
          1,
          now,
          now,
        ],
      );

      await db.runAsync(
        `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
        ['activeLedgerId', 'ledger_default'],
      );
      await db.runAsync(
        `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
        ['themePreference', 'system'],
      );
      await db.runAsync(
        `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
        ['hideAssets', '0'],
      );
      await db.runAsync(
        `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
        ['shortcutAutoSave', '0'],
      );
      await db.runAsync(
        `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
        [
          'ocrSettings',
          JSON.stringify({ mode: 'none', endpointUrl: '', visionProfileId: null }),
        ],
      );
    });
  }
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await initSchemaAndSeeds(db);
      return db;
    })();
  }
  return dbPromise;
}
