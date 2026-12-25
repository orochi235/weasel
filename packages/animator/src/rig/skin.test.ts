import { describe, expect, it } from 'vitest';
import {
  PATH_C, PATH_L, PATH_M, PATH_Z, PathBuilder, polygonFromPoints, transformPath, worldCoords, type PolygonPath,
} from '@weasel-js/geom';
import { resolveSkeleton } from './resolveSkeleton';
import { motionsFromRest, skinPath, toSkinPolygon } from './skin';
import { IDENTITY_JOINT, type SkeletonPose, type Skeleton } from './types';

const j = (name: string, parent: string | null, x = 0, y = 0) => ({
  name, parent, bind: { ...IDENTITY_JOINT, x, y },
});

/** shoulder at the origin, elbow 100 along x, wrist 100 further. */
const ARM: Skeleton = { joints: [j('shoulder', null), j('elbow', 'shoulder', 100), j('wrist', 'elbow', 100)] };

const motions = (pose: SkeletonPose) => motionsFromRest(ARM, resolveSkeleton(ARM, pose));
const QUARTER: SkeletonPose = { elbow: { rotation: Math.PI / 2 } };

const points = (path: PolygonPath): number[][] => {
  const out: number[][] = [];
  for (let i = 0; i < path.coords.length; i += 2) out.push([path.coords[i], path.coords[i + 1]]);
  return out;
};
const close = (got: number[], want: number[]) => {
  expect(got[0]).toBeCloseTo(want[0], 4);
  expect(got[1]).toBeCloseTo(want[1], 4);
};

describe('motionsFromRest', () => {
  it('is the identity for every joint at the bind pose', () => {
    for (const m of motions({}).values()) {
      expect(Array.from(m)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    }
  });

  it('keeps a small move of a joint bound far from the origin', () => {
    const far: Skeleton = { joints: [j('root', null, 1_000_000.3)] };
    const m = motionsFromRest(far, resolveSkeleton(far, { root: { x: 0.1 } })).get('root')!;
    expect(m[6]).toBeCloseTo(0.1, 6);
  });
});

describe('motionsFromRest with a joint it cannot invert', () => {
  /** `bud` rests at scale 0, as an attachment that grows in when posed. */
  const BUDDING: Skeleton = {
    joints: [...ARM.joints, { name: 'bud', parent: 'elbow', bind: { ...IDENTITY_JOINT, scaleX: 0 } }],
  };
  const line = polygonFromPoints([{ x: 50, y: 0 }, { x: 150, y: 0 }]);

  it('leaves the singular joint out, so a skin that does not weigh it still bends', () => {
    const m = motionsFromRest(BUDDING, resolveSkeleton(BUDDING, QUARTER));
    expect(m.has('bud')).toBe(false);
    const out = points(skinPath(line, { shoulder: [1, 0], elbow: [0, 1] }, m));
    close(out[1], [100, 50]);
  });

  it('still fails a skin that weighs the singular joint, saying why it may be missing', () => {
    const m = motionsFromRest(BUDDING, resolveSkeleton(BUDDING, QUARTER));
    expect(() => skinPath(line, { shoulder: [1, 0], bud: [0, 1] }, m)).toThrow(/"bud".*singular at the bind pose/);
  });

  it('skips a joint the world leaves out, singular or not', () => {
    const world = resolveSkeleton(BUDDING, QUARTER);
    world.delete('bud');
    world.delete('wrist');
    const m = motionsFromRest(BUDDING, world);
    expect([...m.keys()]).toEqual(['shoulder', 'elbow']);
  });
});

describe('skinPath', () => {
  const line = polygonFromPoints([{ x: 50, y: 0 }, { x: 100, y: 0 }, { x: 150, y: 0 }]);

  it('moves a point weighted wholly to one joint rigidly with it', () => {
    const out = points(skinPath(line, { shoulder: [1, 0, 0], elbow: [0, 1, 1] }, motions(QUARTER)));
    close(out[0], [50, 0]);
    close(out[1], [100, 0]);
    close(out[2], [100, 50]);
  });

  it('skins a path measured from an origin where the origin puts it, and keeps the origin', () => {
    const measured = new PathBuilder().setOrigin(40, 0).moveTo(50, 0).lineTo(100, 0).lineTo(150, 0).build();
    const out = skinPath(measured, { shoulder: [1, 0, 0], elbow: [0, 1, 1] }, motions(QUARTER));
    expect(out.origin).toEqual({ x: 40, y: 0 });
    const world = worldCoords(out);
    close([world[4], world[5]], [100, 50]);
  });

  it('puts a point between where each of its joints alone would carry it, by weight', () => {
    const out = points(skinPath(line, { shoulder: [0, 0, 0.25], elbow: [0, 0, 0.75] }, motions(QUARTER)));
    close(out[2], [0.25 * 150 + 0.75 * 100, 0.75 * 50]);
  });

  it('measures a result carried far from the origin from an origin of its own', () => {
    const out = skinPath(line, { shoulder: [1, 1, 1] }, motions({ shoulder: { x: 10_000_000.25 } }));
    expect(out.origin).toBeDefined();
    const world = worldCoords(out);
    expect(world[0]).toBe(10_000_050.25);
  });

  it('normalizes the weights on a point', () => {
    const out = points(skinPath(line, { shoulder: [0, 0, 1], elbow: [0, 0, 3] }, motions(QUARTER)));
    close(out[2], [0.25 * 150 + 0.75 * 100, 0.75 * 50]);
  });

  it('leaves a point no joint weighs at rest, a short weight array included', () => {
    const out = points(skinPath(line, { elbow: [0, 1] }, motions(QUARTER)));
    close(out[0], [50, 0]);
    close(out[2], [150, 0]);
  });

  it('blends curve handles as points and keeps the commands', () => {
    const curve: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_C, PATH_Z]),
      coords: new Float32Array([100, 0, 120, 0, 140, 0, 160, 0]),
      fillRule: 'evenodd',
    };
    const before = Array.from(curve.coords);
    const out = skinPath(curve, { elbow: [1, 1, 1, 1] }, motions(QUARTER));
    expect(out.commands).toBe(curve.commands);
    expect(out.fillRule).toBe('evenodd');
    expect(out.coords).not.toBe(curve.coords);
    expect(Array.from(curve.coords)).toEqual(before);
    close(points(out)[1], [100, 20]);
    close(points(out)[3], [100, 60]);
  });

  it('skins a rect as its four corners, clockwise from the top left', () => {
    const out = skinPath(
      { kind: 'rect', x: 100, y: -10, width: 50, height: 20 },
      { elbow: [1, 1, 1, 1] },
      motions(QUARTER),
    );
    expect(out.kind).toBe('polygon');
    const p = points(out);
    expect(p).toHaveLength(4);
    close(p[0], [110, 0]);
    close(p[1], [110, 50]);
    close(p[2], [90, 50]);
    close(p[3], [90, 0]);
  });

  it('keeps a far rect\'s corners exact, measuring them from an origin', () => {
    const rect = toSkinPolygon({ kind: 'rect', x: 10_000_000.25, y: -3, width: 1.25, height: 2 });
    expect(rect.origin).toBeDefined();
    const w = worldCoords(rect);
    expect(w[2] - w[0]).toBe(1.25);
    expect(w[0]).toBe(10_000_000.25);
  });

  it('throws on a joint the motions do not hold', () => {
    expect(() => skinPath(line, { knee: [1, 1, 1] }, motions({}))).toThrow(/knee/);
  });

  it('needs no motion for a joint that weighs no point', () => {
    const elbow = new Map([['elbow', motions(QUARTER).get('elbow')!]]);
    for (const gone of [[], [0, 0, 0], [0, -1, Number.NaN]]) {
      const out = points(skinPath(line, { elbow: [0, 1, 1], oldJoint: gone }, elbow));
      close(out[2], [100, 50]);
    }
    expect(() => skinPath(line, { elbow: [0, 1, 1], oldJoint: [0, 0.5] }, elbow)).toThrow(/oldJoint/);
  });

  it('weighs only the skin\'s own joints, not ones it inherits', () => {
    const skin = Object.create({ shoulder: [5, 5, 5] }) as Record<string, number[]>;
    skin.elbow = [0, 1, 1];
    const moved = skinPath(line, skin, new Map([['elbow', motions(QUARTER).get('elbow')!]]));
    const out = points(moved);
    close(out[1], [100, 0]);
    close(out[2], [100, 50]);
    close(out[0], [50, 0]);
  });
});

it('gives each converted rectangle its own commands', () => {
  const rect = { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } as const;
  expect(toSkinPolygon(rect).commands).not.toBe(toSkinPolygon(rect).commands);
});

it('keeps subpixel spacing after moving a far rectangle across the origin', () => {
  const rect = { kind: 'rect', x: 10_000_000.25, y: 0, width: 1.25, height: 2 } as const;
  const out = skinPath(rect, { shoulder: [1, 1, 1, 1] }, motions({ shoulder: { rotation: Math.PI } }));
  const world = worldCoords(out);
  expect(world[0] - world[2]).toBeCloseTo(1.25);
});

it('preserves an implicit start when a weighted endpoint moves far away, with the points the skin indexes', () => {
  const line = polygonFromPoints([{ x: 10, y: 0 }]);
  const out = skinPath({ ...line, commands: new Uint8Array([PATH_L]) }, { shoulder: [1] },
    motions({ shoulder: { x: 20_000 } }));
  expect(Array.from(out.commands)).toEqual([PATH_L]);
  // No origin, so the start is still at (0, 0).
  expect(out.origin).toBeUndefined();
  expect(Array.from(worldCoords(out))).toEqual([20_010, 0]);
});

it('keeps the bind origin of a path that draws before its first M, however far its points move', () => {
  const path: PolygonPath = {
    kind: 'polygon', commands: new Uint8Array([PATH_L, PATH_L]), coords: new Float32Array([10, 0, 20, 0]),
    fillRule: 'nonzero', origin: { x: 100, y: 0 },
  };
  const near = skinPath(path, { shoulder: [1, 1] }, motions({ shoulder: { x: 5 } }));
  const far = skinPath(path, { shoulder: [1, 1] }, motions({ shoulder: { x: 50_000 } }));
  for (const out of [near, far]) {
    expect(out.origin).toEqual({ x: 100, y: 0 });
    expect(Array.from(out.commands)).toEqual([PATH_L, PATH_L]);
    expect(out.coords).toHaveLength(4);
  }
  expect(Array.from(worldCoords(far))).toEqual([50_110, 0, 50_120, 0]);
});

describe('skinPath on a path with corners', () => {
  const ROUND = { shape: 'round', radius: 10 } as const;
  const square: PolygonPath = {
    kind: 'polygon',
    commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
    coords: new Float32Array([110, -20, 150, -20, 150, 20, 110, 20]),
    fillRule: 'nonzero',
    corners: [ROUND, null, ROUND, { shape: 'bevel', radius: 4 }],
  };
  const radii = (path: PolygonPath) => (path.corners ?? []).map((c) => c && c.radius);

  it.each([
    ['uniform', { scaleX: 2, scaleY: 2 }],
    ['uneven', { scaleX: 3, scaleY: 0.5, rotation: 0.4 }],
    ['mirrored', { scaleX: -1.5, scaleY: 1.5 }],
  ])('scales the radii of a path weighed wholly to one joint as transformPath does by its motion (%s)', (_name, delta) => {
    const m = motions({ elbow: delta }).get('elbow')!;
    const out = skinPath(square, { elbow: [1, 1, 1, 1] }, motions({ elbow: delta }));
    const want = transformPath(square, [m[0], m[1], m[3], m[4], m[6], m[7]]) as PolygonPath;
    const got = radii(out);
    radii(want).forEach((r, i) => (r === null ? expect(got[i]).toBeNull() : expect(got[i]).toBeCloseTo(r, 9)));
    expect(out.corners!.map((c) => c?.shape ?? null)).toEqual(['round', null, 'round', 'bevel']);
  });

  it('leaves the radii as they are at the bind pose, and on a point no joint weighs', () => {
    expect(skinPath(square, { elbow: [1, 1, 1, 1] }, motions({})).corners).toBe(square.corners);
    const out = skinPath(square, { elbow: [0, 1, 1, 1] }, motions({ elbow: { scaleX: 2, scaleY: 2 } }));
    expect(radii(out)).toEqual([10, null, 20, 8]);
  });

  it('scales a corner by the blend of its joints\' motions', () => {
    // Half on a joint scaled 3, half on one not scaled: the blended map scales by 2.
    const out = skinPath(square, { shoulder: [0, 0, 1, 0], elbow: [0, 0, 1, 0] }, motions({ elbow: { scaleX: 3, scaleY: 3 } }));
    expect(radii(out)[2]).toBeCloseTo(20, 9);
    expect(radii(out)[0]).toBe(10);
  });
});
