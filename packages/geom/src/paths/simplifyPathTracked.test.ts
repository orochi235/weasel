/** Where the points of a refitted path came from: the operation says, so geometry two contours of the source
 *  share never decides it. */
import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M } from '../commands';
import type { PolygonPath } from '../path';
import { anchorOriginsOf } from './anchorValues';
import type { PointOrigin } from './anchorOrigins';
import { pathToAnchors } from './anchors';
import { PathBuilder } from './builder';
import { simplifyPath, simplifyPathTracked } from './simplifyPath';

const raw = (commands: number[], coords: number[]): PolygonPath =>
  ({ kind: 'polygon', commands: Uint8Array.from(commands), coords: Float32Array.from(coords), fillRule: 'nonzero' });
const line = (...at: number[]) => raw(at.flatMap((_, i) => (i % 2 ? [] : [i ? PATH_L : PATH_M])), at);

/** Each anchor of `after` as the place it had along `before`'s anchors, `3.5` being half way from 3 on to the next. */
function places(before: PolygonPath, { path, origins }: { path: PolygonPath; origins: readonly (PointOrigin | null)[] }) {
  return anchorOriginsOf(before, path, origins).map((o) => o && o.a + (o.b - o.a) * o.t);
}

describe('simplifyPathTracked', () => {
  it('keeps the anchors of its own one of two contours on the same points', () => {
    const one = [0, 0, 10, 0, 20, 0, 20, 20];
    const twice = raw([PATH_M, PATH_L, PATH_L, PATH_L, PATH_M, PATH_L, PATH_L, PATH_L], [...one, ...one]);
    expect(places(twice, simplifyPathTracked(twice, 0.1))).toEqual([0, 2, 3, 4, 6, 7]);
  });

  it('places an anchor a curve was fitted to along the segment it is on', () => {
    const b = new PathBuilder().moveTo(100, 0);
    for (let i = 1; i < 40; i++) b.lineTo(100 * Math.cos(i * Math.PI / 20), 100 * Math.sin(i * Math.PI / 20));
    const ring = b.close().build();
    const tracked = simplifyPathTracked(ring, 0.5);
    expect(tracked.path).toEqual(simplifyPath(ring, 0.5));
    const points = pathToAnchors(ring).anchors[0];
    anchorOriginsOf(ring, tracked.path, tracked.origins).forEach((o, k) => {
      const at = [...pathToAnchors(tracked.path).anchors[0], pathToAnchors(tracked.path).anchors[0][0]][k];
      const [p, q] = [points[o!.a], points[o!.b]];
      expect(Math.hypot(p.x + (q.x - p.x) * o!.t - at.x, p.y + (q.y - p.y) * o!.t - at.y)).toBeLessThan(1e-3);
    });
  });

  it('keeps an open end written as two anchors at the end', () => {
    const path = line(0, 0, 10, 0, 10, 10, 10, 10);
    expect(places(path, simplifyPathTracked(path, 0.1))).toEqual([0, 1, 3]);
  });
});
