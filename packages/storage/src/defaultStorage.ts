import { after } from '@weasel-js/registry';
import { indexedDbAdapter } from './indexedDb';
import type { StorageAdapter } from './types';
import { localStorageAdapter } from './webStorage';

/** `preferred` if it opens within `waitMs`, otherwise `fallback` — with a warning. An IndexedDB open blocked by
 *  another tab's connection can wait for as long as that tab stays open, so the wait is bounded. */
export async function fallbackStorage(
  preferred: StorageAdapter,
  fallback: StorageAdapter = localStorageAdapter,
  label = 'preferred storage',
  waitMs = 5000,
): Promise<StorageAdapter> {
  let cancel = (): void => {};
  const late = new Promise<'late'>((resolve) => {
    cancel = after(waitMs, () => resolve('late'));
  });
  try {
    if ((await Promise.race([preferred.list(' '), late])) === 'late') {
      console.warn(`[storage] ${label} did not answer within ${waitMs} ms; using the fallback instead`);
      return fallback;
    }
    return preferred;
  } catch (error) {
    console.warn(`[storage] ${label} would not open; using the fallback instead`, error);
    return fallback;
  } finally {
    cancel();
  }
}

/** A page-wide default: `preferred`, or localStorage where it will not open,
 *  chosen on first call and kept until `resetDefaultStorage` (tests only). */
export function createDefaultStorage(
  preferred: StorageAdapter,
  label?: string,
): { defaultStorage: () => Promise<StorageAdapter>; resetDefaultStorage: () => void } {
  let resolved: Promise<StorageAdapter> | null = null;
  return {
    defaultStorage: () => (resolved ??= fallbackStorage(preferred, localStorageAdapter, label)),
    resetDefaultStorage: () => {
      resolved = null;
    },
  };
}

const pageDefault = createDefaultStorage(indexedDbAdapter, 'IndexedDB');

/** IndexedDB under the default database, 'weasel', or localStorage where it
 *  will not open. Resolved once per page. */
export const defaultStorage: () => Promise<StorageAdapter> = pageDefault.defaultStorage;

/** Forget the adapter {@link defaultStorage} chose, so its next call chooses again. For tests. */
export const resetDefaultStorage: () => void = pageDefault.resetDefaultStorage;
