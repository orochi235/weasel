/**
 * What a node keeps per anchor or per point of its path beside the geometry,
 * carried through an anchor edit: a skin's weights, the fill's and the
 * stroke's vertex colors, and the stroke's widths. The edit says where each
 * new point came from (`editAnchorSetTracked`); everything here follows it.
 */
import { anchorOriginsOf, lerp, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import { blendVertexWidths, vertexWidthFallbackOf, type VertexWidth } from '@weasel-js/paint';
import type { Skin } from '@weasel-js/animator';
import { remapSkin } from '../../animation/rig/skinBinding';

/** Channels per anchor in a `vertexColors` array. */
const COLOR_STRIDE = 4;

interface AnchorDataCarrier {
  skin?: Skin;
  vertexColors?: number[];
  stroke?: { vertexColors?: number[]; vertexWidths?: VertexWidth[]; width?: number | { px: number } } | null;
}

type Edit = { before: PolygonPath; after: PolygonPath; origins: readonly (PointOrigin | null)[] };

const swapped = (w: VertexWidth): VertexWidth => (typeof w === 'number' ? w : { left: w.right, right: w.left });

/**
 * A stroke's `vertexWidths` through an edit. A kept anchor keeps its entry,
 * its sides traded where its subpath now runs the other way; a made one
 * blends the two it came between (`blendVertexWidths`) against what an unset
 * entry draws at (`vertexWidthFallbackOf`); a deleted one's entry goes.
 * Unset stays `NaN`.
 */
function carryWidths(widths: readonly VertexWidth[], fallback: number, { before, after, origins }: Edit): VertexWidth[] {
  return anchorOriginsOf(before, after, origins).map((o) => {
    if (!o) return Number.NaN;
    let entry: VertexWidth = widths[o.a] ?? Number.NaN;
    if (o.t !== 0 && o.b !== o.a) entry = blendVertexWidths(widths[o.a], widths[o.b], o.t, fallback);
    return o.reversed ? swapped(entry) : entry;
  });
}

function colorKnown(values: readonly number[], at: number): boolean {
  for (let c = 0; c < COLOR_STRIDE; c++) {
    if (!Number.isFinite(values[at + c])) return false;
  }
  return true;
}

function carryColors(values: readonly number[], { before, after, origins }: Edit): number[] {
  const colors: number[] = [];
  for (const origin of anchorOriginsOf(before, after, origins)) {
    const a = origin ? origin.a * COLOR_STRIDE : -COLOR_STRIDE;
    const b = origin ? origin.b * COLOR_STRIDE : a;
    const t = origin && a !== b ? origin.t : 0;
    const aKnown = colorKnown(values, a);
    const bKnown = t !== 0 && colorKnown(values, b);
    for (let c = 0; c < COLOR_STRIDE; c++) {
      const left = aKnown ? values[a + c] : 1;
      const right = bKnown ? values[b + c] : 1;
      colors.push(aKnown || bKnown ? lerp(left, right, t) : Number.NaN);
    }
  }
  return colors;
}

/**
 * The per-anchor fields of `data`, renumbered for the edit from `before` to
 * `after`, to lay over it; empty when it holds none. Only what `data`
 * already has is written.
 */
export function anchorDataPatch(
  data: unknown,
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
): Record<string, unknown> {
  if (!data || typeof data !== 'object') return {};
  const d = data as AnchorDataCarrier;
  const edit = { before, after, origins };
  const colors = (values: number[]) => carryColors(values, edit);
  const patch: AnchorDataCarrier = {};
  if (d.skin) patch.skin = remapSkin(d.skin, origins);
  if (d.vertexColors) patch.vertexColors = colors(d.vertexColors);
  const stroke = d.stroke;
  if (stroke?.vertexColors || stroke?.vertexWidths) {
    patch.stroke = {
      ...stroke,
      ...(stroke.vertexColors ? { vertexColors: colors(stroke.vertexColors) } : {}),
      ...(stroke.vertexWidths ? { vertexWidths: carryWidths(stroke.vertexWidths, vertexWidthFallbackOf(stroke), edit) } : {}),
    };
  }
  return patch as Record<string, unknown>;
}

/**
 * `data` less each per-anchor array whose length does not match `anchors`, the anchor count of the path it
 * now holds: one carried over from a path with other anchors names points that are not there. `data` itself
 * when nothing is dropped. A skin is not checked here; it goes with the other geometry-bound data.
 */
export function withAnchorDataFitting<T>(data: T, anchors: number): T {
  if (!data || typeof data !== 'object') return data;
  const d = data as AnchorDataCarrier;
  const fits = (values: readonly unknown[] | undefined, stride: number) => !values || values.length === anchors * stride;
  const stroke = d.stroke;
  const strokeFits = !stroke || (fits(stroke.vertexWidths, 1) && fits(stroke.vertexColors, COLOR_STRIDE));
  if (fits(d.vertexColors, COLOR_STRIDE) && strokeFits) return data;
  const out = { ...d } as AnchorDataCarrier;
  if (!fits(d.vertexColors, COLOR_STRIDE)) delete out.vertexColors;
  if (!strokeFits && stroke) {
    const { vertexWidths, vertexColors, ...rest } = stroke;
    out.stroke = {
      ...rest,
      ...(vertexWidths && fits(vertexWidths, 1) ? { vertexWidths } : {}),
      ...(vertexColors && fits(vertexColors, COLOR_STRIDE) ? { vertexColors } : {}),
    };
  }
  return out as T;
}

/** `data` less every per-anchor array: for a path whose anchors do not come from the one `data` held. */
export function withoutAnchorData<T>(data: T): T {
  return withAnchorDataFitting(data, Number.NaN);
}
