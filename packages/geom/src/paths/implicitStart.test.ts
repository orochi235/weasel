import { describe, expect, it } from 'vitest';
import { PATH_L } from '../commands';
import type { PolygonPath } from '../path';
import { flatSubpaths } from '../pathSubpaths';
import { parseSubpaths } from '../booleans/contours';
import { pathToAnchors } from './anchors';
import { boundsOfPath } from './bounds';
import { pathToCubicContours } from './cubicContours';

/** A path drawing L10 0 with no M, measured from origin (5, 7): drawn, it runs from (5, 7) to (10, 0). */
const implicit: PolygonPath = {
  kind: 'polygon',
  commands: Uint8Array.of(PATH_L),
  coords: Float32Array.of(5, -7),
  fillRule: 'nonzero',
  origin: { x: 5, y: 7 },
};

describe('a subpath that opens without an M', () => {
  it('starts at the origin for every reader, as bounds and the renderer place it', () => {
    const b = boundsOfPath(implicit);
    expect(b).toMatchObject({ x: 5, y: 0, width: 5, height: 7 });
    expect(pathToAnchors(implicit).anchors[0]![0]).toMatchObject({ x: 5, y: 7 });
    expect(pathToCubicContours(implicit)[0]!.segs[0]!.c.slice(0, 2)).toEqual([5, 7]);
    expect(parseSubpaths(implicit, false)[0]!.segs[0]![0]).toEqual({ x: 5, y: 7 });
    const flat = flatSubpaths(implicit, 0.5);
    expect([...flat.open[0]!.slice(0, 2)]).toEqual([5, 7]);
  });
});
