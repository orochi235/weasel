/** Real files for the tests of `prefsFile`. Test-only: nothing in the package imports it. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { after } from '@weasel-js/registry';
import type { PrefsMigration } from './migrate';
import { prefsFile, type PrefsFileAdapter } from './prefsFile';
import { number } from './store.notices.fixture';

/** For a test waiting on real files: longer than `until` does. */
export const FILE_TEST_MS = 60_000;

/** Waits for `check` to hold. The limit only ends a run that has failed: a fleet node may be slow to report a change. */
export async function until(check: () => boolean, what: string, ms = 45_000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await pause(5);
  }
}
export const pause = (ms: number): Promise<void> => new Promise((resolve) => { after(ms, resolve); });
/** Long enough for a change already made to have been reported, where a test expects that nothing is. */
export const QUIET_MS = 400;

/** A settings file in a temporary directory of its own, and adapters over it, all gone after `clean`. */
export function tempFile(text?: string, name = 'prefs.json') {
  const directory = mkdtempSync(join(tmpdir(), 'weasel-prefs-'));
  const path = join(directory, name);
  const adapters: PrefsFileAdapter[] = [];
  const write = (next: string): void => writeFileSync(path, next);
  if (text !== undefined) write(text);
  return {
    directory, path, write,
    read: (): string => readFileSync(path, 'utf8'),
    json: (): Record<string, unknown> => JSON.parse(readFileSync(path, 'utf8')),
    open: (options?: { watch?: boolean }, at = path): PrefsFileAdapter => {
      const adapter = prefsFile(at, options);
      adapters.push(adapter);
      return adapter;
    },
    clean: (): void => {
      for (const adapter of adapters) adapter.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
export type TempFile = ReturnType<typeof tempFile>;

/** Gates, as skulkr keeps them: `gates.max` was `max` at version 0, and held half as much at version 1. */
export const GATES = {
  name: 'Settings', admits: ['where'],
  children: {
    gates: {
      name: 'Gates',
      children: {
        max: number({ default: 10 }),
        unseen: number({ default: 1, scopes: [{ selector: 'where' }] }),
        limit: number({ default: 4, endless: 'max' }),
      },
    },
  },
} as PrefGroup;

/** From versions 0 and 1 to 2. */
export const TO_NOW: readonly PrefsMigration[] = [
  (records, _auto, _empty, locks) => {
    if (records.has('max')) records.set('gates.max', records.get('max'));
    records.delete('max');
    if (locks?.delete('max')) locks.add('gates.max');
  },
  (records) => {
    if (records.has('gates.max')) records.set('gates.max', (records.get('gates.max') as number) * 2);
  },
];
