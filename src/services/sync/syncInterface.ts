import { Transaction } from '@/src/types/models';

export interface SyncChangeSet {
  pushedAt: string;
  transactions: Transaction[];
}

export interface SyncResult {
  syncedCount: number;
  lastSyncedAt: string;
}

/**
 * Reserved cloud sync adapter interface (e.g. Supabase / iCloud / WebDAV)
 * for future multi-device or multi-user shared ledger sync.
 */
export interface SyncAdapter {
  readonly providerName: string;
  isConfigured(): Promise<boolean>;
  pushChanges(changes: SyncChangeSet): Promise<SyncResult>;
  pullChanges(sinceIso: string | null): Promise<Transaction[]>;
}

export class LocalOnlySyncAdapter implements SyncAdapter {
  readonly providerName = 'local-only';

  async isConfigured(): Promise<boolean> {
    return false;
  }

  async pushChanges(): Promise<SyncResult> {
    return {
      syncedCount: 0,
      lastSyncedAt: new Date().toISOString(),
    };
  }

  async pullChanges(): Promise<Transaction[]> {
    return [];
  }
}
