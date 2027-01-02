import { afterEach, describe, expect, it } from 'vitest';
import { isPrefKindKnown, prefKindOf, registerPrefKind } from './kinds';
import { prefLeafLacks } from './lacks';
import { repairPrefValue } from './repair';
import type { PrefLeaf, PrefValueBase } from './schema';

declare module './index' {
  interface PrefHostKinds { 'test-day': PrefValueBase<'test-day', string> & { calendar?: string } }
}

const day = (rest: { calendar?: string } = {}): PrefLeaf => ({ kind: 'test-day', name: 'Day', description: '', default: '2026-01-01', ...rest });
let remove: (() => void) | undefined;
afterEach(() => { remove?.(); remove = undefined; });

describe('a registered kind', () => {
  it('reads a stored value by its check, and as app-defined once removed', () => {
    remove = registerPrefKind('test-day', { check: (v) => (typeof v === 'string' ? v : undefined) });
    expect(repairPrefValue(day(), 5)).toBe('2026-01-01');
    expect(repairPrefValue(day(), '2026-02-02')).toBe('2026-02-02');
    remove();
    expect(isPrefKindKnown(day())).toBe(false);
    expect(repairPrefValue(day(), 5)).toBe(5);
  });

  it('names the field it needs', () => {
    remove = registerPrefKind('test-day', { needs: { calendar: (v) => typeof v === 'string' } });
    expect(prefLeafLacks(day())).toBe('calendar');
    expect(prefLeafLacks(day({ calendar: 'iso' }))).toBeUndefined();
  });

  it('restores what it replaced, and cannot replace a plain kind', () => {
    remove = registerPrefKind('test-day', { compares: 'string' });
    registerPrefKind('test-day', { compares: 'number' })();
    expect(prefKindOf('test-day')?.compares).toBe('string');
    // @ts-expect-error a plain kind is not an app's to register
    expect(() => registerPrefKind('number', {})).toThrow('plain kind');
  });
});
