import { describe, expect, it } from 'vitest';
import { boxesMeet, createPlaneScheme, planeFloor } from './scheme';

describe('planeFloor', () => {
  const scheme = createPlaneScheme(256);

  it('holds a line of no width lying on a tile edge', () => {
    for (const bounds of [[0, 0, 0, 800], [1024, 0, 1024, 800], [0, 1024, 800, 1024]]) {
      const keys = planeFloor(scheme, 256, bounds);
      expect(keys.length).toBeGreaterThan(0);
      expect(keys.length).toBeLessThanOrEqual(2);
    }
  });
});

describe('planeFloor tile size', () => {
  it('throws when its tilePx is not the scheme\'s', () => {
    expect(() => planeFloor(createPlaneScheme(256), 512, [0, 0, 4000, 3000])).toThrow(RangeError);
    expect(planeFloor(createPlaneScheme(512), 512, [0, 0, 4000, 3000]).length).toBeGreaterThan(0);
  });
});

describe('planeFloor floorTiles', () => {
  const scheme = createPlaneScheme(256);

  it('throws for fewer than two tiles a side, which no level can promise a box straddling an edge', () => {
    expect(() => planeFloor(scheme, 256, [1900, 1900, 2500, 2500], 1)).toThrow(RangeError);
    expect(() => planeFloor(scheme, 256, [0, 0, 100, 100], Number.NaN)).toThrow(RangeError);
  });

  it('holds a box straddling tile edges in at most floorTiles a side', () => {
    for (const n of [2, 3, 4]) {
      const keys = planeFloor(scheme, 256, [1900, 1900, 2500, 2500], n);
      expect(new Set(keys.map((k) => k.x)).size).toBeLessThanOrEqual(n);
      expect(new Set(keys.map((k) => k.y)).size).toBeLessThanOrEqual(n);
    }
  });
});

describe('planeFloor fractional floorTiles', () => {
  it('holds the box in the whole tiles the limit allows', () => {
    const keys = planeFloor(createPlaneScheme(512), 512, [1000, 10, 2200, 20], 2.5);
    expect(new Set(keys.map((k) => k.x)).size).toBeLessThanOrEqual(2);
    expect(keys.every((k) => k.z === -2)).toBe(true);
  });
});

describe('planeFloor aligned boxes', () => {
  it('takes the level the span fills when the box meets no more than floorTiles a side there', () => {
    const keys = planeFloor(createPlaneScheme(512), 512, [0, 0, 512, 512], 2);
    expect(keys).toHaveLength(4);
    expect(keys.every((k) => k.z === 1)).toBe(true);
  });
});

describe('planeFloor points', () => {
  it('holds point-sized content', () => {
    const keys = planeFloor(createPlaneScheme(256), 256, [300, 300, 300, 300]);
    expect(keys).toEqual([{ z: 0, x: 1, y: 1 }]);
  });
});

describe('planeFloor far from the origin', () => {
  it('holds a line of no width at a large coordinate in at most floorTiles a side', () => {
    const scheme = createPlaneScheme(512);
    for (const bounds of [[1e15, 0, 1e15, 1], [0, -3e14, 1, -3e14]]) {
      const keys = planeFloor(scheme, 512, bounds);
      expect(keys.length).toBeGreaterThan(0);
      expect(new Set(keys.map((k) => k.x)).size).toBeLessThanOrEqual(2);
      expect(new Set(keys.map((k) => k.y)).size).toBeLessThanOrEqual(2);
    }
  });
});

describe('plane scheme levels deep past exact tile indices', () => {
  const scheme = createPlaneScheme(512);

  it('keeps the level where every tile index on screen is an exact integer', () => {
    for (const [x, ppu] of [[1, 2 ** 62], [1e6, 2 ** 50], [10, Infinity]] as const) {
      // At least an ulp across, so the box still has area where the screen's span rounds away: a box of none wants nothing.
      const across = (span: number) => Math.max(span, Math.abs(x) * 2 ** -50);
      const box = [x, x, x + across(800 / ppu), x + across(600 / ppu)];
      const z = scheme.levelFor({ box, pxPerUnit: ppu }, undefined);
      expect(Number.isFinite(z)).toBe(true);
      const keys = scheme.wanted({ box, pxPerUnit: ppu }, z);
      expect(keys.length).toBeGreaterThan(0);
      for (const { key } of keys) expect(Number.isSafeInteger(key.x) && Number.isSafeInteger(key.y)).toBe(true);
    }
  });

  it('keeps tile edges exact when tilePx is not a power of two', () => {
    // 500 = 125 · 4: an edge, index · 125 · 2^(2-z), is exact while index · 125 stays within 2^53.
    const odd = createPlaneScheme(500);
    const x = 3e14;
    const box = [x, x, x + 1e-3, x + 1e-3];
    const z = odd.levelFor({ box, pxPerUnit: Infinity }, undefined);
    for (const { key } of odd.wanted({ box, pxPerUnit: Infinity }, z)) {
      expect(Math.abs(key.x + 1) * 125).toBeLessThanOrEqual(2 ** 53);
    }
  });

  it('throws rather than walking tile indices that are not exact integers', () => {
    expect(() => scheme.keysMeeting([1, 1, 1.0000001, 1.0000001], 62)).toThrow(RangeError);
    expect(() => scheme.keysMeeting([0, 0, Infinity, 1], 0)).toThrow(RangeError);
  });

  it('throws rather than naming children whose indices are not exact integers', () => {
    const unit = createPlaneScheme(1);
    const [parent] = unit.keysMeeting([2 ** 52, 0, 2 ** 52 + 1, 1], 0);
    expect(parent).toEqual({ z: 0, x: 2 ** 52, y: 0 });
    expect(() => unit.childrenOf(parent!)).toThrow(RangeError);
    expect(new Set(unit.childrenOf({ z: 0, x: 2 ** 50, y: 0 }).map((k) => unit.idOf(k))).size).toBe(4);
  });

  it('holds a line far past exact indices at its own span\'s level', () => {
    const keys = planeFloor(scheme, 512, [1e18, 0, 1e18, 1]);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.length).toBeLessThanOrEqual(4);
  });
});

describe('boxes with a side of no length', () => {
  const scheme = createPlaneScheme(512);

  it('meet no tile, inside a tile or on its edge', () => {
    expect(scheme.keysMeeting([100, 0, 100, 200], 0)).toEqual([]);
    expect(scheme.keysMeeting([512, 0, 512, 200], 0)).toEqual([]);
    expect(scheme.shownCount!({ box: [100, 0, 100, 200], pxPerUnit: 1 }, 0)).toBe(0);
    expect(boxesMeet([10, 10, 10, 20], [0, 0, 512, 512], 2)).toBe(false);
    expect(boxesMeet([0, 0, 512, 512], [10, 10, 10, 20], 2)).toBe(false);
    expect(boxesMeet([10, 10, 11, 20], [0, 0, 512, 512], 2)).toBe(true);
  });
});

describe('createPlaneScheme.wanted for a collapsed view', () => {
  const plane = createPlaneScheme(256);
  for (const [name, box] of [['zero width', [10, 10, 10, 250]], ['zero height', [10, 10, 250, 10]], ['both', [10, 10, 10, 10]]] as const) {
    it(`wants no tile, ring or none, for a box of ${name}`, () => {
      expect(plane.wanted({ box, pxPerUnit: 1 }, 0)).toEqual([]);
      expect(plane.wanted({ box, pxPerUnit: 1, motion: [5, 0], ring: 2 }, 0)).toEqual([]);
    });
  }
});

describe('createPlaneScheme ring at very coarse levels', () => {
  it('surrounds the tile a small view lies in at every level', () => {
    const plane = createPlaneScheme(256);
    for (let z = 0; z >= -64; z--) expect(plane.wanted({ box: [10, 10, 20, 20], pxPerUnit: 1 }, z)).toHaveLength(9);
  });
});
