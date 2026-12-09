import { Platform } from 'react-native';
import { BUILD_INFO } from '@/src/constants/buildInfo';

export interface PwaUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  currentBuildId: string;
  remoteVersion: string;
  remoteBuildId: string;
  builtAt: string;
}

export function isRunningStandalonePwa(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const displayStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return Boolean(nav.standalone || displayStandalone);
}

export function isMobileSafariBrowser(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  return isIOS && !isRunningStandalonePwa();
}

export async function checkForPwaUpdate(): Promise<PwaUpdateInfo> {
  const base: PwaUpdateInfo = {
    hasUpdate: false,
    currentVersion: BUILD_INFO.version,
    currentBuildId: BUILD_INFO.buildId,
    remoteVersion: BUILD_INFO.version,
    remoteBuildId: BUILD_INFO.buildId,
    builtAt: BUILD_INFO.builtAt,
  };

  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return base;
  }

  const basePath = BUILD_INFO.basePath || '';
  const resp = await fetch(`${basePath}/version.json?t=${Date.now()}`, {
    cache: 'no-store',
  });
  if (!resp.ok) {
    throw new Error(`检查更新失败（HTTP ${resp.status}）`);
  }
  const remote = (await resp.json()) as {
    version?: string;
    buildId?: string;
    builtAt?: string;
  };
  const remoteBuildId = remote.buildId || BUILD_INFO.buildId;
  return {
    hasUpdate: Boolean(remote.buildId && remote.buildId !== BUILD_INFO.buildId),
    currentVersion: BUILD_INFO.version,
    currentBuildId: BUILD_INFO.buildId,
    remoteVersion: remote.version || BUILD_INFO.version,
    remoteBuildId,
    builtAt: remote.builtAt || BUILD_INFO.builtAt,
  };
}

export async function applyPwaUpdate(): Promise<void> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        if (reg.active) {
          reg.active.postMessage({ type: 'CLEAR_CACHE' });
        }
        await reg.update();
      }
    }
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // proceed to hard reload
  }

  window.location.reload();
}
