import { describe, expect, it } from 'vitest';
import { retag, withInfinity, type InfinityText, type Tagged } from './quantity';

describe('retag', () => {
  it('widens a literal value to number, keeping the shape and the other fields', () => {
    // @ts-expect-error the result is 2, not the literal 1
    const one: 1 = retag(1 as const, 2);
    const tagged = { value: 1 as const, unit: 'mm', note: 'kept' };
    const moved: { value: number; unit: string; note: string } = retag(tagged, 2);
    const plain: Tagged = retag({ value: 3 } as Tagged, 4);
    expect([one, moved, plain]).toEqual([2, { value: 2, unit: 'mm', note: 'kept' }, { value: 4 }]);
  });

  it('types a class instance as the plain data the spread copies, without its methods', () => {
    class Measured {
      constructor(public value: number, public unit: string) {}
      doubled(): number {
        return this.value * 2;
      }
    }
    const moved = retag(new Measured(1, 'mm'), 2);
    const plain: { value: number; unit: string } = moved;
    // @ts-expect-error The spread copies no prototype, so `doubled` is gone.
    const asClass: Measured = moved;
    expect([plain, asClass]).toEqual([{ value: 2, unit: 'mm' }, { value: 2, unit: 'mm' }]);
    expect(moved).not.toBeInstanceOf(Measured);
  });
});

it('keeps a unit and display supplied by prototype getters when retagging', () => {
  const display = { kind: 'unit' };
  class Measured {
    value = 1;
    get unit() { return 'mm'; }
    get display() { return display; }
  }
  expect(retag(new Measured(), 2)).toStrictEqual({ value: 2, unit: 'mm', display });
  expect(retag({ value: 1 }, 2)).toStrictEqual({ value: 2 });
});

describe('withInfinity', () => {
  it('widens a literal word to any word, and keeps a display that takes any', () => {
    const display = { kind: 'duration', infinity: 'never' } as const;
    const shown = withInfinity(display, 'unlimited');
    // @ts-expect-error The word is now 'unlimited', not the literal 'never'.
    const never: 'never' = shown.infinity;
    const kind: 'duration' = shown.kind;
    expect([never, kind]).toEqual(['unlimited', 'duration']);
    const plain = withInfinity({ kind: 'decimal' }, 'none');
    const word: InfinityText = plain.infinity;
    expect(word).toBe('none');
  });
});

it('replaces the word on every member of a display union', () => {
  function replace(display: { kind: 'decimal'; infinity: 'never' } | { kind: 'integer' }) {
    const shown = withInfinity(display, 'unlimited');
    if (shown.kind === 'decimal') {
      // @ts-expect-error The old literal cannot describe the replacement.
      const old: 'never' = shown.infinity;
      return old;
    }
    return shown.infinity;
  }
  expect(replace({ kind: 'decimal', infinity: 'never' })).toBe('unlimited');
  expect(replace({ kind: 'integer' })).toBe('unlimited');
});
