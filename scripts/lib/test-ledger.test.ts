import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { isoWeek, openLedger } from './test-ledger.mjs';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const fresh = () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-'));
  dirs.push(dir);
  return dir;
};
const NOW = new Date('2026-11-27T12:00:00Z');

describe('the pass ledger', () => {
  it('names weeks by ISO 8601', () => {
    expect(isoWeek(new Date('2026-11-27T00:00:00Z'))).toBe('2026-W48');
    expect(isoWeek(new Date('2027-01-01T00:00:00Z'))).toBe('2026-W53');
    expect(isoWeek(new Date('2026-01-01T00:00:00Z'))).toBe('2026-W01');
  });

  it('holds a pass under its fingerprint, for any project, across opens', () => {
    const dir = fresh();
    const ledger = openLedger(dir, { now: NOW });
    expect(ledger.record([{ file: 'a.test.ts', project: 'core', fp: 'f1' }], { commit: 'c1' })).toBe(1);
    expect(ledger.has('a.test.ts', 'f1')).toBe(true);
    expect(ledger.has('a.test.ts', 'f2')).toBe(false);
    const again = openLedger(dir, { now: NOW });
    expect(again.has('a.test.ts', 'f1')).toBe(true);
    expect(readdirSync(join(dir, 'weeks'))).toEqual(['2026-W48.jsonl']);
  });

  it('writes each file, project and fingerprint once', () => {
    const dir = fresh();
    const ledger = openLedger(dir, { now: NOW });
    const pass = { file: 'a.test.ts', project: 'core', fp: 'f1' };
    ledger.record([pass], { commit: 'c1' });
    expect(ledger.record([pass, { ...pass, project: 'draw' }], { commit: 'c2' })).toBe(1);
    expect(readFileSync(join(dir, 'weeks', '2026-W48.jsonl'), 'utf8').trim().split('\n')).toHaveLength(2);
  });

  it('prunes week files last written more than two weeks ago, and reads past a torn line', () => {
    const dir = fresh();
    mkdirSync(join(dir, 'weeks'));
    const old = join(dir, 'weeks', '2026-W44.jsonl');
    writeFileSync(old, `${JSON.stringify({ f: 'old.test.ts', p: 'core', fp: 'f' })}\n`);
    const stale = (NOW.getTime() - 15 * 24 * 3600 * 1000) / 1000;
    utimesSync(old, stale, stale);
    writeFileSync(join(dir, 'weeks', '2026-W47.jsonl'), `${JSON.stringify({ f: 'b.test.ts', p: 'core', fp: 'g' })}\n{"f":"cut`);
    const ledger = openLedger(dir, { now: NOW });
    expect(ledger.pruned).toBe(1);
    expect(ledger.has('old.test.ts', 'f')).toBe(false);
    expect(ledger.has('b.test.ts', 'g')).toBe(true);
  });
});
