/** Where the points of a cut path came from: the operation says, so geometry two stretches of the source
 *  share never decides it. */
import { describe, expect, it } from 'vitest';
import { snipPathByPolyline, snipPathByPolylineTracked, snipPathsAtCrossings, snipPathsAtCrossingsTracked } from './index';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import type { PointOrigin } from '../paths/anchorOrigins';
import { pathToAnchors } from '../paths/anchors';
import { anchorOriginsOf } from '../paths/anchorValues';
import { PathBuilder } from '../paths/builder';

const raw = (commands: number[], coords: number[]): PolygonPath =>
  ({ kind: 'polygon', commands: Uint8Array.from(commands), coords: Float32Array.from(coords), fillRule: 'nonzero' });
const line = (...at: number[]) => raw(at.flatMap((_, i) => (i % 2 ? [] : [i ? PATH_L : PATH_M])), at);

/** Each anchor of `after` as the place it had along `before`'s anchors, `3.5` being half way from 3 on to the next. */
function places(before: PolygonPath, { path, origins }: { path: PolygonPath; origins: readonly (PointOrigin | null)[] }) {
  return anchorOriginsOf(before, path, origins).map((o) => o && o.a + (o.b - o.a) * o.t);
}

describe('a snipped piece', () => {
  const cutBy = (whole: PolygonPath, ...cuts: PolygonPath[]) =>
    snipPathsAtCrossingsTracked([whole, ...cuts])[0]!.map((piece) => places(whole, piece));

  it('keeps the anchors of its own one of two contours on the same points', () => {
    const twice = raw([PATH_M, PATH_L, PATH_M, PATH_L], [0, 0, 10, 0, 0, 0, 10, 0]);
    expect(cutBy(twice, line(5, -5, 5, 5))).toEqual([[0, 0.5], [0.5, 1], [2, 2.5], [2.5, 3]]);
  });

  it('ends on its own branch where the path crosses itself at the cut', () => {
    const eight = line(0, 0, 10, 10, 10, 0, 0, 10);
    const cuts = cutBy(eight, line(5, -5, 5, 15));
    expect(cuts).toEqual([[0, 0.5], [0.5, 1, 2, 2.5], [2.5, 3]]);
  });

  it('composes its place through cut after cut', () => {
    expect(cutBy(line(0, 0, 8, 0), line(4, -5, 4, 5), line(2, -5, 2, 5), line(5, -5, 5, 5)))
      .toEqual([[0, 0.25], [0.25, 0.5], [0.5, 0.625], [0.625, 1]]);
  });

  it('starts from the anchor the pen was on where a close, or nothing, came before it', () => {
    const afterClose = raw([PATH_M, PATH_L, PATH_L, PATH_Z, PATH_L], [0, 0, 10, 0, 10, 10, -10, 0]);
    const [first, rest] = cutBy(afterClose, line(-5, -5, -5, 5));
    expect([first, rest]).toEqual([[0, 1.5], [1.5, 3]]);
    const leading = raw([PATH_Z, PATH_M, PATH_L], [0, 0, 10, 0]);
    expect(cutBy(leading, line(5, -5, 5, 5))).toEqual([[0, 0.5], [0.5, 1]]);
    const implicit = raw([PATH_L, PATH_L], [10, 0, 10, 10]);
    expect(cutBy(implicit, line(5, 5, 15, 5))).toEqual([[0, 0, 0.5], [0.5, 1]]);
  });

  it('runs through the closing edge of a ring it opened', () => {
    const ring = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close().build();
    const [run] = cutBy(ring, line(5, -5, 5, 5));
    expect(run).toEqual([0.5, 1, 2, 3, 0, 0.5]);
  });

  it('gives a corner shape it carries whole the place of the corner', () => {
    const bent = { ...line(0, 0, 10, 0, 10, 10, 20, 10), corners: [null, { radius: 2, shape: 'round' as const }, { radius: 2, shape: 'round' as const }] } as unknown as PolygonPath;
    const pieces = snipPathsAtCrossingsTracked([bent, line(5, 5, 15, 5)])[0]!;
    expect(pieces.map((piece) => pathToAnchors(piece.path).anchors[0].length)).toEqual([3, 3]);
    expect(pieces.map((piece) => places(bent, piece))).toEqual([[0, 1, 1.5], [1.5, 2, 3]]);
  });

  it('is the piece the untracked cut answers', () => {
    const paths = [line(0, 0, 10, 10, 10, 0, 0, 10), line(5, -5, 5, 15), line(0, 3, 10, 3)];
    expect(snipPathsAtCrossingsTracked(paths).map((p) => p!.map((piece) => piece.path))).toEqual(snipPathsAtCrossings(paths));
    const whole = line(0, 0, 10, 0);
    expect(snipPathByPolylineTracked(whole, [{ x: 5, y: -5 }, { x: 5, y: 5 }])!.map((piece) => places(whole, piece))).toEqual([[0, 0.5], [0.5, 1]]);
  });
});

it.each([
  [raw([PATH_M, PATH_L], [5, 5, 5, 5]), [2, 3]],
  [raw([PATH_M, PATH_Z], [5, 5]), [2]],
  [raw([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [20, 20, 30, 20, 30, 30, 20, 30]), [2, 3, 4, 5]],
] as const)('preserves missed subpath commands and origins', (missed, anchors) => {
  const whole = raw([PATH_M, PATH_L, ...missed.commands], [0, 0, 10, 0, ...missed.coords]);
  const cutter = [{ x: 5, y: -1 }, { x: 5, y: 1 }];
  expect(snipPathByPolyline(whole, cutter)?.at(-1)).toEqual(missed);
  const tracked = snipPathByPolylineTracked(whole, cutter)!.at(-1)!;
  expect(tracked.path).toEqual(missed);
  expect(places(whole, tracked)).toEqual(anchors);
  const crossed = snipPathsAtCrossingsTracked([whole, line(5, -1, 5, 1)])[0]!.at(-1)!;
  expect(crossed.path).toEqual(missed);
  expect(places(whole, crossed)).toEqual(anchors);
});
