import { describe, expect, it } from 'vitest';
import type { Path, PolygonPath } from '../path';
import { pathFacePieces, pathSubtract, pathUnion } from '../booleans/ops';
import { snipPathsAtCrossings } from '../booleans/snipAtCrossings';
import { pathToAnchors } from './anchors';
import { cornerSpecAt, withCorner, type CornerSpec } from './cornerSpec';
import { keepCorners, restoreCorners, cornerTraces } from './cornerRestore';
import { resolveCorners } from './corners';
import { reachToMeet } from './reachPath';
import { pathFromD } from './pathFromD';
import { snipPathAt } from './snipPath';
import { segmentLength } from './segmentLength';
import { PATH_C, PATH_M } from '../commands';

const ROUND: CornerSpec = { shape: 'round', radius: 3 };
const BEVEL: CornerSpec = { shape: 'bevel', radius: 2 };

const withCorners = (d: string, specs: Record<number, CornerSpec>): PolygonPath =>
  Object.entries(specs).reduce((p, [i, s]) => withCorner(p, Number(i), s), pathFromD(d) as PolygonPath);

/** Each anchor carrying a spec, keyed by where it sits, to two places. */
const cornersByPoint = (path: Path): Record<string, CornerSpec> => {
  const out: Record<string, CornerSpec> = {};
  if (path.kind !== 'polygon') return out;
  for (const a of pathToAnchors(path).anchors.flat()) {
    if (a.corner) out[`${Math.round(a.x * 100) / 100},${Math.round(a.y * 100) / 100}`] = a.corner;
  }
  return out;
};

const anchorCount = (path: Path) => (path.kind === 'polygon' ? pathToAnchors(path).anchors.flat().length : 4);

describe('restoreCorners', () => {
  it('folds a corner drawn whole back into its anchor', () => {
    const source = withCorners('M0 0 L10 0 L10 10 L0 10 Z', { 1: ROUND, 3: BEVEL });
    const drawn = resolveCorners(source);
    const back = restoreCorners(drawn, cornerTraces(source));
    expect(cornersByPoint(back)).toEqual({ '10,0': ROUND, '0,10': BEVEL });
    expect(anchorCount(back)).toBe(4);
  });

  it('starts a contour at the anchor it started at when that anchor holds a corner', () => {
    for (const radius of [3, 50]) {
      const spec: CornerSpec = { shape: 'round', radius };
      const source = withCorners('M0 0 L10 0 L10 10 L0 10 Z', { 0: spec, 1: spec, 2: spec, 3: spec });
      const back = restoreCorners(resolveCorners(source), cornerTraces(source));
      expect(pathToAnchors(back).anchors[0].map((a) => [a.x, a.y, a.corner])).toEqual(
        [[0, 0, spec], [10, 0, spec], [10, 10, spec], [0, 10, spec]]);
    }
  });

  it('carries a curved edge on to the anchor it folds into', () => {
    const source = withCorners('M0 0 C3 -4 7 -4 10 0 L10 10', { 1: ROUND });
    const back = restoreCorners(resolveCorners(source), cornerTraces(source));
    expect(cornerSpecAt(back, 1)).toEqual(ROUND);
    expect(anchorCount(back)).toBe(3);
  });

  it("keeps a spec held on a closed contour's closing anchor", () => {
    const source = withCorners('M0 0 L10 0 L10 10 L0 10 Z', { 1: BEVEL });
    // The bevel drawn at (10, 0), and a closing line onto (0, 0) whose end holds that corner's spec.
    const drawn = withCorners('M0 0 L8 0 L10 2 L10 10 L0 10 L0 0 Z', { 5: ROUND });
    const back = restoreCorners(drawn, cornerTraces(source));
    expect(cornersByPoint(back)).toEqual({ '10,0': BEVEL, '0,0': ROUND });
  });

  it('leaves a corner expanded when its cut is no longer drawn', () => {
    const source = withCorners('M0 0 L10 0 L10 10', { 1: ROUND });
    const other = withCorners('M0 0 L10 0 L10 10', { 1: { shape: 'round', radius: 4 } });
    const back = restoreCorners(resolveCorners(other), cornerTraces(source));
    expect(back.corners).toBeUndefined();
  });
});

describe('operations keep the corners they leave whole', () => {
  const run = () => withCorners('M0 0 L10 0 L10 10 L0 10', { 1: ROUND, 2: BEVEL });

  it('Snip keeps the corners away from the cut', () => {
    const cut = pathFromD('M5 -5 L5 5');
    const trimmed = snipPathAt(run(), [cut], { x: 1, y: 0 })!.path;
    expect(cornersByPoint(trimmed)).toEqual({ '10,0': ROUND, '10,10': BEVEL });
  });

  it('Snip drops a corner it cuts through', () => {
    // Through the round corner's middle, crossing nothing else.
    const cut = pathFromD('M7 3 L12 -2');
    const trimmed = snipPathAt(run(), [cut], { x: 1, y: 0 })!.path;
    expect(cornersByPoint(trimmed)).toEqual({ '10,10': BEVEL });
  });

  it('Cut at crossings gives each piece the corners it holds whole', () => {
    const cut = pathFromD('M5 -5 L5 15');
    const [pieces] = snipPathsAtCrossings([run(), cut]);
    expect(pieces!.map(cornersByPoint)).toEqual([{}, { '10,0': ROUND, '10,10': BEVEL }, {}]);
  });

  it('Reach keeps the corners behind the end it grows', () => {
    const wall = pathFromD('M-20 0 L-20 20');
    const extended = reachToMeet(run(), [wall], { sub: 0, end: 'last' })!.path;
    expect(cornersByPoint(extended)).toEqual({ '10,0': ROUND, '10,10': BEVEL });
  });

  it('a union keeps the corners the other shape does not reach', () => {
    const square = withCorners('M0 0 L10 0 L10 10 L0 10 Z', { 1: ROUND, 3: BEVEL });
    const out = pathUnion(square, pathFromD('M-5 -5 L5 -5 L5 5 L-5 5 Z'));
    expect(cornersByPoint(out)).toEqual({ '10,0': ROUND, '0,10': BEVEL });
  });

  it('a subtraction biting into a corner drops only that one', () => {
    const square = withCorners('M0 0 L10 0 L10 10 L0 10 Z', { 1: ROUND, 3: BEVEL });
    const out = pathSubtract(square, pathFromD('M8 -2 L12 -2 L12 2 L8 2 Z'));
    expect(cornersByPoint(out)).toEqual({ '0,10': BEVEL });
  });

  it('the faces a shape is cut into keep its corners, on either side of the cut', () => {
    const square = withCorners('M0 0 L10 0 L10 10 L0 10 Z', { 1: ROUND, 3: BEVEL });
    const faces = pathFacePieces(square, pathFromD('M5 -5 L15 -5 L15 15 L5 15 Z'));
    // The face outside the square is bounded by the round corner's arc too,
    // so it holds that corner, turned the other way.
    expect(faces.map((f) => [f.sources, cornersByPoint(f.path)])).toEqual([
      [[0], { '0,10': BEVEL }],
      [[1], { '10,0': ROUND }],
      [[0, 1], { '10,0': ROUND }],
    ]);
  });
});

describe('restoreCorners matches a cut along its length', () => {
  it('leaves a straight chamfer alone when the trace is a round cut between the same ends', () => {
    const source = withCorners('M0 0 L100 0 L100 100', { 1: { shape: 'round', radius: 10 } });
    const back = restoreCorners(pathFromD('M0 0 L90 0 L100 10 L100 100') as PolygonPath, cornerTraces(source));
    expect(back.corners).toBeUndefined();
    expect(anchorCount(back)).toBe(4);
  });
});

describe('restoreCorners follows a cut in order', () => {
  it('leaves a corner expanded where the drawn run doubles back along its cut', () => {
    const source = withCorners('M0 20 L0 0 L20 0', { 1: { shape: 'bevel', radius: 10 } });
    const back = restoreCorners(pathFromD('M0 20 L0 10 L6 4 L4 6 L10 0 L20 0') as PolygonPath, cornerTraces(source));
    expect(back.corners).toBeUndefined();
    expect(anchorCount(back)).toBe(6);
  });

  it('folds a square corner back once flattening has merged its cut ends into the edges', () => {
    const square: CornerSpec = { shape: 'square', radius: 5 };
    const source = withCorners('M0 20 L0 0 L20 0', { 1: square });
    const back = keepCorners([source], pathFromD('M0 20 L0 0 L20 0') as PolygonPath);
    expect(cornersByPoint(back)).toEqual({ '0,0': square });
  });

  it('leaves a corner expanded where its edge reaches the anchor with another tangent at the cut', () => {
    // The cut starts at the incoming cubic's middle, (0, 0); the cubic mirrored across y = 0 reaches the anchor too.
    const radius = segmentLength([0, 0, 6.75, -5, 13.5, -10, 20, 0], 2);
    const source = withCorners('M-20 0 C-7 20 7 -20 20 0 L20 100', { 1: { shape: 'round', radius } });
    const drawn = resolveCorners(source);
    expect(Array.from(drawn.commands.slice(0, 2))).toEqual([PATH_M, PATH_C]);
    const coords = Float32Array.from(drawn.coords);
    coords[3] = -coords[3]!;
    coords[5] = -coords[5]!;
    const back = keepCorners([source], { ...drawn, coords });
    expect(back.corners).toBeUndefined();
  });
});

describe('restoreCorners and specs the result holds', () => {
  it('keeps a spec on an anchor a trace would fold away', () => {
    const source = withCorners('M0 0 L100 0 L100 100', { 1: { shape: 'bevel', radius: 10 } });
    const drawn = withCorners('M0 0 L90 0 L100 10 L100 100', { 1: { shape: 'round', radius: 2 } });
    const back = restoreCorners(drawn, cornerTraces(source));
    expect(cornersByPoint(back)).toEqual({ '90,0': { shape: 'round', radius: 2 } });
  });
});

describe('restoreCorners judges each fold where it happens', () => {
  const BEVEL_10: CornerSpec = { shape: 'bevel', radius: 10 };

  it('leaves a trace expanded on the contour where its fold fails, though it folds on another', () => {
    const source = withCorners('M0 0 L100 0 L100 100', { 1: BEVEL_10 });
    const drawn = pathFromD('M0 0 L90 0 L100 10 L100 100 M94 0 L90 0 L100 10 L100 100') as PolygonPath;
    const back = restoreCorners(drawn, cornerTraces(source));
    expect(pathToAnchors(back).anchors.map((a) => a.length)).toEqual([3, 4]);
    expect(back.corners?.filter(Boolean)).toEqual([BEVEL_10]);
  });

  it('folds an intact corner beside one whose edge cannot reach its anchor', () => {
    const bevel: CornerSpec = { shape: 'bevel', radius: 3 };
    const source = withCorners('M0 0 L10 0 L10 50 L60 50', { 1: bevel, 2: bevel });
    // The first corner's incoming edge is a vertical curve ending at its cut, which carried on never meets (10, 0).
    const drawn = pathFromD('M7 -20 C7 -15 7 -5 7 0 L10 3 L10 47 L13 50 L60 50') as PolygonPath;
    expect(cornersByPoint(restoreCorners(drawn, cornerTraces(source)))).toEqual({ '10,50': bevel });
  });

  it('folds two corners whose cuts meet at one point', () => {
    const round: CornerSpec = { shape: 'round', radius: 10 };
    const source = withCorners('M0 0 L20 0 L20 100 L0 100 Z', { 0: round, 1: round });
    const back = keepCorners([source], resolveCorners(source));
    expect(cornersByPoint(back)).toEqual({ '0,0': round, '20,0': round });
    expect(anchorCount(back)).toBe(4);
  });
});
