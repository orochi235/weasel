import { describe, expect, it, vi } from 'vitest';
import { createHolds } from './holds';

describe('createHolds', () => {
  it('keeps a key until every hold of it is released, each release counting once', () => {
    const holds = createHolds<string>();
    const first = holds.hold('a');
    const second = holds.hold('a');
    first();
    first();
    expect(holds.has('a')).toBe(true);
    second();
    expect(holds.has('a')).toBe(false);
    expect(holds.size).toBe(0);
  });

  it('begins on the first hold and ends on the last release, again for each later stay', () => {
    const end = vi.fn();
    const begin = vi.fn(() => end);
    const holds = createHolds<string>(begin);
    const first = holds.hold('a');
    const second = holds.hold('a');
    expect(begin).toHaveBeenCalledExactlyOnceWith('a');
    first();
    expect(end).not.toHaveBeenCalled();
    second();
    expect(end).toHaveBeenCalledOnce();
    holds.hold('a');
    expect(begin).toHaveBeenCalledTimes(2);
  });

  it('reads a key as held while it begins and let go while it ends', () => {
    const seen: boolean[] = [];
    const holds = createHolds<string>((key) => {
      seen.push(holds.has(key));
      return () => { seen.push(holds.has(key)); };
    });
    holds.hold('a')();
    expect(seen).toEqual([true, false]);
  });

  it('lists keys in the order each was first held', () => {
    const holds = createHolds<string>();
    const a = holds.hold('a');
    holds.hold('b');
    holds.hold('a');
    a();
    expect([...holds.keys()]).toEqual(['a', 'b']);
  });

  it('leaves a key unheld when its begin throws, and lets no hold from inside it release a later one', () => {
    let inner = () => {};
    let fail = true;
    const holds = createHolds<string>((key) => {
      if (!fail) return;
      inner = holds.hold(key);
      throw new Error('boom');
    });
    expect(() => holds.hold('a')).toThrow('boom');
    expect(holds.has('a')).toBe(false);
    fail = false;
    holds.hold('a');
    inner();
    expect(holds.has('a')).toBe(true);
  });
});
