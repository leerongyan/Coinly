import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY_PREFIX = 'coinly_secret_';
const memoryFallback = new Map<string, string>();

function sanitizeKey(rawKey: string): string {
  return `${KEY_PREFIX}${rawKey.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
}

export async function setSecret(key: string, value: string): Promise<void> {
  const safeKey = sanitizeKey(key);
  if (Platform.OS === 'web') {
    memoryFallback.set(safeKey, value);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (!value) {
          window.localStorage.removeItem(safeKey);
        } else {
          window.localStorage.setItem(safeKey, value);
        }
      }
    } catch {
      // ignore storage errors
    }
    return;
  }
  try {
    if (!value) {
      await SecureStore.deleteItemAsync(safeKey);
    } else {
      await SecureStore.setItemAsync(safeKey, value);
    }
  } catch {
    memoryFallback.set(safeKey, value);
  }
}

export async function getSecret(key: string): Promise<string> {
  const safeKey = sanitizeKey(key);
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = window.localStorage.getItem(safeKey);
        if (stored !== null) return stored;
      }
    } catch {
      // ignore storage errors
    }
    return memoryFallback.get(safeKey) ?? '';
  }
  try {
    const val = await SecureStore.getItemAsync(safeKey);
    return val ?? '';
  } catch {
    return memoryFallback.get(safeKey) ?? '';
  }
}

export async function deleteSecret(key: string): Promise<void> {
  const safeKey = sanitizeKey(key);
  memoryFallback.delete(safeKey);
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(safeKey);
      }
    } catch {
      // ignore storage errors
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(safeKey);
  } catch {
    // ignore cleanup error
  }
}

export function aiProfileKeyName(profileId: string): string {
  return `ai_api_key_${profileId}`;
}

export const OCR_API_KEY_NAME = 'ocr_fallback_api_key';
