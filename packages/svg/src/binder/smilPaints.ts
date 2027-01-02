/**
 * A leaf's or a group's paint attributes as fields of its data, for `sceneDataTarget`: `fill` and
 * `stroke` as RGBA in 0..1, `stroke-width`, `stroke-dasharray` and `stroke-dashoffset` as the
 * document writes them, scaled into the node by the factor its import scaled them by.
 */
import { rgbaToHex, tryParseColor, type Paint, type Stroke } from '@weasel-js/paint';
import { createTarget, type Target, type TargetAxes } from '@weasel-js/animator';
import { restDataField, showDataField, type DataLens } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { SvgLatentStroke } from '../types';
import { letGoAxes } from './letGoAxes';
import { painted, unpainted } from './ownPaint';
import type { SvgClipScene } from './smilGeometry';
import { zeroPathDash } from '../properties/statedLength';
import { repeatedTo } from '../smil/smilValues';

type Data = Record<string, unknown>;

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
 *  leaves it, takes one; a stroke `latent`, the one its element writes, else SVG's initial width of 1, times `scale`.
 *  The empty list gives a node back the paint it has of its own. */
function colorLens(field: 'fill' | 'stroke', scale: number, opacity: number, latent?: SvgLatentStroke): DataLens<Data, number[]> {
  return {
    key: `svg:${field}`,
    get(data) {
      const p = paintOf(data, field);
      const rgba = p && 'color' in p && typeof p.color === 'string' ? tryParseColor(p.color) : null;
      if (!rgba) return [0, 0, 0, 1];
      const [r, g, b, a] = rgba;
      return [r, g, b, opacity > 0 ? clamp01((a * (p?.opacity ?? 1)) / opacity) : a];
    },
    with(data, rgba) {
      if (rgba.length === 0) return unpainted(data, field);
      const [r, g, b, a] = rgba;
      const paint: Paint = { kind: 'solid', color: rgbaToHex([clamp01(r), clamp01(g), clamp01(b), clamp01(a)]), ...(opacity !== 1 ? { opacity } : {}) };
      return painted(data, field, paint, field === 'stroke' ? (latent ?? { width: scale }) : {});
    },
  };
}

const pxOf = (w: unknown): number | undefined => (typeof w === 'object' && w !== null && 'px' in w ? (w as { px: number }).px : undefined);

/** What a stroke's lengths are written times: `scale`, or 1 for a non-scaling stroke, whose width is `{ px }` and
 *  whose dashes the import left in their own units. */
const scaleIn = (stroke: Stroke | undefined, scale: number): number => (pxOf(stroke?.width) === undefined ? scale : 1);

/** `v` out of a stroke that holds it times `k`; 0 at a `k` of 0, which leaves nothing to read back. */
const unscaled = (v: number, k: number): number => (k === 0 ? 0 : v / k);

/** A number of the stroke's, written times `scale`, and `dashScale` whatever the width; a non-scaling width, `{ px }`,
 *  read and written in its own px. */
function strokeNumberLens(key: string, field: 'width' | 'dashOffset', scale: number, dashScale = 1): DataLens<Data, number> {
  return {
    key,
    get(data) {
      const stroke = data.stroke as Stroke | undefined;
      const v = stroke?.[field];
      return pxOf(v) ?? unscaled((v as number | undefined) ?? 0, scaleIn(stroke, scale) * dashScale);
    },
    with(data, v) {
      if (typeof data.stroke !== 'object' || !data.stroke) return data;
      const stroke = data.stroke as Stroke;
      return { ...data, stroke: { ...stroke, [field]: pxOf(stroke[field]) === undefined ? v * scaleIn(stroke, scale) * dashScale : { px: v } } };
    },
  };
}

/** The stroke's dash, as long as `length` at least: repeated out to it where its length divides it, and a solid
 *  stroke's none as zeros, as its track writes them; written back with no dash where every entry is 0. `dashScale` is
 *  what the shape's `pathLength` scales it by, whatever the width. */
function dashLens(scale: number, length: number, dashScale: number): DataLens<Data, number[]> {
  return {
    key: 'svg:stroke-dasharray',
    get(data) {
      const stroke = data.stroke as Stroke | undefined;
      const dash = (stroke?.dash ?? []).map((d) => unscaled(d, scaleIn(stroke, scale) * dashScale));
      if (dash.length === 0) return new Array<number>(length).fill(0);
      return length > dash.length && length % dash.length === 0 ? repeatedTo(dash, length) : dash;
    },
    with(data, v) {
      if (typeof data.stroke !== 'object' || !data.stroke) return data;
      const { dash: _dash, ...stroke } = data.stroke as Stroke;
      if (dashScale === 0) {
        const dash = zeroPathDash(v, stroke.cap);
        return { ...data, stroke: dash === undefined ? stroke : { ...stroke, dash } };
      }
      const factor = scaleIn(stroke as Stroke, scale) * dashScale;
      const dash = v.map((d) => d * factor);
      return { ...data, stroke: dash.some((d) => d !== 0) ? { ...stroke, dash } : stroke };
    },
  };
}

/**
 * One target over the same field of several nodes, as a group's `fill` reaches every node that
 * takes it: its committed value is the first node's, and each value is shown and written on all,
 * through each node's own lens where `lens` is a function of the node. `axes` are its values' where they are not plain numbers.
 */
export function createSpreadTarget<T>(
  scene: SvgClipScene, nodes: readonly string[], lens: DataLens<Data, T> | ((node: string) => DataLens<Data, T>), axes?: TargetAxes<T>,
): Target<T> | undefined {
  const live = nodes.filter((id) => scene.get(id as NodeId));
  if (live.length === 0) return undefined;
  const lenses = new Map(live.map((id) => [id, typeof lens === 'function' ? lens(id) : lens]));
  const lensOf = (id: string): DataLens<Data, T> => lenses.get(id) as DataLens<Data, T>;
  const target: Target<T> = createTarget<T>({
    ...(axes ? { axes } : {}),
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

/** The axes of a `fill` or a `stroke`: RGBA, or the empty list for the paint each node has of its own. */
export const COLOR_AXES: TargetAxes<number[]> = letGoAxes([0, 0, 0, 1]);

/** How a paint attribute's values go into one node. */
export interface PaintLensOptions {
  /** What its lengths are scaled by. */
  scale: number;
  /** What its dashes and their offset are scaled by besides, as `SvgAnimatedFrom` has it. Default 1. */
  dashScale?: number;
  /** The least entries a dash array has. Default 0. */
  dashes?: number;
  /** The paint's opacity apart from the color's own alpha. Default 1. */
  opacity?: number;
  /** The stroke a color makes where there is none. */
  latent?: SvgLatentStroke;
}

/** The lens for paint attribute `attribute`; undefined for one that is not a paint attribute. */
export function paintLensFor(
  attribute: string, { scale, dashScale = 1, dashes = 0, opacity = 1, latent }: PaintLensOptions,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): DataLens<Data, any> | undefined {
  switch (attribute) {
    case 'fill': case 'stroke': return colorLens(attribute, scale, opacity, latent);
    case 'stroke-width': return strokeNumberLens('svg:stroke-width', 'width', scale);
    case 'stroke-dashoffset': return strokeNumberLens('svg:stroke-dashoffset', 'dashOffset', scale, dashScale);
    case 'stroke-dasharray': return dashLens(scale, dashes, dashScale);
    default: return undefined;
  }
}
