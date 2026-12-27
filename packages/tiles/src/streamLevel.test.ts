import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView, type TileScheme } from './scheme';
import { TileStream } from './stream';
import { wantedUnderCount } from './streamLevel';

const plane = createPlaneScheme(256);

describe('TileStream level under fractional rings', () => {
  /** The level loads land at for `view` under `maxHeld`. */
  const levelLoaded = (v: PlaneTileView, maxHeld: number): number => {
    const started: PlaneTileKey[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme: plane, level: 0, maxConcurrent: 1000, maxHeld,
      load: (k) => { started.push(k); return new Promise(() => {}); },
      release: () => {},
    });
    stream.update(v);
    return started[0]!.z;
  };

  it('passes a coarser level wanting more tiles to reach one that fits', () => {
    // Level 0 wants two tiles here, level -1 four, and level -4 one.
    const v: PlaneTileView = { box: [1561.1, 1125.9, 1562.1, 1126.9], pxPerUnit: 1, ring: 0.25 };
    expect(plane.wanted(v, 0)).toHaveLength(2);
    expect(plane.wanted(v, -1)).toHaveLength(4);
    expect(levelLoaded(v, 1)).toBe(bruteForce(v, 1));
    expect(levelLoaded(v, 1)).toBeLessThan(-1);
  });

  /** The finest level at or coarser than 0 whose wanted tiles fit `cap`, or the finest of those wanting the fewest. */
  function bruteForce(v: PlaneTileView, cap: number): number {
    let best = 0, fewest = Infinity;
    for (let z = 0; z >= -64; z--) {
      const n = plane.wanted(v, z).length;
      if (n <= cap) return z;
      if (n < fewest) [best, fewest] = [z, n];
    }
    return best;
  }

  it('picks the finest level that fits, as a search of every level does, over varied views and rings', () => {
    let seed = 0x9e3779b9;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 300; i++) {
      // Clear of the axes, so some coarse level holds the view and its ring in a few tiles.
      const x = 100 + rand() * 20000, y = 100 + rand() * 20000;
      const w = 0.5 + rand() * 2000, h = 0.5 + rand() * 2000;
      const v: PlaneTileView = { box: [x, y, x + w, y + h], pxPerUnit: 2 ** (rand() * 4 - 3), ring: Math.round(rand() * 8) / 8 };
      // Under 9, a ring of 1 or more fits at no level.
      const cap = 1 + Math.floor(rand() * 48);
      // + 0 reads a level of -0, which `Math.ceil` gives for a scale just under 1, as 0.
      expect(levelLoaded(v, cap) + 0, JSON.stringify({ v, cap })).toBe(bruteForce(v, cap) + 0);
    }
  });
});

describe('the level of a view more than the cap at every level', () => {
  it('is the finest wanting the fewest, whatever the view\'s scale', () => {
    for (const pxPerUnit of [1, 0.5, 0.01]) {
      const wanted = wantedUnderCount(plane, { box: [10, 10, 20, 20], pxPerUnit }, 0, 8, true);
      expect(wanted).toHaveLength(9);
      expect(wanted[0]!.key.z).toBe(0);
    }
  });
});

describe('the level under a scheme that cannot name every level', () => {
  const view: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 };
  /** The plane scheme with only the levels `names` takes, with or without a `shownCount` that throws at the others. */
  const partial = (names: (z: number) => boolean, counts: boolean): TileScheme<PlaneTileKey, PlaneTileView> => {
    const check = (z: number) => { if (!names(z)) throw new RangeError(`no level ${z}`); };
    const { shownCount, ...rest } = plane;
    return {
      ...rest,
      wanted: (v, z) => (check(z), plane.wanted(v, z)),
      ...(counts ? { shownCount: (v: PlaneTileView, z: number) => (check(z), shownCount!(v, z)) } : {}),
    };
  };
  const levelOf = (scheme: TileScheme<PlaneTileKey, PlaneTileView>, v = view) => wantedUnderCount(scheme, v, 0, 9, true)[0]!.key.z;

  it.each([false, true])('is the first coarser one it can name, with a shownCount: %s', (counts) => {
    expect(levelOf(partial((z) => z <= -2, counts))).toBe(-2);
  });

  it.each([false, true])('is a finer one than the view\'s scale asks for where that is all it can name, with a shownCount: %s', (counts) => {
    expect(levelOf(partial((z) => z === 0, counts), { ...view, pxPerUnit: 0.1 })).toBe(0);
  });

  it('throws the scheme\'s own error where it can name none, and any other error at once', () => {
    expect(() => levelOf(partial(() => false, true))).toThrow('no level 0');
    let asked = 0;
    const broken = { ...plane, shownCount: undefined, wanted: () => { asked++; throw new TypeError('broken'); } };
    expect(() => levelOf(broken as unknown as typeof plane)).toThrow('broken');
    expect(asked).toBe(1);
  });
});

describe('a view asked for without its ring', () => {
  it('lists none of the ring for where a fling lands, and loads the same tiles from a scheme that lists it anyway', () => {
    const at: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 1 };
    const ahead: PlaneTileView = { box: [5010, 5010, 5020, 5020], pxPerUnit: 1, ring: 5 };
    const loaded = (scheme: TileScheme<PlaneTileKey, PlaneTileView>) => {
      const started: string[] = [];
      new TileStream<PlaneTileKey, PlaneTileView, string>({
        scheme, level: 0, maxConcurrent: 1000, load: (k) => { started.push(plane.idOf(k)); return new Promise(() => {}); }, release: () => {},
      }).update(at, ahead);
      return started;
    };
    let ringsListed = 0;
    const counting: typeof plane = {
      ...plane,
      wanted: (v, z, ring) => {
        const ws = plane.wanted(v, z, ring);
        if (v === ahead) ringsListed += ws.filter((w) => w.ring).length;
        return ws;
      },
    };
    const started = loaded(counting);
    expect(ringsListed).toBe(0);
    expect(started).toHaveLength(10);
    expect(loaded({ ...plane, wanted: (v, z) => plane.wanted(v, z) })).toEqual(started);
  });
});
