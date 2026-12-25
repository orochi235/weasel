import { describe, expect, it } from 'vitest';
import type { LayoutChild, LayoutContainer } from '@weasel-js/core';
import { nearestSnap } from '../snaps';
import { sequenceWithArrivals } from './arrivals';
import type { Sequencer } from './sequence';

type P = { x: number; y: number; width: number; height: number };

const box = (width: number, height: number): LayoutContainer => ({ id: 'C', bounds: { x: 0, y: 0, width, height } });
const child = (id: string, width: number, height: number): LayoutChild<P> => ({ id, pose: { x: 0, y: 0, width, height } });

/** Shelves left to right, wrapping at the container's width, refusing what runs past its height: a reject `pack`. */
function shelves(onPlace: () => void = () => {}): Sequencer<P> {
  return {
    snap: nearestSnap<P>(),
    labels: { drop: 'drop', shift: 'shift' },
    centerOf: (p) => ({ x: p.x + p.width / 2, y: p.y + p.height / 2 }),
    order: (_c, children) => [...children],
    place(container, sequence) {
      onPlace();
      const { width, height } = container.bounds;
      const out = new Map<string, P>();
      let x = 0;
      let y = 0;
      let shelf = 0;
      for (const c of sequence) {
        if (c.pose.width > width) return null;
        if (x > 0 && x + c.pose.width > width) {
          y += shelf;
          x = 0;
          shelf = 0;
        }
        out.set(c.id, { ...c.pose, x, y });
        x += c.pose.width;
        shelf = Math.max(shelf, c.pose.height);
      }
      return y + shelf > height ? null : out;
    },
  };
}

/** Every sequence inserting `joining` into `held` one at a time, at any index. */
function* insertions<T>(held: readonly T[], joining: readonly T[]): Generator<T[]> {
  if (joining.length === 0) {
    yield [...held];
    return;
  }
  for (let i = 0; i <= held.length; i++) {
    yield* insertions([...held.slice(0, i), joining[0]!, ...held.slice(i)], joining.slice(1));
  }
}

describe('sequenceWithArrivals', () => {
  it('lands a batch whose first arrival fits nowhere alone but whose final shelving does', () => {
    const seq = shelves();
    const container = box(10, 11);
    const held = [child('B', 6, 1), child('C', 4, 10), child('D', 5, 10)];
    const joining = [child('E', 1, 10), child('A', 4, 1)];
    for (let i = 0; i <= held.length; i++) {
      expect(seq.place(container, [...held.slice(0, i), joining[0]!, ...held.slice(i)])).toBeNull();
    }
    const got = sequenceWithArrivals(seq, container, held, joining);
    expect(got).not.toBeNull();
    expect(seq.place(container, got!)).not.toBeNull();
  });

  it('finds a sequence exactly when one holds every arrival, on small random batches', () => {
    let s = 7;
    const rand = (n: number) => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return 1 + (s % n);
    };
    const seq = shelves();
    const container = box(10, 8);
    for (let round = 0; round < 300; round++) {
      const held = Array.from({ length: rand(4) - 1 }, (_, i) => child(`h${i}`, rand(6), rand(5)));
      const joining = Array.from({ length: 1 + rand(2) }, (_, i) => child(`j${i}`, rand(6), rand(5)));
      if (seq.place(container, held) === null) continue;
      const any = [...insertions(held, joining)].some((q) => seq.place(container, q) !== null);
      const got = sequenceWithArrivals(seq, container, held, joining);
      expect(got !== null, `round ${round}`).toBe(any);
      if (got === null) continue;
      expect(seq.place(container, got)).not.toBeNull();
      expect(got.filter((c) => held.includes(c))).toEqual(held);
      expect(new Set(got)).toEqual(new Set([...held, ...joining]));
    }
  });

  it('spends at most its budget of place calls searching, and none for a single arrival', () => {
    let calls = 0;
    const seq = shelves(() => void calls++);
    const refusing: Sequencer<P> = { ...seq, place: (c, q) => (seq.place(c, q), null) };
    const held = Array.from({ length: 5000 }, (_, i) => child(`h${i}`, 1, 1));
    expect(sequenceWithArrivals(refusing, box(10, 10), held, [child('a', 1, 1)])).toBeNull();
    expect(calls).toBe(5001);
    calls = 0;
    expect(sequenceWithArrivals(refusing, box(10, 10), held, [child('a', 1, 1), child('b', 1, 1)])).toBeNull();
    // The first scan of the nearest-index pass, then the search.
    expect(calls - 5001).toBeGreaterThan(0);
    expect(calls - 5001).toBeLessThanOrEqual(4096);
  });
});
