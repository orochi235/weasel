import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { benchTree } from './bench-tree.mjs';
import * as fleetTree from './fleet-tree.mjs';

vi.mock('./fleet-tree.mjs', async (actual) => {
  const real = await actual<typeof import('./fleet-tree.mjs')>();
  return { ...real, checkTree: vi.fn(real.checkTree), treeStamp: vi.fn(real.treeStamp) };
});

let root: string;
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'bench-tree-'));
  git('init', '-q', '-b', 'main');
  writeFileSync(join(root, 'runs.jsonl'), '{}\n');
  writeFileSync(join(root, 'source.ts'), 'export {};\n');
  git('add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'init');
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  vi.mocked(fleetTree.checkTree).mockClear();
});

describe('benchTree', () => {
  it('names HEAD after an earlier run appended to its records', () => {
    appendFileSync(join(root, 'runs.jsonl'), '{"ms":[1]}\n');
    const tree = benchTree(root, {}, join(root, 'runs.jsonl'));
    expect(tree.dirty).toBe(0);
    expect(tree.sha).toBe(git('rev-parse', 'HEAD'));
  });

  it('names no commit when a source file changed', () => {
    writeFileSync(join(root, 'source.ts'), 'export const x = 1;\n');
    expect(benchTree(root, {}, join(root, 'runs.jsonl')).sha).toBeNull();
  });

  it('reads the stamp before the tree check, so a sync landing during the check changes it', () => {
    vi.mocked(fleetTree.checkTree).mockImplementationOnce((r) => {
      mkdirSync(join(r, '.onto'), { recursive: true });
      writeFileSync(join(r, fleetTree.MARKER), JSON.stringify({ commit: 'b'.repeat(40), files: {} }));
      return { armed: false, commit: undefined, checked: 0, problems: [] };
    });
    const tree = benchTree(root, {}, join(root, 'runs.jsonl'));
    expect(fleetTree.treeStamp(root)).not.toBe(tree.stamp);
  });
});
