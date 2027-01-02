import { rmSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import type { StorageChange } from '@weasel-js/storage';
import { FILE_TEST_MS, tempFile, type TempFile, until } from './prefsFile.fixture';

vi.setConfig({ testTimeout: FILE_TEST_MS });
// A watch that hears nothing, as one on a busy Mac may not.
vi.mock('./prefsFileWatch', () => ({ watchPaths: () => ({ follow: () => {}, stop: () => {} }) }));

let file: TempFile;
afterEach(() => file.clean());

it('an edit no watch tells of is heard all the same, and nothing after the last subscriber left', async () => {
  file = tempFile('{ "a": 1 }');
  const heard: StorageChange[] = [];
  const stop = file.open().subscribe!('', (changes) => heard.push(...changes));
  file.write('{ "a": 2 }');
  await until(() => heard.length === 1, 'the edit');
  rmSync(file.path);
  await until(() => heard.length === 2, 'the file to go');
  stop();
  expect(heard).toEqual([['a', 2], ['a', undefined]]);
});
