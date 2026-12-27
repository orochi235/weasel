import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TilePyramid, type TileBudget } from './pyramid';

const scheme = createPlaneScheme(256);
const many: TileBudget = { ms: Infinity, tiles: 1000, clock: () => 0 };
const A = scheme.idOf({ z: 1, x: 0, y: 0 });

function view(x: number, y: number): PlaneTileView {
  return { box: [x, y, x + 100, y + 100], pxPerUnit: 2 };
}

function setup() {
  return new TilePyramid<PlaneTileKey, PlaneTileView, number>({
    scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0, minCount: 1,
  });
}

/** Pan across views whose bakes all answer null, until the pyramid forgets the bakes asked before. */
function panAway(pyramid: TilePyramid<PlaneTileKey, PlaneTileView, number>, from: number): void {
  for (let i = 1; i <= 8; i++) pyramid.run(view(i * 100_000, 0), from + i, () => null, many);
}

describe('TilePyramid bakes out', () => {
  it('holds a bake stale when its own bake call edits the content before answering null', () => {
    const pyramid = setup();
    let edit = true;
    pyramid.run(view(10, 10), 0, (k) => {
      if (edit && scheme.idOf(k) === A) {
        edit = false;
        pyramid.dirtyAll();
      }
      return null;
    }, many);
    pyramid.run(view(10, 10), 1, () => 1, many);
    expect(pyramid.cache.get(A)?.stale).toBe(true);
  });

  it('holds a bake stale when an edit met it before a later poll, and it was forgotten after', () => {
    const pyramid = setup();
    pyramid.run(view(10, 10), 0, () => null, many);
    pyramid.dirty([20, 20, 30, 30]);
    pyramid.run(view(10, 10), 1, () => null, many);
    panAway(pyramid, 1);
    pyramid.run(view(10, 10), 20, () => 1, many);
    expect(pyramid.cache.get(A)?.stale).toBe(true);
  });

  it('takes a tile never asked for before as fresh after a forgotten bake and an edit', () => {
    const pyramid = setup();
    pyramid.run(view(10, 10), 0, () => null, many);
    panAway(pyramid, 0);
    pyramid.dirty([20, 20, 30, 30]);
    const frame = pyramid.run(view(-50_000, 0), 20, () => 1, many);
    expect(frame.stale).toHaveLength(0);
    expect(frame.pending).toBe(0);
  });

  it('holds a retried bake stale when an edit met it and it was forgotten, after an earlier stale arrival', () => {
    const pyramid = setup();
    pyramid.run(view(10, 10), 0, () => null, many);
    panAway(pyramid, 0);
    pyramid.dirty([20, 20, 30, 30]);
    pyramid.run(view(10, 10), 20, () => 1, many);
    expect(pyramid.cache.get(A)?.stale).toBe(true);
    pyramid.run(view(10, 10), 21, () => null, many);
    pyramid.run(view(10, 10), 22, () => null, many);
    pyramid.dirty([20, 20, 30, 30]);
    panAway(pyramid, 22);
    pyramid.run(view(10, 10), 40, () => 1, many);
    expect(pyramid.cache.get(A)?.stale).toBe(true);
  });

  it('takes tiles never asked for as fresh after many forgotten bakes and each of several edits', () => {
    const pyramid = setup();
    for (let i = 1; i <= 200; i++) pyramid.run(view(i * 100_000, 0), i, () => null, many);
    for (let edit = 0; edit < 3; edit++) {
      pyramid.dirtyAll();
      const frame = pyramid.run(view(-100_000 * (edit + 1), 0), 300 + edit, () => 1, many);
      expect(frame.stale).toHaveLength(0);
      expect(frame.pending).toBe(0);
    }
  });

  it('takes a restarted bake as fresh after many forgotten bakes and an edit', () => {
    const pyramid = setup();
    pyramid.run(view(10, 10), 0, () => null, many);
    for (let i = 1; i <= 200; i++) pyramid.run(view(i * 100_000, 0), i, () => null, many);
    pyramid.dirtyAll();
    pyramid.restartBake({ z: 1, x: 0, y: 0 });
    pyramid.run(view(10, 10), 300, () => 1, many);
    expect(pyramid.cache.get(A)?.stale).toBe(false);
  });
});

describe('TilePyramid bakes out, judged by their own tiles', () => {
  it('takes a long-out bake as fresh after an edit elsewhere, and stale after one that meets it', () => {
    const far = setup();
    far.run(view(10, 10), 0, () => null, many);
    panAway(far, 0);
    far.dirty([50_000, 50_000, 50_010, 50_010]);
    far.run(view(10, 10), 20, () => 1, many);
    expect(far.cache.get(A)?.stale).toBe(false);

    const near = setup();
    near.run(view(10, 10), 0, () => null, many);
    panAway(near, 0);
    near.dirty([20, 20, 30, 30]);
    near.run(view(10, 10), 20, () => 1, many);
    expect(near.cache.get(A)?.stale).toBe(true);
  });

  it('keeps no record of a bake whose first ask threw, so an edit after it leaves the next bake fresh', () => {
    const pyramid = setup();
    expect(() => pyramid.run(view(10, 10), 0, (k) => {
      if (scheme.idOf(k) === A) throw new Error('alloc');
      return null;
    }, many)).toThrow('alloc');
    pyramid.dirtyAll();
    pyramid.run(view(10, 10), 1, () => 1, many);
    expect(pyramid.cache.get(A)?.stale).toBe(false);
  });

  it('keeps the record of a bake already out when a later poll of it throws', () => {
    const pyramid = setup();
    pyramid.run(view(10, 10), 0, () => null, many);
    expect(() => pyramid.run(view(10, 10), 1, (k) => {
      if (scheme.idOf(k) === A) throw new Error('poll');
      return null;
    }, many)).toThrow('poll');
    pyramid.dirtyAll();
    pyramid.run(view(10, 10), 2, () => 1, many);
    expect(pyramid.cache.get(A)?.stale).toBe(true);
  });
});

describe('TilePyramid arrivals whose release runs caller code', () => {
  /** A held, an edit, its rebake out and met by a second edit: the next frame's bake answers `2` for it. */
  function metRebake(release: (pyramid: TilePyramid<PlaneTileKey, PlaneTileView, number>, p: number) => void) {
    const pyramid: TilePyramid<PlaneTileKey, PlaneTileView, number> = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: (p) => release(pyramid, p), floor: () => [], fadeMs: 0, minCount: 1,
    });
    pyramid.run(view(10, 10), 0, () => 1, many);
    pyramid.dirtyAll();
    pyramid.run(view(10, 10), 1, () => null, many);
    pyramid.run(view(10, 10), 2, () => null, many);
    pyramid.dirtyAll();
    pyramid.run(view(10, 10), 3, () => null, many);
    return pyramid;
  }

  it('installs a bake an edit met as stale even when releasing the payload it replaces throws', () => {
    const pyramid = metRebake((_, p) => { if (p === 1) throw new Error('release'); });
    expect(() => pyramid.run(view(10, 10), 4, () => 2, many)).toThrow('release');
    expect(pyramid.cache.get(A)?.payload).toBe(2);
    expect(pyramid.cache.get(A)?.stale).toBe(true);
  });

  it('holds nothing for a tile whose replaced payload\'s release cleared the pyramid', () => {
    let cleared = false;
    const pyramid = metRebake((py, p) => { if (p === 1 && !cleared) { cleared = true; py.clear(); } });
    const frame = pyramid.run(view(10, 10), 4, () => 2, many);
    expect(frame.draws.every((d) => pyramid.cache.get(d.tile.id) === d.tile)).toBe(true);
  });

  it('keeps a tile put again from inside the release fresh, not stale from the older bake', () => {
    let again = true;
    const pyramid = metRebake((py, p) => { if (p === 1 && again) { again = false; py.cache.put({ z: 1, x: 0, y: 0 }, 9, py.frame, 0); } });
    pyramid.run(view(10, 10), 4, () => 2, many);
    expect(pyramid.cache.get(A)?.payload).toBe(9);
    expect(pyramid.cache.get(A)?.stale).toBe(false);
  });
});

describe('TilePyramid pending, read after the bakes', () => {
  it('counts a visible tile an edit made stale during a neighbor\'s bake, and reaches zero once rebaked', () => {
    const pyramid = setup();
    const both: PlaneTileView = { box: [10, 10, 250, 100], pxPerUnit: 2, ring: 0 };
    const left: PlaneTileView = { box: [10, 10, 100, 100], pxPerUnit: 2, ring: 0 };
    let f = 0;
    for (; f < 3; f++) pyramid.run(left, f, () => 1, many);
    expect(pyramid.run(left, f++, () => 1, many).pending).toBe(0);
    const frame = pyramid.run(both, f++, (k) => {
      if (scheme.idOf(k) === '1/1/0') pyramid.dirty([20, 20, 30, 30]);
      return 1;
    }, many);
    expect(pyramid.cache.get(A)?.stale).toBe(true);
    expect(frame.pending).toBeGreaterThan(0);
    let last = frame;
    for (let i = 0; i < 4; i++) last = pyramid.run(both, f++, () => 1, many);
    expect(last.pending).toBe(0);
    expect(pyramid.cache.get(A)?.stale).toBe(false);
  });

  it('counts a visible tile a bake\'s own code removed', () => {
    const pyramid = setup();
    const both: PlaneTileView = { box: [10, 10, 250, 100], pxPerUnit: 2, ring: 0 };
    const left: PlaneTileView = { box: [10, 10, 100, 100], pxPerUnit: 2, ring: 0 };
    pyramid.run(left, 0, () => 1, many);
    const frame = pyramid.run(both, 1, (k) => {
      if (scheme.idOf(k) === '1/1/0') pyramid.clear();
      return 1;
    }, many);
    expect(pyramid.cache.get(A)).toBeUndefined();
    expect(frame.pending).toBeGreaterThan(0);
  });
});

describe('TilePyramid bakes it cannot size', () => {
  it('frees the payload, throws the sizing error, and bakes the tile again next frame', () => {
    const freed: number[] = [];
    let bad = true;
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => { if (bad) throw new Error('size'); return 1; }, release: (p) => { freed.push(p); }, floor: () => [], fadeMs: 0,
    });
    let made = 0;
    expect(() => pyramid.run(view(10, 10), 0, () => ++made, many)).toThrow('size');
    expect(freed).toEqual([1]);
    bad = false;
    expect(pyramid.run(view(10, 10), 1, () => ++made, many).pending).toBe(0);
    expect(pyramid.cache.get(A)?.payload).toBe(2);
  });
});

describe('TilePyramid bakes that edit a tile later in the order', () => {
  it('leaves it for its damage to hold still, still pending', () => {
    const pyramid = setup();
    const two: PlaneTileView = { box: [10, 10, 200, 100], pxPerUnit: 2, ring: 0 };
    let f = 0;
    for (; f < 2; f++) pyramid.run(two, f, () => 1, many);
    pyramid.dirtyAll();
    pyramid.run(two, f++, () => 1, { ...many, tiles: 0 });
    const asked: string[] = [];
    let edited = '';
    const first = pyramid.run(two, f++, (k) => {
      asked.push(scheme.idOf(k));
      if (asked.length === 1) {
        const other = k.x === 0 ? 1 : 0;
        edited = `1/${other}/0`;
        pyramid.dirty([other * 128 + 50, 50, other * 128 + 60, 60]);
      }
      return 2;
    }, many);
    expect(asked[0]).toMatch(/^1\//);
    expect(asked).not.toContain(edited);
    expect(first.baked).toBe(asked.length);
    expect(first.pending).toBeGreaterThan(0);
    asked.length = 0;
    const log = (k: PlaneTileKey) => { asked.push(scheme.idOf(k)); return 3; };
    pyramid.run(two, f++, log, many);
    expect(asked).toEqual([]);
    const last = pyramid.run(two, f++, log, many);
    expect(asked).toContain(edited);
    expect(last.pending).toBe(0);
  });
});
