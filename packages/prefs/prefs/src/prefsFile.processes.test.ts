import { execFile } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, expect, it } from 'vitest';
import { tempFile, type TempFile } from './prefsFile.fixture';

const run = promisify(execFile);
const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../../../..');
let file: TempFile;
afterEach(() => file.clean());

/** Ends once the process has, by itself. */
const setsKeys = (path: string, prefix: string, count: number): Promise<unknown> =>
  run(process.execPath, ['--import', 'tsx', join(HERE, 'prefsFile.processes.fixture.ts'), path, prefix, String(count)], {
    cwd: ROOT, env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.json') }, timeout: 90_000,
  });

it('two processes writing keys of their own in one file lose none', { timeout: 120_000 }, async () => {
  file = tempFile('{ "mine": true }');
  // Left by a process that died, for both to find.
  const { stdout: dead } = await run(process.execPath, ['-p', 'process.pid']);
  writeFileSync(`${file.path}.lock`, dead.trim());
  await Promise.all([setsKeys(file.path, 'a', 50), setsKeys(file.path, 'b', 50)]);
  const held = file.json();
  expect(Object.keys(held)).toHaveLength(101);
  for (let i = 0; i < 50; i++) expect([held[`a${i}`], held[`b${i}`]]).toEqual([i, i]);
  expect([held.mine, readdirSync(file.directory)]).toEqual([true, [basename(file.path)]]);
});
