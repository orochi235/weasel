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

/** What the renderer multiplies a path's per-anchor colors by under `paint`, its opacity folded into the alpha: a
 *  solid's color, or white for any other paint. Null for no paint, or a color with no channels to read. */
function colorBase(paint: unknown): number[] | null {
  const p = paint as { kind?: string; color?: unknown; opacity?: number } | null | undefined;
  if (!p || typeof p !== 'object') return null;
  const solid = p.kind === undefined || p.kind === 'solid';
  const rgba = solid ? (typeof p.color === 'string' ? tryParseColor(p.color) : null) : [1, 1, 1, 1];
  return rgba && [rgba[0]!, rgba[1]!, rgba[2]!, rgba[3]! * (p.opacity ?? 1)];
}

/** Whether `paint` is a solid whose color has channels to read: what a path with no colors of its own shows. */
const isReadableSolid = (paint: unknown) => {
  const kind = (paint as { kind?: string } | null | undefined)?.kind;
  return (kind === undefined || kind === 'solid') && colorBase(paint) !== null;
};

const WHITE = [1, 1, 1, 1];

/** The opaque white a joined channel is painted with where its paths' bases differ, so each anchor's own color shows. */
const whitePaint = () => ({ color: '#ffffff' });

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
 * One per-anchor color array for the paths joined, each anchor showing the color it showed before: the renderer
 * multiplies an entry by its path's base (`colorBase`). Where every path's base is the same, the arrays join as they
 * are, a path with none filled with white, and the paint stays. Where they differ, each anchor gets its shown color,
 * its entry (or white) times its own path's base, and `repaint` says the channel takes an opaque white paint, since
 * dividing by `keep`'s base fails wherever one of its channels is 0. Null when no path has an array, or one without
 * an array has no solid paint to show.
 */
function joinedColors(
  sources: readonly { data: Carrier; anchors: number }[],
  own: (data: Carrier) => readonly number[] | undefined,
  paintOf: (data: Carrier) => unknown,
): { values: number[]; repaint: boolean } | null {
  const fits = (s: { data: Carrier; anchors: number }) => own(s.data)?.length === s.anchors * COLOR_STRIDE;
  if (!sources.some(fits)) return null;
  if (sources.some((s) => !fits(s) && !isReadableSolid(paintOf(s.data)))) return null;
  const bases = sources.map((s) => colorBase(paintOf(s.data)));
  const same = bases.some((b) => b === null) || bases.every((b) => b!.every((v, k) => v === bases[0]![k]));
  const values: number[] = [];
  sources.forEach((s, at) => {
    const entries = fits(s) ? own(s.data)! : null;
    for (let i = 0; i < s.anchors * COLOR_STRIDE; i++) {
      const entry = entries ? entries[i]! : WHITE[i % COLOR_STRIDE]!;
      values.push(same ? entry : entry * bases[at]![i % COLOR_STRIDE]!);
    }
  });
  return { values, repaint: !same };
}

/**
 * The per-anchor widths and colors of `keep` and `drop` through their join from `before` (the two paths' subpaths,
 * `keep`'s first, written out again from their anchors when there are two) to `after`, with `origins` as `editAnchorSetTracked` answered: each anchor takes its own path's
 * value, a reversed one's sides traded, a merged end the anchor that stays. A path without widths fills its anchors
 * with its own width, and colors join as `joinedColors` says, the channel repainted white where it says to; a channel
 * that cannot be joined so is dropped, as a stroke's is where `keep`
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
  const strokeColors = joinedColors(sources, (d) => strokeOf(d)?.vertexColors, (d) => strokeOf(d)?.paint);
  const fillColors = joinedColors(sources, (d) => d.vertexColors, fillPaintOf);
  if (!fillColors && !(stroke && (widths || strokeColors))) return {};
  const { vertexColors: _keepsFillColors, ...rest } = data;
  const combined: Carrier = { ...rest, ...(fillColors ? { vertexColors: fillColors.values } : {}) };
  if (stroke) {
    const { vertexWidths: _keepsWidths, vertexColors: _keepsColors, ...plain } = stroke;
    combined.stroke = {
      ...plain,
      ...(strokeColors?.repaint ? { paint: whitePaint() } : {}),
      ...(widths ? { vertexWidths: widths } : {}),
      ...(strokeColors ? { vertexColors: strokeColors.values } : {}),
    };
  }
  const { skin: _skinIsGeometryBound, ...patch } = anchorDataPatch({ ...combined, skin: undefined }, before, after, origins);
  return fillColors?.repaint ? { ...patch, fill: { ...(data.fill as Fill), paint: whitePaint() } } : patch;
}
