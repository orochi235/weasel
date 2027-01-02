import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { PathBuilder } from './builder';
import { PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from '../commands';
import { pathFromD } from './pathFromD';
import { snipPathAt } from './snipPath';

const coords = (p: PolygonPath) => Array.from(p.coords);
const cmds = (p: PolygonPath) => Array.from(p.commands);
const walls = [pathFromD('M10 -10 V10'), pathFromD('M20 -10 V10')];

describe('snipPathAt', () => {
  const line = pathFromD('M0 0 H30');

  it('removes the piece between the two crossings around the probe', () => {
    const r = snipPathAt(line, walls, { x: 15, y: 1 })!;
    expect(coords(r.path)).toEqual([0, 0, 10, 0, 20, 0, 30, 0]);
    expect(cmds(r.path)).toEqual([PATH_M, PATH_L, PATH_M, PATH_L]);
    expect(coords(r.removed)).toEqual([10, 0, 20, 0]);
  });

  it('measures the radius after a per-axis scale, and cuts at the same place', () => {
    // 2 units above the line: 2 at scale 1, 8 at a y scale of 4.
    expect(snipPathAt(line, walls, { x: 15, y: 2 }, { radius: 3 })).not.toBeNull();
    expect(snipPathAt(line, walls, { x: 15, y: 2 }, { radius: 3, scale: { x: 1, y: 4 } })).toBeNull();
    const r = snipPathAt(line, walls, { x: 15, y: 2 }, { radius: 3, scale: { x: 4, y: 1 } })!;
    expect(coords(r.path)).toEqual([0, 0, 10, 0, 20, 0, 30, 0]);
  });

  it('removes from an end to the first crossing', () => {
    expect(coords(snipPathAt(line, walls, { x: 4, y: 0 })!.path)).toEqual([10, 0, 30, 0]);
  });

  it('removes a subpath touched only at its ends whole', () => {
    const r = snipPathAt(pathFromD('M10 0 H20'), walls, { x: 15, y: 0 })!;
    expect(r.path.commands).toHaveLength(0);
  });

  it('keeps the path\'s open fill when nothing is left', () => {
    const r = snipPathAt({ ...pathFromD('M10 0 H20'), openFill: 'none' }, walls, { x: 15, y: 0 })!;
    expect(r.path.commands).toHaveLength(0);
    expect(r.path.openFill).toBe('none');
  });

  it('keeps the subpaths it leaves in the path\'s own frame', () => {
    const far: PolygonPath = {
      kind: 'polygon', fillRule: 'nonzero',
      commands: Uint8Array.from([PATH_M, PATH_L, PATH_M, PATH_L, PATH_M, PATH_L]),
      coords: Float32Array.from([0, 0, 30, 0, 0, 20, 1, 20, 1e9, 40, 1e9 + 128, 40]),
    };
    const r = snipPathAt(far, [pathFromD('M10 -10 V10')], { x: 20, y: 0 })!;
    expect(r.path.origin).toBeUndefined();
    expect(coords(r.path)).toEqual([0, 0, 10, 0, 0, 20, 1, 20, 1e9, 40, 1e9 + 128, 40]);
  });

  it('cuts at the path crossing itself', () => {
    const loop = pathFromD('M0 0 L20 20 L20 0 L0 20');
    const r = snipPathAt(loop, [], { x: 20, y: 10 })!;
    expect(coords(r.path)).toEqual([0, 0, 10, 10, 10, 10, 0, 20]);
  });

  it('leaves a move-only subpath where it was', () => {
    const r = snipPathAt(pathFromD('M0 0 L100 0 M200 200'), [pathFromD('M50 -10 V10')], { x: 25, y: 0 })!;
    expect(cmds(r.path)).toEqual([PATH_M, PATH_L, PATH_M]);
    expect(coords(r.path)).toEqual([50, 0, 100, 0, 200, 200]);
  });

  it('declines when nothing crosses, or the probe is out of reach', () => {
    expect(snipPathAt(line, [], { x: 15, y: 0 })).toBeNull();
    expect(snipPathAt(line, walls, { x: 15, y: 6 }, { radius: 5 })).toBeNull();
  });

  it('opens a closed subpath, keeping the rest of the loop', () => {
    const square = pathFromD('M0 0 H30 V30 H0 Z');
    const cut = pathFromD('M15 -10 V40');
    const r = snipPathAt(square, [cut], { x: 25, y: 15 })!;
    expect(cmds(r.path)).not.toContain(PATH_Z);
    expect(coords(r.path)).toEqual([15, 30, 0, 30, 0, 0, 15, 0]);
  });

  it('splits a curve where it is cut, keeping it a curve', () => {
    const arc = pathFromD('M0 0 C0 20 30 20 30 0');
    const r = snipPathAt(arc, [pathFromD('M15 -10 V30')], { x: 25, y: 10 })!;
    expect(cmds(r.path)).toEqual([PATH_M, PATH_C]);
    expect(r.path.coords[6]).toBeCloseTo(15, 5);
  });

  it('removes one piece when the probe is nearest a crossing at an anchor', () => {
    const cutters = [pathFromD('M5 -5 L15 5'), pathFromD('M5 -10 V20'), pathFromD('M-10 5 H20')];
    const r = snipPathAt(pathFromD('M0 0 H10 V10'), cutters, { x: 12, y: -2 })!;
    expect(coords(r.path)).toEqual([0, 0, 10, 0, 10, 5, 10, 10]);
    expect(coords(r.removed)).toEqual([10, 0, 10, 5]);
  });

  it('removes a closed subpath crossed only at its nearest anchor once around', () => {
    const r = snipPathAt(pathFromD('M0 0 H10 V10 H0 Z'), [pathFromD('M5 -5 L15 5')], { x: 12, y: -2 })!;
    expect(r.path.commands).toHaveLength(0);
    expect(coords(r.removed)).toEqual([10, 0, 10, 10, 0, 10, 0, 0, 10, 0]);
  });
});

it('keeps an authored line back to the start on an untouched closed subpath', () => {
  const path = pathFromD('M0 0 H30 M40 0 L50 0 L45 10 L40 0 Z');
  const result = snipPathAt(path, walls, { x: 15, y: 0 })!;
  expect(cmds(result.path).slice(-5)).toEqual([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]);
});

it('keeps a crossing just before the seam distinct from the seam itself', () => {
  // Stored about (0, 0): a snip answers in its source's frame, and one centered on this outline steps by 1/32 here.
  const outline = new PathBuilder().setOrigin(0, 0).moveTo(0, 0).lineTo(0, 100).lineTo(1e6, 100).lineTo(1e6, 0).close().build();
  const cutters = [pathFromD('M-1 -1 L1 1'), pathFromD('M0.05 -1 V1')];
  const result = snipPathAt(outline, cutters, { x: 0.025, y: 0 })!;
  expect(result.path.commands.length).toBeGreaterThan(2);
  expect(cmds(result.removed)).toEqual([PATH_M, PATH_L]);
  expect(coords(result.removed)[0]).toBeCloseTo(0.05);
  expect(coords(result.removed)[2]).toBe(0);
});

it('removes a closed contour whole at a single nonbinary stop', () => {
  const path = pathFromD('M0 0 H100 V100 H0 Z');
  const result = snipPathAt(path, [pathFromD('M10 -5 V5')], { x: 5, y: 0 })!;
  expect(cmds(result.path)).toEqual([]);
  expect(coords(result.removed)).toEqual([10, 0, 100, 0, 100, 100, 0, 100, 0, 0, 10, 0]);
});

it('keeps short surviving runs in the source frame', () => {
  const path = { ...pathFromD('M0 0 H1'), coords: new Float32Array([0, 0, 1e6, 0]) };
  const result = snipPathAt(path, [pathFromD('M0.01 -1 V1 M10 -1 V1')], { x: 5, y: 0 })!;
  expect(coords(result.path)).toEqual([0, 0, Math.fround(0.01), 0, 10, 0, 1e6, 0]);
});

it('snips a quadratic as a quadratic even when another contour has corners', () => {
  const path: PolygonPath = {
    ...pathFromD('M0 0 Q10 10 20 0 M40 0 H60 V20 H40 Z'),
    corners: [null, null, { shape: 'round', radius: 4 }],
  };
  const result = snipPathAt(path, [pathFromD('M10 -5 V10')], { x: 5, y: 4 })!;
  expect(cmds(result.removed)).toEqual([PATH_M, PATH_Q]);
  expect(cmds(result.path).slice(0, 2)).toEqual([PATH_M, PATH_Q]);
});

it('selects a drawable dot before a farther stroke and requires contact with that dot', () => {
  for (const dot of ['M5 5 L5 5', 'M5 5 Z']) {
    const path = pathFromD(`${dot} M0 8 L10 8`);
    const probe = { x: 5, y: 5 };
    expect(snipPathAt(path, [pathFromD('M6 6 V10')], probe)).toBeNull();
    const result = snipPathAt(path, [pathFromD('M5 0 V10')], probe)!;
    expect(coords(result.removed)).toEqual([5, 5, 5, 5]);
    expect(coords(result.path)).toEqual([0, 8, 10, 8]);
  }
});

it('prefers a stroke with length when a dot lies on it', () => {
  const path = pathFromD('M5 5 L5 5 M0 5 H10');
  const result = snipPathAt(path, [pathFromD('M5 0 V10')], { x: 5, y: 5 })!;
  expect(coords(result.removed)).toEqual([5, 5, 10, 5]);
});

it('keeps the source frame while folding a retained snip corner', () => {
  const path: PolygonPath = {
    ...new PathBuilder().setOrigin(0, 0).moveTo(0, 0).lineTo(100, 0).lineTo(100, 60).lineTo(1e6, 60).build(),
    corners: [null, { shape: 'bevel', radius: 8 }],
  };
  const result = snipPathAt(path, [pathFromD('M0.01 -5 V5 M10 -5 V5')], { x: 5, y: 0 })!;
  expect(coords(result.path).slice(0, 4)).toEqual([0, 0, Math.fround(0.01), 0]);
  expect(result.path.corners).toContainEqual({ shape: 'bevel', radius: 8 });
});
