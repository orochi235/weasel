import { describe, it, expect } from 'vitest';
import type { IdBuffer } from '@weasel-js/renderer';
import { pixelPickEvery } from './pixelPick';
import type { ScenePickIds } from './scenePickIds';

const names: Record<number, string> = { 1: 'back', 2: 'front' };
const ids = { idOfPickId: (n: number) => names[n] ?? null } as unknown as ScenePickIds;
const order: Record<string, number> = { back: 0, front: 1 };

describe('pixelPickEvery', () => {
  it('returns its hits back-to-front when a later pass cannot read', () => {
    let pass = 0;
    // Buffer order puts the front node first; the second pass has nothing to read.
    const readIds = (): IdBuffer | null =>
      pass++ === 0 ? ({ x: 0, y: 0, width: 2, height: 1, data: new Uint32Array([2, 1]) } as unknown as IdBuffer) : null;
    expect(pixelPickEvery(readIds, ids, { x: 0, y: 0 }, 1, (id) => order[id]!)).toEqual(['back', 'front']);
  });
});

describe('pixelPickEvery, a pixel at a time', () => {
  /** A reader over fixed per-pixel stacks, topmost first, counting its reads. */
  const reader = (stacks: readonly (readonly number[])[]) => {
    const reads: (ReadonlySet<number> | undefined)[] = [];
    const readIds = (_rect: unknown, options?: { exclude?: ReadonlySet<number> }): IdBuffer => {
      reads.push(options?.exclude);
      const data = stacks.map((stack) => stack.find((id) => !options?.exclude?.has(id)) ?? 0);
      return { x: 0, y: 0, width: stacks.length, height: 1, data: new Uint32Array(data) } as unknown as IdBuffer;
    };
    return { readIds, reads };
  };
  const named: Record<number, string> = { 1: 'a', 2: 'b' };
  const pickIds = { idOfPickId: (n: number) => named[n] ?? null } as unknown as ScenePickIds;

  it('orders a node over another off the point though it also shows alone, against authored order', () => {
    // b alone at the left, nothing at the point, a over b at the right; authored order puts b above a.
    const { readIds, reads } = reader([[2], [], [1, 2]]);
    expect(pixelPickEvery(readIds, pickIds, { x: 1, y: 0 }, 1, (id) => ({ a: 0, b: 1 })[id]!)).toEqual(['b', 'a']);
    expect(reads.length).toBe(4);
  });

  it('reads a lone node twice and a stack of two three times', () => {
    const one = reader([[1], [1], [1]]);
    expect(pixelPickEvery(one.readIds, pickIds, { x: 1, y: 0 }, 1, () => 0)).toEqual(['a']);
    expect(one.reads.length).toBe(2);
    const two = reader([[1, 2], [1, 2], [1, 2]]);
    expect(pixelPickEvery(two.readIds, pickIds, { x: 1, y: 0 }, 1, (id) => ({ a: 1, b: 0 })[id]!)).toEqual(['b', 'a']);
    expect(two.reads.length).toBe(3);
  });

  it('takes the order at the pointer when the read is clipped at an edge', () => {
    const { readIds } = reader([[1, 2], [], [], [2, 1], [], [], []]);
    expect(pixelPickEvery(readIds, pickIds, { x: 0.25, y: 0.5 }, 6, () => 0)).toEqual(['b', 'a']);
  });

  it('takes the nearer pixel\'s order where two disagree', () => {
    // At the point a is over b; two pixels away b is over a.
    const { readIds } = reader([[2, 1], [], [1, 2], [], []]);
    expect(pixelPickEvery(readIds, pickIds, { x: 2, y: 0 }, 2, () => 0)).toEqual(['b', 'a']);
  });
});
