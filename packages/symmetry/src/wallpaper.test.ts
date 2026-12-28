import { describe, expect, it } from 'vitest';
import { transformPoint, multiply, type Affine } from '@weasel-js/geom';
import { DEFAULT_SYMMETRY, SYMMETRY_KINDS, symmetryTransforms, type SymmetryKind, type SymmetrySpec } from './kinds';
import { MAX_WALLPAPER_COPIES, WALLPAPER_GROUPS, latticePoints, wallpaperGroupOf, wallpaperSpec, type WallpaperGroup } from './wallpaper';

const C = { x: 40, y: -25 };
const ID: Affine = [1, 0, 0, 1, 0, 0];
const square = (over: Partial<SymmetrySpec> = {}): SymmetrySpec => ({
  ...DEFAULT_SYMMETRY, kind: 'wallpaper', cell: 'none', angle: 0, spacing: 100, rowAngle: Math.PI / 2, rowSpacing: 100,
  extent: { x: -150, y: -150, width: 300, height: 300 }, ...over,
});
const at = (m: Affine, x: number, y: number) => {
  const [px, py] = transformPoint(m, x, y);
  return { x: Math.round(px * 1e6) / 1e6, y: Math.round(py * 1e6) / 1e6 };
};
const key = (m: Affine) => m.map((v) => Math.round(v * 1e4) / 1e4 + 0).join(',');
const same = (a: Affine, b: Affine) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

/** `ms` bucketed by where each takes the origin, to find one close to an affine quickly. */
function lookup(ms: Affine[]): (m: Affine) => boolean {
  const cell = (v: number) => Math.floor(v / 10);
  const buckets = new Map<string, Affine[]>();
  for (const m of ms) {
    const k = `${cell(m[4])},${cell(m[5])}`;
    buckets.set(k, [...(buckets.get(k) ?? []), m]);
  }
  return (m) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (buckets.get(`${cell(m[4]) + dx},${cell(m[5]) + dy}`)?.some((n) => same(n, m))) return true;
      }
    }
    return false;
  };
}

describe('wallpaper', () => {
  it('visits the points inside an extent on a strongly skewed lattice', () => {
    const spec = square({ ...DEFAULT_SYMMETRY, kind: 'wallpaper', angle: 0, spacing: 120, rowSpacing: 120, rowAngle: 0.001 });
    const { x, y, width, height } = spec.extent;
    const expected: Array<{ i: number; j: number; x: number; y: number }> = [];
    for (let j = -3000; j <= 3000; j++) {
      for (let i = -j - 4; i <= -j + 4; i++) {
        const px = i * spec.spacing + j * (Math.cos(spec.rowAngle) * spec.rowSpacing);
        const py = j * (Math.sin(spec.rowAngle) * spec.rowSpacing);
        if (px >= x && px <= x + width && py >= y && py <= y + height) expected.push({ i, j, x: px, y: py });
      }
    }
    const nearest = expected.map((point, index) => ({ index, distance: Math.hypot(point.x, point.y) }))
      .sort((a, b) => a.distance - b.distance).slice(0, MAX_WALLPAPER_COPIES + 1);
    const kept = new Set(nearest.map(({ index }) => index));
    expect(latticePoints(spec)).toEqual(expected.filter((_, index) => kept.has(index)));
  });

  it('copies to every lattice point inside the extent, the original\'s left out', () => {
    const ms = symmetryTransforms(square(), C);
    expect(ms).toHaveLength(8);
    const spots = ms.map((m) => at(m, C.x, C.y));
    expect(spots).toContainEqual({ x: C.x + 100, y: C.y - 100 });
    expect(spots).toContainEqual({ x: C.x - 100, y: C.y + 100 });
    expect(spots).not.toContainEqual(C);
  });

  it('fills an extent offset from the center, and none beyond it', () => {
    const ms = symmetryTransforms(square({ extent: { x: -50, y: -50, width: 400, height: 100 } }), C);
    expect(ms.map((m) => at(m, C.x, C.y))).toEqual([1, 2, 3].map((k) => ({ x: C.x + 100 * k, y: C.y })));
  });

  it('steps along the angle and rows along the row angle', () => {
    const spec = square({ angle: Math.PI / 2, rowAngle: Math.PI / 3, rowSpacing: 50, extent: { x: -1, y: -1, width: 200, height: 200 } });
    const pts = latticePoints(spec).map((p) => ({ i: p.i, j: p.j }));
    expect(pts).toContainEqual({ i: 1, j: 0 });
    const p = latticePoints(spec).find((q) => q.i === 1 && q.j === 0)!;
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(100);
  });

  it('draws the cell\'s kind about each lattice point', () => {
    const ms = symmetryTransforms(square({ cell: 'point', extent: { x: -50, y: -50, width: 200, height: 100 } }), C);
    expect(ms).toHaveLength(3);
    expect(ms.map((m) => at(m, C.x + 10, C.y + 3))).toEqual([
      { x: C.x - 10, y: C.y - 3 }, { x: C.x + 110, y: C.y + 3 }, { x: C.x + 90, y: C.y - 3 },
    ]);
  });

  it('draws the cell about the original when the extent leaves it out, as the guide and the edit symmetries do', () => {
    const spec = square({ cell: 'point', extent: { x: 50, y: -50, width: 200, height: 100 } });
    const ms = symmetryTransforms(spec, C);
    expect(ms.map((m) => at(m, C.x + 10, C.y + 3))).toContainEqual({ x: C.x - 10, y: C.y - 3 });
    expect(ms).toHaveLength(5);
  });

  it('turns the cell by its own angle from the lattice\'s', () => {
    const [m] = symmetryTransforms(square({ cell: 'mirror', cellAngle: Math.PI / 2, extent: { x: -1, y: -1, width: 2, height: 2 } }), C);
    expect(at(m, C.x + 10, C.y + 3)).toEqual({ x: C.x - 10, y: C.y + 3 });
  });

  it('mirrors every other column across the row it steps along under glide', () => {
    const ms = symmetryTransforms(square({ glide: true, extent: { x: -50, y: -50, width: 300, height: 100 } }), C);
    expect(ms.map((m) => at(m, C.x, C.y + 5))).toEqual([{ x: C.x + 100, y: C.y - 5 }, { x: C.x + 200, y: C.y + 5 }]);
  });

  it('mirrors every other row instead under glideRows, putting the glide axes between rows', () => {
    const ms = symmetryTransforms(square({ glide: true, glideRows: true, extent: { x: -50, y: -50, width: 200, height: 200 } }), C);
    expect(ms.map((m) => at(m, C.x, C.y + 5))).toEqual([
      { x: C.x + 100, y: C.y + 5 }, { x: C.x, y: C.y + 95 }, { x: C.x + 100, y: C.y + 95 },
    ]);
  });

  it('draws nothing from a lattice that has collapsed onto a line', () => {
    expect(symmetryTransforms(square({ rowAngle: 0 }), C)).toEqual([]);
    expect(symmetryTransforms(square({ spacing: 0 }), C)).toEqual([]);
  });

  it('draws a small lattice as it draws the same lattice scaled up', () => {
    const k = 1e-7;
    const small = square({ spacing: 100 * k, rowSpacing: 100 * k, extent: { x: -150 * k, y: -150 * k, width: 300 * k, height: 300 * k } });
    expect(latticePoints(small).map((p) => [p.i, p.j])).toEqual(latticePoints(square()).map((p) => [p.i, p.j]));
  });

  it(`stops at ${MAX_WALLPAPER_COPIES} copies, keeping the ones nearest the center`, () => {
    const ms = symmetryTransforms(square({ cell: 'radial', count: 4, spacing: 2, rowSpacing: 2 }), C);
    expect(ms.length).toBeLessThanOrEqual(MAX_WALLPAPER_COPIES);
    expect(ms.length).toBeGreaterThan(MAX_WALLPAPER_COPIES - 8);
    const far = Math.max(...ms.map((m) => at(m, C.x, C.y)).map((p) => Math.hypot(p.x - C.x, p.y - C.y)));
    expect(far).toBeLessThan(40);
  });

  it('is not a finite group, but its cell is, and that is what an edit keeps', () => {
    const spec = square({ cell: 'kaleidoscope', count: 4 });
    expect(SYMMETRY_KINDS.wallpaper.pointGroup(spec, C)).toHaveLength(7);
    expect(SYMMETRY_KINDS.repeat.pointGroup(spec, C)).toEqual([]);
    for (const kind of ['mirror', 'both', 'point', 'radial', 'kaleidoscope'] as SymmetryKind[]) {
      const s = { ...spec, kind };
      expect(SYMMETRY_KINDS[kind].pointGroup(s, C).map(key)).toEqual(symmetryTransforms(s, C).map(key));
    }
  });
});

describe('WALLPAPER_GROUPS', () => {
  it.each(Object.keys(WALLPAPER_GROUPS) as WallpaperGroup[])(
    '%s is a group: near the center, every product of two copies is the original or another copy',
    (name) => {
      const spec: SymmetrySpec = {
        ...DEFAULT_SYMMETRY, angle: 0.3, ...wallpaperSpec(name, 50), extent: { x: -400, y: -400, width: 800, height: 800 },
      };
      const all = [ID, ...symmetryTransforms(spec, C)];
      const has = lookup(all);
      const near = all.filter((m) => Math.hypot(m[4] - C.x, m[5] - C.y) < 120);
      for (const a of near) {
        for (const b of near) expect(has(multiply(a, b)), name).toBe(true);
      }
    },
  );

  it('names all seventeen groups', () => {
    expect(Object.keys(WALLPAPER_GROUPS).sort()).toEqual([
      'cm', 'cmm', 'p1', 'p2', 'p3', 'p31m', 'p3m1', 'p4', 'p4g', 'p4m', 'p6', 'p6m', 'pg', 'pgg', 'pm', 'pmg', 'pmm',
    ]);
  });

  /** The reflections and the 4-fold turns among `name`'s copies near the center. */
  function opposites(name: WallpaperGroup) {
    const spec: SymmetrySpec = {
      ...DEFAULT_SYMMETRY, angle: 0.3, ...wallpaperSpec(name, 50), extent: { x: -400, y: -400, width: 800, height: 800 },
    };
    const near = symmetryTransforms(spec, C).filter((m) => Math.hypot(m[4] - C.x, m[5] - C.y) < 200);
    const flips = near.filter((m) => m[0] * m[3] - m[1] * m[2] < 0);
    // A reflection's square is the identity; a glide's is a translation.
    const mirrors = flips.filter((m) => same(multiply(m, m), ID));
    // A quarter turn fixes one point, which is where it turns about.
    const quarters = near.filter((m) => Math.abs(m[0]) < 1e-9 && m[0] * m[3] - m[1] * m[2] > 0);
    const centers = quarters.map((m) => {
      const [a, b, c, d, e, f] = m;
      const det = (1 - a) * (1 - d) - b * c;
      return { x: ((1 - d) * e + c * f) / det, y: (b * e + (1 - a) * f) / det };
    });
    return { flips, mirrors, centers };
  }

  it('pgg reflects only by glides', () => {
    const { flips, mirrors } = opposites('pgg');
    expect(flips.length).toBeGreaterThan(0);
    expect(mirrors).toEqual([]);
  });

  it('p4g has mirrors, and none of them passes through a quarter turn\'s center', () => {
    const { mirrors, centers } = opposites('p4g');
    expect(mirrors.length).toBeGreaterThan(0);
    expect(centers.length).toBeGreaterThan(0);
    for (const m of mirrors) {
      for (const c of centers) expect(at(m, c.x, c.y)).not.toEqual(at(ID, c.x, c.y));
    }
  });
});

describe('latticePoints, past the index search', () => {
  const strip = (x: number, width: number) =>
    square({ spacing: 20, rowSpacing: 20, extent: { x, y: 0, width, height: 0 } });

  it('finds every point of a long strip under the copy cap', () => {
    expect(latticePoints(strip(-15000, 30000))).toHaveLength(1501);
  });

  it('finds the points of an extent far from the center', () => {
    expect(latticePoints(strip(12000, 1000))).toHaveLength(51);
  });

  it('keeps the points nearest the center past its limit, in lattice order, the earlier kept on a tie', () => {
    const dense = square({ spacing: 1, rowSpacing: 1, extent: { x: -360, y: -240, width: 720, height: 480 } });
    const all = latticePoints(dense, Infinity);
    const byDistance = [...all].sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
    for (const limit of [0, 1, 4, 5, 4097]) {
      const kept = new Set(byDistance.slice(0, limit));
      expect(latticePoints(dense, limit)).toEqual(all.filter((p) => kept.has(p)));
    }
  });

  it('reads an extent given from its far corner as the same box', () => {
    const box = { x: -360, y: -240, width: 720, height: 480 };
    const flipped = { x: 360, y: 240, width: -720, height: -480 };
    expect(latticePoints(square({ extent: flipped }))).toEqual(latticePoints(square({ extent: box })));
    expect(latticePoints(square({ extent: box })).length).toBeGreaterThan(1);
  });

  it('measures each side of the extent against its own size, so a wide one admits no row past its thin edge', () => {
    const thin = square({ spacing: 1000, rowSpacing: 0.0005, extent: { x: 0, y: 0.0002, width: 1_000_000, height: 0.0001 } });
    expect(latticePoints(thin)).toEqual([]);
  });

  it('searches past the budget by world distance, so a near point on a long index axis is kept', () => {
    const fine = square({ spacing: 1, rowSpacing: 0.001, extent: { x: -600, y: -1, width: 1200, height: 2 } });
    const kept = latticePoints(fine);
    expect(kept.some((p) => p.i === 0 && p.j === 513)).toBe(true);
    const far = Math.max(...kept.map((p) => Math.hypot(p.x, p.y)));
    expect(kept.every((p) => Math.abs(p.i) <= Math.ceil(far))).toBe(true);
  });
});

describe('wallpaperGroupOf', () => {
  it('names every group back from the spec it makes, at any spacing and whatever else the spec holds', () => {
    for (const name of Object.keys(WALLPAPER_GROUPS) as WallpaperGroup[]) {
      for (const spacing of [10, 120, 333.3]) {
        expect(wallpaperGroupOf(square({ count: 7, angle: 0.4, ...wallpaperSpec(name, spacing) })), `${name} at ${spacing}`).toBe(name);
      }
    }
  });

  it('names no group for an edited preset or a kind that is not a wallpaper', () => {
    expect(wallpaperGroupOf(square({ ...wallpaperSpec('p4m', 120), rowSpacing: 121 }))).toBeNull();
    expect(wallpaperGroupOf(square({ ...wallpaperSpec('p6m', 120), count: 5 }))).toBeNull();
    expect(wallpaperGroupOf({ ...square(wallpaperSpec('p4m', 120)), kind: 'repeat' })).toBeNull();
  });
});

