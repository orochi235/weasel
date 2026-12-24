import { describe, it, expect } from 'vitest';
import { PathBuilder } from './builder';
import { transformPath } from './transformPath';
import { boundsOfPath } from './bounds';
import { tessellate } from '../tessellate/tessellate';
import type { PolygonPath } from '../path';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { CornerSpec } from './cornerSpec';
import { pathFromD } from './pathFromD';
import { joinPaths, joinPathsFrom, worldCoords } from './pathOrigin';

const FAR = 262_144;

/** A unit square at `FAR + 0.3`, measured from `(FAR, 0)`. */
const square = (): PolygonPath => new PathBuilder().setOrigin(FAR, 0)
  .moveTo(FAR + 0.3, 1).lineTo(FAR + 1.3, 1).lineTo(FAR + 1.3, 2).lineTo(FAR + 0.3, 2).close().build();

describe('a path measured from an origin', () => {
  it('keeps a fraction a float32 coordinate that far out could not', () => {
    const p = square();
    expect(p.origin).toEqual({ x: FAR, y: 0 });
    expect(p.coords[0]).toBeCloseTo(0.3, 6);
    expect(Math.abs(Math.fround(FAR + 0.3) - (FAR + 0.3))).toBeGreaterThan(0.01);
  });

  it('re-measures points already given when the origin moves, and drops a zero origin', () => {
    const b = new PathBuilder().moveTo(5, 6).setOrigin(4, 4).lineTo(7, 8);
    expect(Array.from(b.build().coords)).toEqual([1, 2, 3, 4]);
    const back = b.setOrigin(0, 0).build();
    expect(back.origin).toBeUndefined();
    expect(Array.from(back.coords)).toEqual([5, 6, 7, 8]);
  });

  it('carries the origin through PathBuilder.fromPath', () => {
    const p = PathBuilder.fromPath(square()).lineTo(FAR + 0.5, 3).build();
    expect(p.origin).toEqual({ x: FAR, y: 0 });
    expect(p.coords.at(-2)).toBeCloseTo(0.5, 6);
  });

  it('bounds the path where the origin puts it', () => {
    const b = boundsOfPath(square());
    expect(b.x - FAR).toBeCloseTo(0.3, 6);
    expect(b.y).toBe(1);
    expect(b.width).toBeCloseTo(1, 6);
  });

  it('moves the origin under a transform and maps the offsets by its linear part', () => {
    const t = transformPath(square(), [0, 1, -1, 0, 10, 20]) as PolygonPath;
    // A quarter turn takes (x, y) to (-y, x), then the translation.
    expect(t.origin).toEqual({ x: 10, y: FAR + 20 });
    expect(t.coords[0]).toBeCloseTo(-1, 6);
    expect(t.coords[1]).toBeCloseTo(0.3, 6);
  });

  it('tessellates the offsets and hands the mesh the origin', () => {
    const p = square();
    const mesh = tessellate(p);
    expect(mesh.origin).toBe(p.origin);
    expect(Math.min(...Array.from(mesh.vertices).filter((_, i) => i % 2 === 0))).toBeCloseTo(0.3, 6);
  });
});

describe('joinPaths with a part that opens without an M', () => {
  const bare = (commands: number[], coords: number[], extra: Partial<PolygonPath> = {}): PolygonPath =>
    ({ kind: 'polygon', commands: Uint8Array.from(commands), coords: Float32Array.from(coords), fillRule: 'nonzero', ...extra });

  it('starts the part at its own start, not where the part before left the pen', () => {
    const joined = joinPaths([pathFromD('M20 0 L30 0'), bare([PATH_L], [10, 0])]);
    expect(Array.from(joined.commands)).toEqual([PATH_M, PATH_L, PATH_M, PATH_L]);
    expect(Array.from(joined.coords)).toEqual([20, 0, 30, 0, 0, 0, 10, 0]);
  });

  it('starts it at its own origin, and moves its corner specs past the M it gains', () => {
    const spec: CornerSpec = { shape: 'round', radius: 2 };
    const part = bare([PATH_L, PATH_L], [10, 0, 10, 10], { origin: { x: 5, y: 5 }, corners: [spec] });
    const joined = joinPaths([pathFromD('M20 0 L30 0'), part]);
    expect(Array.from(worldCoords(joined)).slice(4, 6)).toEqual([5, 5]);
    expect(joined.corners).toEqual([null, null, null, spec]);
  });

  it('drops a later part\'s leading close, which would close the part before', () => {
    const joined = joinPaths([pathFromD('M20 0 L30 0'), bare([PATH_Z, PATH_M, PATH_L], [0, 0, 10, 0])]);
    expect(Array.from(joined.commands)).toEqual([PATH_M, PATH_L, PATH_M, PATH_L]);
  });

  it('drops the first part\'s leading close too, so rebasing it adds no closed dot', () => {
    const joined = joinPaths([bare([PATH_Z, PATH_M, PATH_L], [1, 0, 2, 0]), pathFromD('M100000 0 L100001 0')]);
    expect(joined.origin).toBeDefined();
    expect(Array.from(joined.commands)).toEqual([PATH_M, PATH_L, PATH_M, PATH_L]);
    expect(Array.from(worldCoords(joined)).slice(0, 4)).toEqual([1, 0, 2, 0]);
  });
});

it('renumbers corner specs after a rebased closing curve folds onto its start', () => {
  const loop = new PathBuilder().setOrigin(100000, 0)
    .moveTo(100000, 0).curveTo(100005, 0, 100005, 10, 100000.001, 0).close().build();
  const corner = { shape: 'round', radius: 2 } as const;
  const line = { ...new PathBuilder().moveTo(0, 0).lineTo(2, 0).build(), corners: [corner] };
  expect(joinPathsFrom([loop, line], undefined).corners).toEqual([null, corner]);
});

it('takes the open fill rule from an open contour that draws a segment', () => {
  const dot = { ...new PathBuilder().moveTo(0, 0).build(), openFill: 'none' } as const;
  const triangle = { ...new PathBuilder().moveTo(0, 0).lineTo(5, 0).lineTo(5, 5).build(), openFill: 'close' } as const;
  expect(joinPaths([dot, triangle]).openFill).toBe('close');
});

it('keeps an explicit open fill rule whichever order an inheriting part is joined in', async () => {
  const { setDefaultOpenFill } = await import('../openFill');
  const tri = () => new PathBuilder().moveTo(0, 0).lineTo(5, 0).lineTo(5, 5).build();
  const explicit = { ...tri(), openFill: 'close' } as const;
  try {
    expect(joinPaths([tri(), explicit]).openFill).toBe('close');
    expect(joinPaths([explicit, tri()]).openFill).toBe('close');
    expect(joinPaths([tri(), tri()]).openFill).toBeUndefined();
    setDefaultOpenFill('none');
    expect(joinPaths([explicit, { ...tri(), openFill: 'none' }]).openFill).toBe('close');
  } finally {
    setDefaultOpenFill('close');
  }
});

it('picks the joined origin to hold the start of a part that opens with a drawing command', () => {
  const near = new PathBuilder().moveTo(0, 0).lineTo(1, 0).build();
  const implicit: PolygonPath = {
    kind: 'polygon', commands: new Uint8Array([PATH_L]), coords: new Float32Array([-1_000_000, 0]),
    fillRule: 'nonzero', origin: { x: 1_000_000.03125, y: 0 },
  };
  const w = worldCoords(joinPaths([near, implicit]));
  expect(w[4]).toBeCloseTo(1_000_000.03125, 6);
  expect(w[6]).toBeCloseTo(0.03125, 6);
});
