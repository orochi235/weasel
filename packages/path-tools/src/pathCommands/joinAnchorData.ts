import { countPathAnchors, editAnchorSetTracked, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import { type Fill, type Stroke, tryParseColor, vertexWidthFallbackOf, type VertexWidth } from '@weasel-js/paint';
import { anchorDataPatch, type AnyScene, inheritedPaintIn, type PathNode, withInheritedPaint } from '@weasel-js/core';

/** Channels per anchor in a `vertexColors` array. */
const COLOR_STRIDE = 4;

type Carrier = {
  vertexColors?: number[];
  fill?: unknown;
  stroke?: { width?: unknown; paint?: unknown; vertexWidths?: VertexWidth[]; vertexColors?: number[] } | string | null;
};

/** `node`'s data in the paint it shows, its `'inherit'` fill and stroke resolved through `scene`. */
function shownData(node: PathNode, scene: AnyScene | undefined): Carrier {
  const data = (node.node.data ?? {}) as Carrier;
  return withInheritedPaint(data, scene && inheritedPaintIn(scene, node.node)) as Carrier;
}

const strokeOf = ({ stroke }: Carrier) => (stroke && typeof stroke === 'object' ? stroke : undefined);

const fillPaintOf = ({ fill }: Carrier) => (fill && typeof fill === 'object' ? (fill as Fill).paint : undefined);

/** A solid paint's color as RGBA, or null for anything else. */
function solidRgba(paint: unknown): number[] | null {
  const p = paint as { kind?: string; color?: unknown } | null | undefined;
  if (!p || (p.kind !== undefined && p.kind !== 'solid') || typeof p.color !== 'string') return null;
  const rgba = tryParseColor(p.color);
  return rgba && [...rgba];
}

/**
 * `node`'s shown data and anchor count with its per-anchor arrays renumbered to its path written out again from its
 * anchors, as a join of two paths writes both before joining: a subpath a drawing command opened after a `Z` gains the
 * `M` its start lacked, so an array counted on the stored commands would miss that anchor.
 */
function rewritten(node: PathNode, scene: AnyScene | undefined): { data: Carrier; anchors: number } {
  const shown = shownData(node, scene);
  const n = countPathAnchors(node.path);
  // An array of another length names no anchors of this path; `joinedArray` fills over it.
  const fitting = <T>(values: T[] | undefined, stride: number) => (values?.length === n * stride ? values : undefined);
  const stroke = strokeOf(shown);
  const data: Carrier = {
    ...shown,
    vertexColors: fitting(shown.vertexColors, COLOR_STRIDE),
    ...(stroke ? { stroke: { ...stroke, vertexWidths: fitting(stroke.vertexWidths, 1), vertexColors: fitting(stroke.vertexColors, COLOR_STRIDE) } } : {}),
  };
  const again = editAnchorSetTracked(node.path, () => true)!;
  return { data: { ...data, ...anchorDataPatch(data, node.path, again.path, again.origins) }, anchors: countPathAnchors(again.path) };
}

/**
 * One per-anchor array for the paths joined, each path's own or, where it has none, its anchors filled
 * with `base` of it; null when neither has one, or a path without one has no base to fill from.
 */
function joinedArray<T>(
  sources: readonly { data: Carrier; anchors: number }[],
  own: (data: Carrier) => readonly T[] | undefined,
  base: (data: Carrier) => readonly T[] | null,
  stride: number,
): T[] | null {
  if (!sources.some((s) => own(s.data))) return null;
  const out: T[] = [];
  for (const { data, anchors } of sources) {
    const values = own(data);
    if (values && values.length === anchors * stride) {
      out.push(...values);
      continue;
    }
    const fill = base(data);
    if (!fill) return null;
    for (let i = 0; i < anchors; i++) out.push(...fill);
  }
  return out;
}

/**
 * The per-anchor widths and colors of `keep` and `drop` through their join from `before` (the two paths' subpaths,
 * `keep`'s first, written out again from their anchors when there are two) to `after`, with `origins` as `editAnchorSetTracked` answered: each anchor takes its own path's
 * value, a reversed one's sides traded, a merged end the anchor that stays. A path without an array fills its anchors
 * with its own width or solid paint; a channel that cannot be joined so is dropped, as a stroke's is where `keep`
 * shows no stroke. Paint is read as it shows, inherited through `scene`; an inherited stroke is written out where it
 * takes a channel, which lives in the stroke's record. A patch to lay over `keep`'s data; empty when neither path
 * carries any.
 */
export function joinedAnchorData(
  keep: PathNode,
  drop: PathNode | null,
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
  scene: AnyScene | undefined,
): Record<string, unknown> {
  const sources = drop
    ? [rewritten(keep, scene), rewritten(drop, scene)]
    : [{ data: shownData(keep, scene), anchors: countPathAnchors(keep.path) }];
  const data = sources[0]!.data;
  const stroke = strokeOf(data);
  const widths = joinedArray<VertexWidth>(
    sources, (d) => strokeOf(d)?.vertexWidths,
    (d) => { const s = strokeOf(d); return [s ? vertexWidthFallbackOf(s as Pick<Stroke, 'width'>) : Number.NaN]; }, 1,
  );
  const strokeColors = joinedArray<number>(sources, (d) => strokeOf(d)?.vertexColors, (d) => solidRgba(strokeOf(d)?.paint), COLOR_STRIDE);
  const fillColors = joinedArray<number>(sources, (d) => d.vertexColors, (d) => solidRgba(fillPaintOf(d)), COLOR_STRIDE);
  if (!fillColors && !(stroke && (widths || strokeColors))) return {};
  const { vertexColors: _keepsFillColors, ...rest } = data;
  const combined: Carrier = { ...rest, ...(fillColors ? { vertexColors: fillColors } : {}) };
  if (stroke) {
    const { vertexWidths: _keepsWidths, vertexColors: _keepsColors, ...plain } = stroke;
    combined.stroke = { ...plain, ...(widths ? { vertexWidths: widths } : {}), ...(strokeColors ? { vertexColors: strokeColors } : {}) };
  }
  const { skin: _skinIsGeometryBound, ...patch } = anchorDataPatch({ ...combined, skin: undefined }, before, after, origins);
  return patch;
}
