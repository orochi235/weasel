import { afterEach, describe, expect, it, vi } from 'vitest';
import { isPrefCondition, prefConditionHolds } from './condition';

describe('the warning for a condition read from its group', () => {
  afterEach(() => vi.restoreAllMocks());

  it('remembers a bounded number of paths, so generated paths cannot grow it forever', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const holds = (path: string): boolean => prefConditionHolds({ from: 'group', path }, () => undefined);
    holds('bounded.first');
    holds('bounded.first');
    expect(warn).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 1000; i++) holds(`bounded.${i}`);
    warn.mockClear();
    holds('bounded.first');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('a condition’s operands', () => {
  it('are finite numbers, which survive JSON, and a non-finite one makes the condition malformed', () => {
    expect(isPrefCondition({ path: 'timeout', is: 30 })).toBe(true);
    expect(isPrefCondition({ path: 'timeout', is: Infinity })).toBe(false);
    expect(isPrefCondition({ path: 'timeout', in: [1, Number.NaN] })).toBe(false);
    expect(isPrefCondition({ path: 'timeout', atMost: -Infinity })).toBe(false);
  });
});

describe('a condition that holds itself', () => {
  it('is malformed, while one part held twice is not', () => {
    const parts: unknown[] = [{ path: 'a' }];
    const looped = { all: parts };
    parts.push({ not: looped });
    expect(isPrefCondition(looped)).toBe(false);
    const shared = { path: 'a' };
    expect(isPrefCondition({ any: [shared, { all: [shared] }] })).toBe(true);
  });
});

describe('the keys of a condition that count', () => {
  it('leave out one holding undefined, as JSON does', () => {
    expect(isPrefCondition({ all: [{ path: 'a' }], any: undefined })).toBe(true);
    expect(isPrefCondition({ path: 'a', all: undefined, note: undefined })).toBe(true);
    expect(isPrefCondition({ path: 'a', all: [] })).toBe(false);
  });

  it('leave a test with no operator asking whether its value is set, whatever else it carries', () => {
    const noted = { path: 'on', description: 'Master switch' };
    expect(prefConditionHolds(noted, () => false)).toBe(false);
    expect(prefConditionHolds(noted, () => true)).toBe(true);
    expect(isPrefCondition(noted)).toBe(false);
  });
});
