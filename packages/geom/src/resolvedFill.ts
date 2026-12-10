/**
 * A path's fill as rings that bound it, every contour that bounds nothing (a
 * same-direction contour nested under nonzero, two coincident contours under
 * evenodd) resolved away: what the region hit tests confirm a contour's hit
 * against when it may bound no edge of the fill.
 */
import { createPart } from '@weasel-js/registry';
import { pathToMultiPolygon } from './booleans/adapter';
import { DEFAULT_FLATTEN_TOLERANCE } from './flatten';
import type { PolygonPath } from './path';
import { polygonContainsPoint } from './polyline';

/** The fill's boundary rings, interleaved, the closing edge implicit; inside is odd parity over all of them. */
export type FillRings = readonly (readonly number[])[];

const resolved = createPart<PolygonPath, { tolerance: number; rings: FillRings | null }>(
  () => ({ tolerance: NaN, rings: null }),
);

/** `path`'s fill resolved by its fill rule into rings that bound it, for the last tolerance asked. */
export function fillRings(path: PolygonPath, opts: { flattenTolerance?: number }): FillRings {
  const tolerance = opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE;
  const held = resolved(path);
  if (held.rings && held.tolerance === tolerance) return held.rings;
  const rings: number[][] = [];
  for (const polygon of pathToMultiPolygon(path, { flattenTolerance: tolerance })) {
    for (const ring of polygon) {
      // Each ring repeats its first vertex last.
      const flat: number[] = [];
      for (let i = 0; i < ring.length - 1; i++) flat.push(ring[i][0], ring[i][1]);
      if (flat.length >= 6) rings.push(flat);
    }
  }
  held.tolerance = tolerance;
  held.rings = rings;
  return rings;
}

/** Whether (x, y), off every ring, lies in the fill `rings` bound. */
export function fillRingsContain(rings: FillRings, x: number, y: number): boolean {
  let inside = false;
  for (const ring of rings) if (polygonContainsPoint(ring, x, y)) inside = !inside;
  return inside;
}
