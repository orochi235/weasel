import { describe, expect, it } from 'vitest';
import { holderOf, outermost, type ParentOf } from './tree';

// g ─ a ─ a1
//   └ b
// c
const parents: Record<string, string | null> = { g: null, a: 'g', a1: 'a', b: 'g', c: null };
const parentOf = (id: string) => parents[id];

describe('outermost', () => {
  it('drops ids an ancestor holds, whichever came first', () => {
    expect(outermost(['a1', 'g', 'c'], parentOf)).toEqual(['g', 'c']);
    expect(outermost(['g', 'b', 'a1'], parentOf)).toEqual(['g']);
  });

  it('keeps siblings and returns the same array when nothing is held', () => {
    const ids = ['a', 'b', 'c'];
    expect(outermost(ids, parentOf)).toBe(ids);
  });

  it('reaches past an unselected parent to a selected grandparent', () => {
    expect(outermost(['a1', 'g'], parentOf)).toEqual(['g']);
  });
});

describe('holderOf', () => {
  it('names the id itself, then its nearest selected ancestor, else null', () => {
    expect(holderOf(new Set(['a1']), 'a1', parentOf)).toBe('a1');
    expect(holderOf(new Set(['g']), 'a1', parentOf)).toBe('g');
    expect(holderOf(new Set(['g', 'a']), 'a1', parentOf)).toBe('a');
    expect(holderOf(new Set(['c']), 'a1', parentOf)).toBeNull();
  });
});

describe('a parentOf with a cycle', () => {
  const cyclic: Record<string, string> = { a: 'b', b: 'a', x: 'a' };
  const cyclicParentOf = (id: string) => cyclic[id];

  it('throws from holderOf rather than walking forever', () => {
    expect(() => holderOf(new Set(['z']), 'x', cyclicParentOf)).toThrow(RangeError);
    expect(holderOf(new Set(['b']), 'x', cyclicParentOf)).toBe('b');
  });

  it('throws from outermost rather than walking forever', () => {
    expect(() => outermost(['x', 'z'], cyclicParentOf)).toThrow(/cycle/);
  });

  it('throws from outermost when the cycle runs through selected ids', () => {
    expect(() => outermost(['a', 'b'], cyclicParentOf)).toThrow(RangeError);
    expect(() => outermost(['a', 'z'], cyclicParentOf)).toThrow(RangeError);
    expect(() => outermost(['x', 'a'], cyclicParentOf)).toThrow(RangeError);
  });
});

describe('outermost over shared ancestry', () => {
  it('asks parentOf once per node however many listed ids share it', () => {
    // A chain n0 ← n1 ← … ← n199, every id listed.
    const ids = Array.from({ length: 200 }, (_, i) => `n${i}`);
    let calls = 0;
    const chain = (id: string) => { calls++; const i = Number(id.slice(1)); return i > 0 ? `n${i - 1}` : null; };
    expect(outermost([...ids].reverse(), chain)).toEqual(['n0']);
    expect(calls).toBeLessThanOrEqual(2 * ids.length);
  });
});

describe('an id in a tree is never null or undefined', () => {
  it('refuses either as an id type, since both mean a root has no parent', () => {
    // @ts-expect-error undefined is never an id, so it cannot be a selected root
    expect(holderOf(new Set([undefined]), undefined, () => null)).toBeNull();
    // @ts-expect-error nor can null
    const nullable: ParentOf<string | null> = () => null;
    expect(nullable('a')).toBeNull();
    // @ts-expect-error nor in outermost
    expect(outermost([null, 'a'], () => undefined)).toEqual([null, 'a']);
  });
});
