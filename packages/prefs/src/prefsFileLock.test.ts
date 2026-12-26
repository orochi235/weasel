import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { tempFile, type TempFile } from './prefsFile.fixture';
import { breakStaleLock, locked, staleLock } from './prefsFileLock';

let file: TempFile;
let lock: string;
let dead: string;
beforeEach(() => {
  file = tempFile();
  lock = join(file.directory, 'x.lock');
  dead ??= execFileSync(process.execPath, ['-p', 'process.pid'], { encoding: 'utf8' }).trim();
});
afterEach(() => file.clean());

it('is held while the work runs, and let go of when it throws', () => {
  expect(locked(lock, () => [existsSync(lock), locked(lock, () => 'inside')])).toEqual({ answer: [true, undefined] });
  expect(() => locked(lock, () => { throw new Error('no'); })).toThrow('no');
  expect(readdirSync(file.directory)).toEqual([]);
});

it('is stale when its process is dead, and when it is empty or names this process and is old', () => {
  const is = (held: string, ageMs = 0): boolean => {
    writeFileSync(lock, held);
    const then = (Date.now() - ageMs) / 1000;
    utimesSync(lock, then, then);
    return staleLock(lock) !== undefined;
  };
  expect([is(dead), is(String(process.ppid)), is(String(process.ppid), 60_000)]).toEqual([true, false, false]);
  expect([is(''), is('', 60_000), is(String(process.pid)), is(String(process.pid), 60_000)]).toEqual([false, true, false, true]);
});

it('a stale one two waiters found is taken from neither once one of them has it', () => {
  writeFileSync(lock, dead);
  const found = staleLock(lock)!;
  // The other waiter breaks it and takes the lock between this one's look and its own try.
  expect(locked(lock, () => {
    writeFileSync(lock, String(process.ppid));
    breakStaleLock(lock, found);
    return existsSync(lock);
  })).toEqual({ answer: true });
});

it('a waiter that died while breaking one is no obstacle', () => {
  writeFileSync(lock, dead);
  const found = staleLock(lock)!;
  writeFileSync(`${lock}.${found}`, dead);
  let tries = 0;
  while (!locked(lock, () => true) && tries < 5) tries++;
  expect([tries < 5, readdirSync(file.directory)]).toEqual([true, []]);
});

/** Counts in a file under the lock, refusing to where another is inside too, and leaves a dead process's lock behind each time. */
const COUNTS = `(async () => {
  const { closeSync, openSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
  const { module, lock, inside, count, dead, rounds } = require('node:worker_threads').workerData;
  const { locked } = await import(module);
  for (let i = 0; i < rounds;) {
    const done = locked(lock, () => {
      closeSync(openSync(inside, 'wx'));
      writeFileSync(count, String(Number(readFileSync(count, 'utf8')) + 1));
      rmSync(inside);
    });
    if (!done) continue;
    i++;
    try { writeFileSync(lock, dead, { flag: 'wx' }); } catch {}
  }
})()`;

it('many taking over stale locks at once never hold one together', { timeout: 120_000 }, async () => {
  const count = join(file.directory, 'count');
  writeFileSync(count, '0');
  writeFileSync(lock, dead);
  const workerData = { module: new URL('./prefsFileLock.ts', import.meta.url).href, lock, inside: join(file.directory, 'inside'), count, dead, rounds: 200 };
  await Promise.all(Array.from({ length: 4 }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(COUNTS, { eval: true, workerData });
    worker.on('error', reject);
    worker.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ended with ${code}`))));
  })));
  expect(readFileSync(count, 'utf8')).toBe('800');
});
