import { describe, expect, it } from 'vitest';
import { PathBuilder } from '../paths/builder';
import { pathFromD } from '../paths/pathFromD';
import { worldCoords } from '../paths/pathOrigin';
import { reversePath } from '../paths/winding';
import { pathToAnchors } from '../paths/anchors';
import type { Path, PolygonPath } from '../path';
import { snipPathsAtCrossings } from './snipAtCrossings';

function line(x0: number, y0: number, x1: number, y1: number): PolygonPath {
  return new PathBuilder().moveTo(x0, y0).lineTo(x1, y1).build();
}

const ends = (p: Path) => {
  const sub = pathToAnchors(p as PolygonPath).anchors[0];
  return [sub[0], sub[sub.length - 1]].map((a) => [Math.round(a.x * 1000) / 1000, Math.round(a.y * 1000) / 1000]);
};

describe('snipPathsAtCrossings', () => {
  it('cuts two crossing lines into four runs at the crossing', () => {
    const [a, b] = snipPathsAtCrossings([line(0, 0, 10, 10), line(0, 10, 10, 0)]);
    expect(a!.map(ends)).toEqual([[[0, 0], [5, 5]], [[5, 5], [10, 10]]]);
    expect(b!.map(ends)).toEqual([[[0, 10], [5, 5]], [[5, 5], [10, 0]]]);
  });

  it('opens a closed path where another crosses it', () => {
    const square = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close().build();
    const [sq, cut] = snipPathsAtCrossings([square, line(5, -5, 5, 15)]);
    expect(sq).toHaveLength(2);
    expect(sq!.every((p) => pathToAnchors(p as PolygonPath).closed[0] === false)).toBe(true);
    expect(sq!.map(ends).flat()).toEqual(expect.arrayContaining([[5, 0], [5, 10]]));
    expect(cut).toHaveLength(3);
  });

  it('finds a crossing on a cutting curve', () => {
    const arc = new PathBuilder().moveTo(0, 0).curveTo(0, 20, 20, 20, 20, 0).build();
    const [cut] = snipPathsAtCrossings([line(10, -5, 10, 30), arc]);
    const [, at] = ends(cut![0]);
    expect(at[0]).toBeCloseTo(10, 3);
    expect(at[1]).toBeCloseTo(15, 1);
  });

  it('leaves alone a path nothing crosses, and does not cut a path at its own crossing', () => {
    const loop = new PathBuilder().moveTo(0, 0).lineTo(10, 10).lineTo(10, 0).lineTo(0, 10).build();
    expect(snipPathsAtCrossings([loop, line(50, 0, 60, 0)])).toEqual([null, null]);
  });
});

/** Where the pieces of each path meet, from their coordinates as stored. */
const cutsOf = (pieces: (Path[] | null)[]) => pieces.map((of) => (of ?? []).slice(1).map((p) => {
  const { anchors } = pathToAnchors(p as PolygonPath);
  return [anchors[0][0].x, anchors[0][0].y];
}));

describe('snipPathsAtCrossings, on the curves themselves', () => {
  it('ends both paths of a shallow crossing at one point', () => {
    const bow = new PathBuilder().moveTo(0, 0).quadTo(50, 2, 100, 0).build();
    const [curve, flat] = cutsOf(snipPathsAtCrossings([bow, line(-1, 0.99, 101, 0.99)]));
    expect(curve).toHaveLength(2);
    expect(flat).toEqual(curve);
    expect(curve[0][0]).toBeCloseTo(45, 4);
    expect(curve[1][0]).toBeCloseTo(55, 4);
  });

  it('leaves two copies of one curve uncut', () => {
    const wave = () => new PathBuilder().moveTo(0, 0).curveTo(3, 3, 7, -3, 10, 0).build();
    expect(snipPathsAtCrossings([wave(), wave()])).toEqual([null, null]);
  });

  it('cuts each path once where three cross at a point', () => {
    const cuts = cutsOf(snipPathsAtCrossings([line(0, 0, 10, 0), line(0, -1, 10, 2), line(0, -2, 10, 4)]));
    expect(cuts.map((c) => c.length)).toEqual([1, 1, 1]);
    expect(cuts[1]).toEqual(cuts[0]);
    expect(cuts[2]).toEqual(cuts[0]);
  });

  it('cuts a path that shares a stretch with one and crosses another on it the same in either order', () => {
    const target = new PathBuilder().moveTo(-2, -2).lineTo(-2, 0).lineTo(2, 0).lineTo(2, 2).build();
    const upright = line(0, -3, 0, 3), level = line(-3, 0, 3, 0);
    for (const cutters of [[upright, level], [level, upright]]) {
      const [target1] = snipPathsAtCrossings([target, ...cutters]);
      expect(target1!.map(ends)).toEqual([[[-2, -2], [0, 0]], [[0, 0], [2, 0]], [[2, 0], [2, 2]]]);
    }
  });

  it('cuts neither path at a touch, and only the one that runs on where the other ends on it', () => {
    const level = line(0, 0, 10, 0);
    const peak = new PathBuilder().moveTo(0, 5).lineTo(5, 0).lineTo(10, 5).build();
    expect(snipPathsAtCrossings([level, peak])).toEqual([null, null]);
    const [through, stem] = snipPathsAtCrossings([level, line(5, 0, 5, 5)]);
    expect(through!.map(ends)).toEqual([[[0, 0], [5, 0]], [[5, 0], [10, 0]]]);
    expect(stem).toBeNull();
  });

  it('cuts where two corners pass through each other, and not where they only meet', () => {
    const vee = (...at: number[]) => new PathBuilder().moveTo(at[0], at[1]).lineTo(0, 0).lineTo(at[2], at[3]).build();
    const cuts = (...pair: PolygonPath[]) => cutsOf(snipPathsAtCrossings(pair)).map((c) => c.length);
    expect(cuts(vee(5, -5, 6, 4), vee(4, -2, 1, 1))).toEqual([1, 1]);
    expect(cuts(vee(5, -5, 6, 4), vee(4, -2, 4, 2))).toEqual([0, 0]);
  });
});

describe('snipPathsAtCrossings at a closed cutter\'s first point', () => {
  it('cuts a line crossing a rect at the corner its outline starts from', () => {
    const [cutLine] = snipPathsAtCrossings([line(-1, -1, 1, 1), { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }]);
    expect(cutLine!.map(ends)).toEqual([[[-1, -1], [0, 0]], [[0, 0], [1, 1]]]);
  });
});

it.each([
  ['a transverse branch at a tangent branch’s contact', 'M-8 0L8 0', 'M36 -9C-28 19 -28 -33 36 27', [2, 2]],
  ['a corner touch', 'M99990 -1L100010 1', 'M99990 0L100000 0L99995 10', [null, null]],
  ['a turnaround touch', 'M0 -10L0 10', 'M3 0C-1 0 -1 0 3 0', [null, null]],
] as const)('classifies %s at the contact in either direction', (_name, first, second, lengths) => {
  const a = pathFromD(first), b = pathFromD(second);
  for (const x of [a, reversePath(a)]) {
    for (const y of [b, reversePath(b)]) {
      expect(snipPathsAtCrossings([x, y]).map((pieces) => pieces?.length ?? null)).toEqual(lengths);
      expect(snipPathsAtCrossings([y, x]).map((pieces) => pieces?.length ?? null)).toEqual([...lengths].reverse());
    }
  }
});

it.each([
  ['M15000 0L17000 0', 'M16000 -1L16001 2'],
  ['M0 0L2000000000 0', 'M10000003 -1L10000004 2'],
])('stores exactly the same crossing in all four output frames', (first, second) => {
  const [a, b] = snipPathsAtCrossings([pathFromD(first), pathFromD(second)]);
  expect(a).toHaveLength(2);
  expect(b).toHaveLength(2);
  const coords = (p: Path) => Array.from(worldCoords(p as PolygonPath));
  const shared = coords(a![0]).slice(-2);
  expect(coords(a![1]).slice(0, 2)).toEqual(shared);
  expect(coords(b![0]).slice(-2)).toEqual(shared);
  expect(coords(b![1]).slice(0, 2)).toEqual(shared);
});
