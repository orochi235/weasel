/**
 * The kit's built-in stroke-marker vocabulary.
 *
 * Every terminator is authored with its anchor at the origin and pointing +X,
 * so the line arrives from -X and no ink sits at positive X: an outlined head
 * sits back by half its outline width, which its round caps and joins reach
 * past its vertices. `dot` is the exception: it is centered on its anchor, for
 * `markerMid`. A filled head's inset puts the line's end inside the head, so
 * no gap shows where they meet; a hollow one's stops it at the back edge, so
 * the line does not show through. Coordinates are
 * in units of `MarkerCtx.size`, which defaults to the resolved stroke width —
 * one definition is therefore correct at any line weight.
 *
 * Not to be confused with `packages/geom/src/paths/markers.ts`, which builds
 * decorative chrome shapes and is unrelated.
 */

import { DEFAULT_FLATTEN_TOLERANCE, PATH_M, PATH_L, PATH_Z, type PolygonPath } from '@weasel-js/geom';
import type { MarkerCtx, MarkerEntry } from './strokeMarkers';

/** One path of several subpaths, each a flat `[x, y, …]` list in marker
 *  units and closed or left open. */
function subpaths(size: number, ...parts: ReadonlyArray<readonly [readonly number[], boolean]>): PolygonPath {
  let nCmds = 0;
  let nCoords = 0;
  for (const [pts, close] of parts) {
    nCmds += pts.length / 2 + (close ? 1 : 0);
    nCoords += pts.length;
  }
  const commands = new Uint8Array(nCmds);
  const coords = new Float32Array(nCoords);
  let c = 0;
  let k = 0;
  for (const [pts, close] of parts) {
    for (let i = 0; i < pts.length; i += 2) {
      commands[c++] = i === 0 ? PATH_M : PATH_L;
      coords[k++] = pts[i] * size;
      coords[k++] = pts[i + 1] * size;
    }
    if (close) commands[c++] = PATH_Z;
  }
  return { kind: 'polygon', commands, coords, fillRule: 'nonzero' };
}

function poly(pts: readonly number[], size: number, close = true): PolygonPath {
  return subpaths(size, [pts, close]);
}

/** `pts` moved `d` back along -X. */
const back = (d: number, pts: readonly number[]): number[] => pts.map((v, i) => (i % 2 === 0 ? v - d : v));

/** Subpaths of a head outlined `width` thick, moved back by half that width,
 *  so the ink its round caps and joins put past a vertex stops at the anchor. */
function outlined(width: number, size: number, ...parts: ReadonlyArray<readonly [readonly number[], boolean]>): PolygonPath {
  return subpaths(size, ...parts.map(([pts, close]) => [back(width / 2, pts), close] as const));
}

/** Enough segments that a circle of radius `r` world units strays from the
 *  true circle by no more than `tolerance`: never fewer than 32, and a multiple
 *  of 4, so a vertex sits on each axis, the back point an inset is measured to. */
function circleSegments(r: number, tolerance = DEFAULT_FLATTEN_TOLERANCE): number {
  if (!(r > tolerance) || !(tolerance > 0)) return 32;
  const n = Math.ceil(Math.PI / Math.acos(1 - tolerance / r));
  return Math.min(4096, Math.max(32, Math.ceil(n / 4) * 4));
}

/** A circle of radius `r` centered at `(cx, 0)`, in marker units, as a flat point list. */
function circlePoints(cx: number, r: number, segments: number): number[] {
  const pts: number[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push(cx + r * Math.cos(theta), r * Math.sin(theta));
  }
  return pts;
}

function circle(cx: number, r: number, { size, tolerance }: MarkerCtx): PolygonPath {
  return poly(circlePoints(cx, r, circleSegments(r * size, tolerance)), size);
}

// Proportions proofed at 12x: bars 2 apart leave a clear gap at outline
// width 1, and a foot narrower than ±2.5 reads as an arrowhead.
/** A crow's-foot bar across the line at `x`. */
const crowBar = (x: number) => [[x, -2, x, 2], false] as const;
/** The foot's two outer prongs; the line itself is the middle one. */
const CROW_FOOT = [[[-4, 0, 0, -2.5], false], [[-4, 0, 0, 2.5], false]] as const;
const ZERO_R = 2;
/** The hollow circle of a zero-minimum, and the run of line from its front to
 *  the anchor that the ribbon, stopping at its back, no longer draws. */
const crowZero = (cx: number, { size, tolerance }: MarkerCtx) => [
  [circlePoints(cx, ZERO_R, circleSegments(ZERO_R * size, tolerance)), true], [[cx + ZERO_R, 0, 0, 0], false],
] as const;

/** Every crow's-foot head: open strokes as thick as the line, nothing filled. */
const CROW = { reads: [], fill: 'none', outline: { width: 1 } } as const;

/** The markers the registry is seeded with: `arrow`, `arrow-open`,
 *  `arrow-concave`, `triangle-hollow`, `diamond`, `diamond-hollow`, `circle`,
 *  `square`, `bar`, `dot`, and the crow's-foot family `crow-one`, `crow-many`,
 *  `crow-zero-one`, `crow-one-many`, and `crow-zero-many`. */
export const BUILTIN_MARKERS: readonly MarkerEntry[] = [
  {
    id: 'arrow',
    reads: [],
    inset: 3,
    path: ({ size }: MarkerCtx) => poly([0, 0, -3, -1.5, -3, 1.5], size),
  },
  {
    id: 'arrow-open',
    reads: [],
    inset: 0.5,
    fill: 'none',
    outline: { width: 1 },
    // Open at the back, so the ribbon runs to the vertex and the arms meet it.
    // Arms 3.5 long at ±35°: the back opening is 4 units against 2 units of
    // arm, so the V still reads open. Shorter or narrower and the two arms
    // close the gap themselves and it paints as a solid triangle.
    path: ({ size }: MarkerCtx) =>
      outlined(1, size, [[-2.867, -2.007, 0, 0, -2.867, 2.007], false]),
  },
  {
    id: 'arrow-concave',
    reads: [],
    // To the notch, so the line runs on under the barbs.
    inset: 2,
    path: ({ size }: MarkerCtx) => poly([0, 0, -3, -1.5, -2, 0, -3, 1.5], size),
  },
  {
    id: 'triangle-hollow',
    reads: [],
    // Inset to its back edge, so the line does not show through the hollow.
    inset: 4.25,
    fill: 'none',
    outline: { width: 0.5 },
    path: ({ size }: MarkerCtx) => outlined(0.5, size, [[0, 0, -4, -2, -4, 2], true]),
  },
  {
    id: 'diamond',
    reads: [],
    // To its widest point: the line's square end lies inside the head.
    inset: 2,
    path: ({ size }: MarkerCtx) => poly([0, 0, -2, -1.2, -4, 0, -2, 1.2], size),
  },
  {
    id: 'diamond-hollow',
    reads: [],
    inset: 4.25,
    fill: 'none',
    outline: { width: 0.5 },
    path: ({ size }: MarkerCtx) => outlined(0.5, size, [[0, 0, -2, -1.2, -4, 0, -2, 1.2], true]),
  },
  {
    id: 'circle',
    reads: [],
    // To its center: the line's square end lies inside the head.
    inset: 1,
    path: (ctx: MarkerCtx) => circle(-1, 1, ctx),
  },
  {
    id: 'square',
    reads: [],
    inset: 2,
    path: ({ size }: MarkerCtx) => poly([0, -1, 0, 1, -2, 1, -2, -1], size),
  },
  {
    id: 'bar',
    reads: [],
    inset: 0,
    fill: 'none',
    outline: { width: 1 },
    path: ({ size }: MarkerCtx) => outlined(1, size, [[0, -1.5, 0, 1.5], false]),
  },
  {
    id: 'dot',
    reads: [],
    inset: 0,
    path: (ctx: MarkerCtx) => circle(0, 1.2, ctx),
  },
  // Nearest the anchor is the maximum (one or many), behind it the minimum.
  {
    id: 'crow-one',
    ...CROW,
    inset: 0,
    // The run to the anchor repeats the line beneath it, and puts the head's
    // leading edge on the anchor as every marker's is.
    path: ({ size }: MarkerCtx) => outlined(1, size, crowBar(-2), crowBar(-4), [[-4, 0, 0, 0], false]),
  },
  {
    id: 'crow-many',
    ...CROW,
    inset: 0,
    path: ({ size }: MarkerCtx) => outlined(1, size, ...CROW_FOOT),
  },
  {
    id: 'crow-zero-one',
    ...CROW,
    inset: 8,
    path: (ctx: MarkerCtx) => outlined(1, ctx.size, crowBar(-2), ...crowZero(-5.5, ctx)),
  },
  {
    id: 'crow-one-many',
    ...CROW,
    inset: 0,
    path: ({ size }: MarkerCtx) => outlined(1, size, ...CROW_FOOT, crowBar(-5.5)),
  },
  {
    id: 'crow-zero-many',
    ...CROW,
    inset: 10,
    path: (ctx: MarkerCtx) => outlined(1, ctx.size, ...CROW_FOOT, ...crowZero(-7.5, ctx)),
  },
];
