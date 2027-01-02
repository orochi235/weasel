/**
 * Tessellated glyph *outlines' strokes*, in em space: the sibling of
 * `outlineMeshCache`.
 *
 * A stroke's em-space mesh depends on `strokeWidth / fontSize`, so the width is
 * in the key, and a document that animates stroke width or font size will miss
 * every frame. The width is quantized before it reaches the key: neighboring
 * sub-quantum widths would otherwise each get their own entry and evict each
 * other. Dropped when `outlineGeneration()` moves, as `outlineMeshCache` is.
 */

import { DEG_TO_RAD, defaultOpenFill, pathFromD, type Path } from '@weasel-js/geom';
import { alignedRibbonStroke, strokeToPath, tessellateStroke } from '@weasel-js/stroke';
import { metricKey, type StrokeMetric } from '@weasel-js/stroke';
import { strokeTrimKey, type Stroke } from '@weasel-js/paint';
import { tessellate, type Mesh } from '@weasel-js/geom/tessellate';
import { OUTLINE_FLATTEN_TOLERANCE, outlineMesh } from './outlineMeshCache';
import { alignedRibbon } from '../draw/alignedRibbon';
import { outlineGeneration } from './outlineGeneration';

/** Cached ribbons before the cache is dropped wholesale. */
export const OUTLINE_STROKE_MESH_CACHE_LIMIT = 2048;

/**
 * Em-width quantum: a 0.001 em difference is a fifth of a screen pixel on
 * 200px text, and a slider dragged across a range lands on a bounded set of keys.
 * A width under a quarter em steps by at most 1/256 of itself instead, so a hairline
 * zoomed far in keeps its width and none rounds to zero.
 */
const WIDTH_QUANTUM = 1 / 1024;
const RELATIVE_BITS = 8;

let cache = new Map<string, Mesh>();
let generation = outlineGeneration();

/** Quantized em width, exported so the key builder and the tessellator agree
 *  on the number rather than each rounding for themselves. */
export function quantizeEmWidth(emWidth: number): number {
  if (!(emWidth > 0) || !Number.isFinite(emWidth)) return Math.round(emWidth / WIDTH_QUANTUM) * WIDTH_QUANTUM;
  const quantum = Math.min(WIDTH_QUANTUM, 2 ** (Math.floor(Math.log2(emWidth)) - RELATIVE_BITS));
  return Math.round(emWidth / quantum) * quantum;
}

/**
 * The em-space stroke tessellation of one glyph, or `null` when the ribbon has
 * no area — a zero or negative width, or a glyph whose path is empty (a space).
 *
 * `emWidth` is the stroke width in em, already quantized, and `stroke`'s dashes
 * are in em too. Given a `metric`, the ribbon is built in its space and both
 * are lengths there. `d` is only read on a miss.
 */
export function outlineStrokeMesh(
  glyphKey: string,
  d: string,
  emWidth: number,
  stroke: Stroke,
  metric?: StrokeMetric,
  rotate?: number,
): Mesh | null {
  if (!(emWidth > 0)) return null;
  const { nib } = stroke;
  const angle = nib && rotate ? (Number.isFinite(nib.angle) ? nib.angle : 0) + rotate * DEG_TO_RAD : nib?.angle;
  const key = [
    glyphKey, emWidth, stroke.join ?? 'miter', stroke.cap ?? 'butt',
    stroke.miterLimit ?? '', stroke.align ?? 'center', (stroke.dash ?? []).join(','), stroke.dashOffset ?? 0,
    nib ? `${angle}:${nib.ratio}` : '', stroke.varyingWidthJoinThreshold ?? '',
    stroke.vertexWidths?.length ? JSON.stringify(stroke.vertexWidths) : '', strokeTrimKey(stroke.trim),
    metricKey(metric),
    // An aligned ribbon is cut to the glyph's fill, whose open contours follow this rule.
    (stroke.align ?? 'center') === 'center' ? '' : defaultOpenFill(),
  ].join('|');

  if (generation !== outlineGeneration()) {
    generation = outlineGeneration();
    cache = new Map();
  }
  const cached = cache.get(key);
  if (cached !== undefined) return cached.indices.length === 0 ? null : cached;
  if (cache.size >= OUTLINE_STROKE_MESH_CACHE_LIMIT) cache = new Map();

  const glyph = pathFromD(d);
  // A glyph draws no heads.
  const sized = { ...stroke, nib: nib && angle !== nib.angle ? { ...nib, angle: angle! } : nib, width: emWidth, markerStart: undefined, markerMid: undefined, markerEnd: undefined };
  const align = stroke.align ?? 'center';
  const mesh = align === 'center'
    ? tessellateStroke(glyph, sized, { flattenTolerance: OUTLINE_FLATTEN_TOLERANCE, metric })
    : alignedGlyphRibbon(glyph, outlineMesh(glyphKey, d), sized, align === 'inner', metric);
  cache.set(key, mesh);
  return mesh.indices.length === 0 ? null : mesh;
}

/**
 * An aligned glyph ribbon, built as an aligned path stroke is: the centered
 * ribbon twice as wide, measured on the em-space contour as the centered one
 * is, cut to the glyph's fill on its side. Where only a stencil could cut it,
 * the stroke's outline is cut instead, built in the metric as the centered
 * one is, so a trim and vertex widths read along the glyph either way.
 */
function alignedGlyphRibbon(glyph: Path, fill: Mesh, sized: Stroke, inner: boolean, metric?: StrokeMetric): Mesh {
  const ribbon = tessellateStroke(glyph, alignedRibbonStroke(sized), { flattenTolerance: OUTLINE_FLATTEN_TOLERANCE, metric });
  const cut = alignedRibbon(ribbon, fill, inner);
  if (cut !== null) return cut;
  return tessellate(
    strokeToPath(glyph, sized, { flattenTolerance: OUTLINE_FLATTEN_TOLERANCE, metric }),
    { flattenTolerance: OUTLINE_FLATTEN_TOLERANCE },
  );
}

/** Test helper. Do not call from product code. */
export function _resetOutlineStrokeMeshCacheForTests(): void {
  cache = new Map();
}
