import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { tempFile, type TempFile } from './prefsFile.fixture';
import { breakStaleLock, locked, staleLock } from './prefsFileLock';

const links = vi.hoisted(() => ({ refusal: undefined as string | undefined, held: [] as string[] }));
vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>();
  const linkSync = (from: string, to: string): void => {
    if (links.refusal !== undefined) throw Object.assign(new Error('no links'), { code: links.refusal });
    links.held.push(fs.readFileSync(from, 'utf8'));
    fs.linkSync(from, to);
  };
  return { ...fs, linkSync };
});

let file: TempFile;
let lock: string;
let dead: string;
beforeEach(() => {
  file = tempFile();
  lock = join(file.directory, 'x.lock');
  dead ??= execFileSync(process.execPath, ['-p', 'process.pid'], { encoding: 'utf8' }).trim();
});
afterEach(() => {
  links.refusal = undefined;
  links.held = [];
  file.clean();
});
const backdate = (path: string, ageMs: number): void => { const then = (Date.now() - ageMs) / 1000; utimesSync(path, then, then); };

it('is held while the work runs, and let go of when it throws', () => {
  expect(locked(lock, () => [existsSync(lock), locked(lock, () => 'inside')])).toEqual({ answer: [true, undefined] });
  expect(() => locked(lock, () => { throw new Error('no'); })).toThrow('no');
  expect(readdirSync(file.directory)).toEqual([]);
});

it('is there from the first with the number of its process in it', () => {
  locked(lock, () => {});
  expect(links.held).toEqual([String(process.pid)]);
});

it.each(['ENOTSUP', 'EPERM'])('is held where the file system has no hard links (%s), and let go of', (refusal) => {
  links.refusal = refusal;
  expect(locked(lock, ({ isHeld }) => [readFileSync(lock, 'utf8'), isHeld(), locked(lock, () => 'inside')])).toEqual({ answer: [String(process.pid), true, undefined] });
  expect(readdirSync(file.directory)).toEqual([]);
});

it('is stale when its process is dead, when it is empty or names this process and is old, and whatever it names once it is a minute old', () => {
  const is = (held: string, ageMs = 0): boolean => {
    writeFileSync(lock, held);
    backdate(lock, ageMs);
    return staleLock(lock) !== undefined;
  };
  expect([is(dead), is(String(process.ppid)), is(String(process.ppid), 50_000), is(String(process.ppid), 61_000)]).toEqual([true, false, false, true]);
  expect([is(''), is('', 10_000), is(String(process.pid)), is(String(process.pid), 10_000)]).toEqual([false, true, false, true]);
});

it('one held so long that another took it over is held no more, and the other keeps its own', () => {
  const inside = locked(lock, ({ isHeld, isTakenOver }) => {
    const before = isHeld();
    backdate(lock, 61_000);
    const other = locked(lock, (hold) => [hold.isHeld(), hold.isTakenOver, isHeld()]);
    rmSync(lock, { force: true });
    writeFileSync(lock, String(process.ppid));
    return { before, isTakenOver, other, after: isHeld() };
  });
  expect(inside).toEqual({ answer: { before: true, isTakenOver: false, other: { answer: [true, true, false] }, after: false } });
  expect(readFileSync(lock, 'utf8')).toBe(String(process.ppid));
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
