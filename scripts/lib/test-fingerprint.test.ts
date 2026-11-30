import { describe, expect, it } from 'vitest';
import { fingerprintsFor } from './test-fingerprint.mjs';

const LOCK = { packages: { '': { name: 'root' }, 'node_modules/react': { version: '19.0.0', integrity: 'x' }, 'packages/a': { version: '1.0.0' } } };
const BASE: Record<string, string> = {
  'vitest.config.ts': 'v1',
  'package.json': 'r1',
  'packages/a/package.json': 'pa1',
  'packages/b/package.json': 'pb1',
  'packages/a/src/x.ts': 'x1',
  'packages/a/src/y.ts': 'y1',
  'packages/a/src/x.test.ts': 't1',
  'docs/notes.md': 'd1',
};
const fp = (changes: Record<string, string> = {}, lock: object = LOCK) => {
  const files = new Map(Object.entries({ ...BASE, ...changes }));
  const deps = new Set(['packages/a/src/x.test.ts', 'packages/a/src/x.ts']);
  return fingerprintsFor({ files, tests: ['packages/a/src/x.test.ts'], depsOf: () => deps, lock }).get('packages/a/src/x.test.ts');
};

describe('a test file’s fingerprint', () => {
  it('moves with a file it depends on, a run input, or its own workspace’s manifest', () => {
    expect(fp({ 'packages/a/src/x.ts': 'x2' })).not.toBe(fp());
    expect(fp({ 'vitest.config.ts': 'v2' })).not.toBe(fp());
    expect(fp({ 'package.json': 'r2' })).not.toBe(fp());
    expect(fp({ 'packages/a/package.json': 'pa2' })).not.toBe(fp());
  });

  it('holds still for a file it does not depend on and another workspace’s manifest', () => {
    expect(fp({ 'packages/a/src/y.ts': 'y2' })).toBe(fp());
    expect(fp({ 'docs/notes.md': 'd2' })).toBe(fp());
    expect(fp({ 'packages/b/package.json': 'pb2' })).toBe(fp());
  });

  it('counts the lockfile by its external packages, not workspace versions', () => {
    const bumped = { packages: { ...LOCK.packages, 'packages/a': { version: '1.0.1' } } };
    const upgraded = { packages: { ...LOCK.packages, 'node_modules/react': { version: '19.0.1', integrity: 'y' } } };
    expect(fp({}, bumped)).toBe(fp());
    expect(fp({}, upgraded)).not.toBe(fp());
  });
});
