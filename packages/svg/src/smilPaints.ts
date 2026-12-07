/**
 * A leaf's or a group's paint attributes as fields of its data, for `sceneDataTarget`: `fill` and
 * `stroke` as RGBA in 0..1, `stroke-width`, `stroke-dasharray` and `stroke-dashoffset` as the
 * document writes them, scaled into the node by the factor its import scaled them by.
 */
import { rgbaToHex, tryParseColor } from '@weasel-js/paint';
import { createTarget, type Target } from '@weasel-js/animator';
import { restDataField, showDataField, type DataLens, type NodeId, type Paint, type Stroke } from '@weasel-js/core';
import type { SvgClipScene } from './smilGeometry';
import { repeatedTo } from './smilValues';

type Data = Record<string, unknown>;
type Rgba = [number, number, number, number];

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

const paintOf = (data: Data, field: 'fill' | 'stroke'): Paint | undefined => {
  const holder = data[field];
  return typeof holder === 'object' && holder !== null ? (holder as { paint?: Paint }).paint : undefined;
};

/** The opacity `data`'s `field` paint has apart from its color's own `alpha`, which the import folded into it: its
 *  `fill-opacity` or `stroke-opacity`, times every enclosing opacity. */
export function paintOpacityOf(data: Data, field: 'fill' | 'stroke', alpha: number): number {
  const opacity = paintOf(data, field)?.opacity ?? 1;
  return alpha > 0 ? opacity / alpha : opacity;
}

/** `fill` or `stroke` as a color: what the paint's color reads as, its alpha what the paint shows apart from `opacity`,
 *  and a solid of the color given, its alpha in the color and `opacity` as the paint's. A node with none, as `none`
 *  leaves it, takes one; a stroke SVG's initial width of 1, times `scale`. */
function colorLens(field: 'fill' | 'stroke', scale: number, opacity: number): DataLens<Data, Rgba> {
  return {
    key: `svg:${field}`,
    get(data) {
      const p = paintOf(data, field);
      const rgba = p && 'color' in p && typeof p.color === 'string' ? tryParseColor(p.color) : null;
      if (!rgba) return [0, 0, 0, 1];
      const [r, g, b, a] = rgba;
      return [r, g, b, opacity > 0 ? clamp01((a * (p?.opacity ?? 1)) / opacity) : a];
    },
    with(data, [r, g, b, a]) {
      const held = data[field];
      const holder = typeof held === 'object' && held !== null ? held : field === 'stroke' ? { width: scale } : {};
      const paint: Paint = { kind: 'solid', color: rgbaToHex([clamp01(r), clamp01(g), clamp01(b), clamp01(a)]), ...(opacity !== 1 ? { opacity } : {}) };
      return { ...data, [field]: { ...holder, paint } };
    },
  };
}

const pxOf = (w: unknown): number | undefined => (typeof w === 'object' && w !== null && 'px' in w ? (w as { px: number }).px : undefined);

/** What a stroke's lengths are written times: `scale`, or 1 for a non-scaling stroke, whose width is `{ px }` and
 *  whose dashes the import left in their own units. */
const scaleIn = (stroke: Stroke | undefined, scale: number): number => (pxOf(stroke?.width) === undefined ? scale : 1);

/** A number of the stroke's, written times `scale`; a non-scaling width, `{ px }`, read and written in its own px. */
function strokeNumberLens(key: string, field: 'width' | 'dashOffset', scale: number): DataLens<Data, number> {
  return {
    key,
    get(data) {
      const stroke = data.stroke as Stroke | undefined;
      const v = stroke?.[field];
      return pxOf(v) ?? ((v as number | undefined) ?? 0) / scaleIn(stroke, scale);
    },
    with(data, v) {
      if (typeof data.stroke !== 'object' || !data.stroke) return data;
      const stroke = data.stroke as Stroke;
      return { ...data, stroke: { ...stroke, [field]: pxOf(stroke[field]) === undefined ? v * scaleIn(stroke, scale) : { px: v } } };
    },
  };
}

/** The stroke's dash, as long as `length` at least: repeated out to it where its length divides it, and a solid
 *  stroke's none as zeros, as its track writes them; written back with no dash where every entry is 0. */
function dashLens(scale: number, length: number): DataLens<Data, number[]> {
  return {
    key: 'svg:stroke-dasharray',
    get(data) {
      const stroke = data.stroke as Stroke | undefined;
      const dash = (stroke?.dash ?? []).map((d) => d / scaleIn(stroke, scale));
      if (dash.length === 0) return new Array<number>(length).fill(0);
      return length > dash.length && length % dash.length === 0 ? repeatedTo(dash, length) : dash;
    },
    with(data, v) {
      if (typeof data.stroke !== 'object' || !data.stroke) return data;
      const { dash: _dash, ...stroke } = data.stroke as Stroke;
      const s = scaleIn(stroke as Stroke, scale);
      return { ...data, stroke: v.some((d) => d !== 0) ? { ...stroke, dash: v.map((d) => d * s) } : stroke };
    },
  };
}

/**
 * One target over the same field of several nodes, as a group's `fill` reaches every node that
 * takes it: its committed value is the first node's, and each value is shown and written on all,
 * through each node's own lens where `lens` is a function of the node.
 */
export function createSpreadTarget<T>(scene: SvgClipScene, nodes: readonly string[], lens: DataLens<Data, T> | ((node: string) => DataLens<Data, T>)): Target<T> | undefined {
  const live = nodes.filter((id) => scene.get(id as NodeId));
  if (live.length === 0) return undefined;
  const lenses = new Map(live.map((id) => [id, typeof lens === 'function' ? lens(id) : lens]));
  const lensOf = (id: string): DataLens<Data, T> => lenses.get(id) as DataLens<Data, T>;
  const target: Target<T> = createTarget<T>({
    get: () => lensOf(live[0]).get(scene.get(live[0] as NodeId)?.data ?? {}),
    set(value) {
      scene.untracked(() => {
        for (const id of live) {
          const n = scene.get(id as NodeId);
          if (n) scene.update(id as NodeId, { data: lensOf(id).with(n.data, value) });
        }
      });
    },
    show(value) {
      for (const id of live) {
        if (target.active) showDataField(scene, id, lensOf(id), value);
        else restDataField(scene, id, lensOf(id).key);
      }
    },
    publish: () => scene.overrides.commit(),
  });
  return target;
}

/** The lens for paint attribute `attribute`, its lengths scaled by `scale`, a dash array as long as `dashes` at
 *  least, and a color under `opacity`, the paint's apart from the color's own alpha; undefined for one that is not a
 *  paint attribute. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function paintLensFor(attribute: string, scale: number, dashes = 0, opacity = 1): DataLens<Data, any> | undefined {
  switch (attribute) {
    case 'fill': case 'stroke': return colorLens(attribute, scale, opacity);
    case 'stroke-width': return strokeNumberLens('svg:stroke-width', 'width', scale);
    case 'stroke-dashoffset': return strokeNumberLens('svg:stroke-dashoffset', 'dashOffset', scale);
    case 'stroke-dasharray': return dashLens(scale, dashes);
    default: return undefined;
  }
}
