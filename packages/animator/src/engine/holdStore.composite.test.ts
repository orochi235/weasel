import { describe, expect, it } from 'vitest';
import { createHoldStore } from './holdStore';

function rig(committed: number[]) {
  const n = committed.length;
  const store = createHoldStore(n, 1, (_, out, at) => out.set(committed, at));
  const hold = (v: number[], w = 1, composite?: 'replace' | 'add') => {
    const layer = store.free(0);
    store.join(layer, 0, { value: (out, at) => out.set(v, at), weight: () => w, fixed: true, composite });
    return layer;
  };
  const shown = (): number[] => {
    store.refold(0);
    return committed.map((c, a) => c + store.delta[a]!);
  };
  return { store, hold, shown, cover: () => Array.from(store.cover.subarray(0, n)) };
}

describe('holds that composite onto those under them', () => {
  it('lays a replacing hold over the ones before it, by its weight', () => {
    const r = rig([0]);
    r.hold([10]);
    r.hold([30], 1, 'replace');
    expect(r.shown()[0]).toBeCloseTo(30, 9);
    const s = rig([0]);
    s.hold([10]);
    s.hold([30], 0.25, 'replace');
    expect(s.shown()[0]).toBeCloseTo(15, 9);
    expect(s.cover()).toEqual([1]);
  });

  it('adds an adding hold onto what the holds before it show, the committed value showing through it alone', () => {
    const r = rig([5]);
    const add = r.hold([3], 0.5, 'add');
    expect(r.shown()[0]).toBeCloseTo(6.5, 9);
    expect(r.cover()).toEqual([0]);
    r.store.part(add, 0);
    r.hold([20]);
    r.hold([3], 1, 'add');
    expect(r.shown()[0]).toBeCloseTo(23, 9);
  });

  it('hides an adding hold under a replacing one that came after it', () => {
    const r = rig([0]);
    r.hold([10]);
    r.hold([3], 1, 'add');
    r.hold([7], 1, 'replace');
    expect(r.shown()[0]).toBeCloseTo(7, 9);
  });

  it('still mixes holds that do not composite as alternatives, among neighbors', () => {
    const r = rig([0]);
    r.hold([10]);
    r.hold([30]);
    r.hold([1], 1, 'add');
    expect(r.shown()[0]).toBeCloseTo(21, 9);
  });

  it('folds by join order, not by which layer a hold was put in', () => {
    const r = rig([0]);
    // A layer of its own outlives its rows, as a pooled one does not.
    const first = r.store.layer();
    r.store.join(first, 0, { value: (out, at) => out.set([10], at), weight: () => 1, fixed: true });
    const top = r.hold([30], 1, 'replace');
    r.store.part(first, 0);
    // Rejoining puts it on top, though its layer was made first.
    r.store.join(first, 0, { value: (out, at) => out.set([50], at), weight: () => 1, fixed: true, composite: 'replace' });
    expect(r.shown()[0]).toBeCloseTo(50, 9);
    r.store.part(first, 0);
    expect(r.shown()[0]).toBeCloseTo(30, 9);
    r.store.part(top, 0);
    expect(r.shown()[0]).toBe(0);
  });
});
