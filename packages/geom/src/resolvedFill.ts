/**
 * A path's fill as rings that bound it, every contour that bounds nothing (a
 * same-direction contour nested under nonzero, two coincident contours under
 * evenodd) resolved away: what the region hit tests confirm a contour's hit
 * against when it may bound no edge of the fill.
 */
import { createPart } from '@weasel-js/registry';
import { ringsToMultiPolygon, type Ring, type MultiPolygon } from './booleans/adapter';
import { fillsOpenSubpaths } from './openFill';
import { closedSubpaths } from './pathSubpaths';
import { DEFAULT_FLATTEN_TOLERANCE } from './flatten';
import type { PolygonPath } from './path';


/** The fill's boundary rings, interleaved, the closing edge implicit; inside is odd parity over all of them. */
export type FillRings = readonly (readonly number[])[];

const resolved = createPart<PolygonPath, { tolerance: number; closesOpen: boolean; rings: FillRings | null; polygons: FillRings[] }>(
  () => ({ tolerance: NaN, closesOpen: false, rings: null, polygons: [] }),
);

/** `path`'s fill resolved by its fill rule into rings that bound it, for the last tolerance asked. */
export function fillRings(path: PolygonPath, opts: { flattenTolerance?: number }): FillRings {
  const tolerance = opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE;
  const held = resolved(path);
  const closesOpen = fillsOpenSubpaths(path);
  if (held.rings && held.tolerance === tolerance && held.closesOpen === closesOpen) return held.rings;
  held.polygons = resolveFlatFill(closedSubpaths(path, opts), path.fillRule);
  const rings = held.polygons.flat();
  held.tolerance = tolerance;
  held.closesOpen = closesOpen;
  held.rings = rings;
  return rings;
}

/** Connected filled components, each with its shell and hole boundaries. */
export function fillComponents(path: PolygonPath, opts: { flattenTolerance?: number }): readonly FillRings[] {
  fillRings(path, opts);
  return resolved(path).polygons;
}

export function resolveFlatFill(contours: FillRings, rule: PolygonPath['fillRule']): FillRings[] {
  const rings = contours.map((flat): Ring => {
    const ring: Ring = [];
    for (let i = 0; i < flat.length; i += 2) ring.push([flat[i], flat[i + 1]]);
    ring.push(ring[0]);
    return ring;
  });
  return flattenComponents(ringsToMultiPolygon(rings, rule));
}

function flattenComponents(polygons: MultiPolygon): FillRings[] {
  return polygons.map((polygon) => polygon.map((ring) => ring.slice(0, -1).flat()));
}
