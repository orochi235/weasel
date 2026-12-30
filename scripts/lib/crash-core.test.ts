import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { coreCapture } from './crash-core.mjs';

let root: string;
let state: string;
let cores: string;
const capture = (over = {}) => coreCapture({ state, cores, free: () => 1e12, live: () => false, now: 0, ...over });
const dump = (pid: number) => writeFileSync(join(cores, `core.${pid}`), 'core');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'crash-core-'));
  [state, cores] = [join(root, 'state'), join(root, 'cores')];
  mkdirSync(state);
  mkdirSync(cores);
  writeFileSync(join(state, 'want'), '');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('coreCapture', () => {
  it('is off where the node did not ask, or has too little disk free', () => {
    expect(capture({ free: () => 1e9 })).toBeUndefined();
    rmSync(join(state, 'want'));
    expect(capture()).toBeUndefined();
  });

  it('keeps the first segfault\'s core, then is off', () => {
    const [first, beside] = [capture()!, capture()!];
    dump(1);
    dump(2);
    expect(first.settle(1, 'SIGSEGV', { commit: 'abc' })).toBe(join(state, 'core.1'));
    expect(beside.settle(2, 'SIGSEGV')).toBeUndefined();
    expect(readdirSync(state).sort()).toEqual(['core.1', 'core.1.json']);
    expect(readdirSync(cores)).toEqual([]);
    expect(capture()).toBeUndefined();
  });

  it('deletes the core of any other end, and stays on', () => {
    dump(1);
    expect(capture()!.settle(1, 'SIGABRT')).toBeUndefined();
    expect(readdirSync(cores)).toEqual([]);
    expect(existsSync(join(state, 'want'))).toBe(true);
  });

  it('sweeps cores this run\'s other processes left, and no live, older, or unrelated file', async () => {
    dump(1);
    dump(2);
    writeFileSync(join(cores, 'notes'), '');
    await capture({ now: Date.now() + 60_000 })!.sweep(0);
    expect(readdirSync(cores)).toHaveLength(3);
    await capture({ live: (pid: number) => pid === 2 })!.sweep(0);
    expect(readdirSync(cores).sort()).toEqual(['core.2', 'notes']);
  });

  it('runs a command with cores on, its arguments intact', () => {
    const [command, args] = capture()!.wrap(process.execPath, ['-p', 'process.argv[1]', 'a b"$c']);
    const run = spawnSync(command, args, { encoding: 'utf8' });
    expect(run.stdout.trim()).toBe('a b"$c');
  });
});
