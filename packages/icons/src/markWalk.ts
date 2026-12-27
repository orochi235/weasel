/**
 * A glyph's markup resolved as the SVG renderer reads it: inherited paint from the root's defaults down through `<g>`
 * and nested `<svg>`, presentation attributes overridden by `style`, transforms and nested viewports accumulated
 * into the glyph's frame. A mark's cut is worked out from the tree, and hud draws from it.
 */
import { identity, multiply, pathFromD, translate, type Affine, type PolygonPath } from '@weasel-js/geom';
import { declared, type MarkupElement, type MarkupNode } from './markup';
import {
  aboutOrigin, dashArray, diagonal, length, opacity, paints, readTransform, viewBoxMap, type Viewport,
} from './markValues';

/** How a part paints once its inherited state is resolved. */
export interface GlyphPaint {
  /** Whether each puts down any paint: it has a color, shows, and is not fully transparent. */
  fills: boolean;
  strokes: boolean;
  /** Each color as written, or `currentColor` where that is the color the whole glyph is drawn in. */
  fill: string;
  stroke: string;
  fillOpacity: number;
  strokeOpacity: number;
  fillRule: 'nonzero' | 'evenodd';
  /** Whether `paint-order` puts the stroke under the fill. */
  strokeFirst: boolean;
  width: number;
  cap: 'butt' | 'round' | 'square';
  join: 'miter' | 'round' | 'bevel';
  miterLimit: number;
  dash?: number[];
  dashOffset: number;
}

/** What every resolved element has: its markup, its own transform and opacity, and what it holds. */
export interface GlyphNodeBase {
  el: MarkupElement;
  transform: Affine;
  opacity: number;
  /** The units it is drawn in, its own transform included, into the frame. */
  ctm: Affine;
  children: GlyphChild[];
}

/** A resolved element: a group, a nested viewport, or a part that paints. Elements that draw nothing are left out. */
export type GlyphNode =
  | GlyphNodeBase & { kind: 'group' }
  | GlyphNodeBase & {
    kind: 'viewport';
    /** The viewport in the element's units, and the affine taking its content there. */
    box: { x: number; y: number; w: number; h: number }; content: Affine;
    /** Whether content past the box is hidden. */
    clips: boolean;
  }
  | GlyphNodeBase & {
    kind: 'part'; paint: GlyphPaint;
    /** Its outline; absent for text, `<use>`, or anything else that cannot be read as one. */
    path?: PolygonPath;
  };

/** A resolved node, or text kept inside a part that cannot be read. */
export type GlyphChild = GlyphNode | string;

/** A resolved glyph: its tree, and whether every part of it was read. */
export interface GlyphWalk {
  nodes: GlyphChild[];
  readable: boolean;
}

const INHERITED = [
  'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
  'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'visibility',
  'color', 'paint-order',
] as const;
type State = ReadonlyMap<string, string>;

const INITIAL: State = new Map([
  ['fill', 'black'], ['fill-opacity', '1'], ['fill-rule', 'nonzero'], ['stroke', 'none'], ['stroke-width', '1'],
  ['stroke-opacity', '1'], ['stroke-linecap', 'butt'], ['stroke-linejoin', 'miter'], ['stroke-miterlimit', '4'],
  ['stroke-dasharray', 'none'], ['stroke-dashoffset', '0'], ['visibility', 'visible'],
  ['color', 'currentColor'], ['paint-order', 'normal'],
]);

const CONTAINERS = new Set(['g', 'a']);
const SHAPES = new Set(['path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect']);
/** Elements that draw nothing where they stand. */
const INERT = new Set([
  'defs', 'title', 'desc', 'metadata', 'symbol', 'clipPath', 'mask', 'marker', 'linearGradient', 'radialGradient',
  'pattern', 'filter',
]);
/** Properties whose effect on the ink the walk does not model, when set to anything but `none`. */
const UNMODELED = ['filter', 'marker', 'marker-start', 'marker-mid', 'marker-end', 'rotate', 'scale', 'translate'];

interface Ctx {
  readable: boolean;
  rootStroke: number;
}

/** The root's defaults, as `<Icon>`'s `<svg>` and a mark's group set them. */
function rootState(rootStroke: number): State {
  return new Map([...INITIAL, ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', String(rootStroke)],
    ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]);
}

const CURRENT = /^currentcolor$/i;

function inherit(parent: State, decl: ReadonlyMap<string, string>): State {
  const out = new Map(parent);
  for (const prop of INHERITED) {
    const v = decl.get(prop);
    if (v === undefined || v === 'inherit' || v === 'unset') continue;
    if (prop === 'color' && CURRENT.test(v)) continue;
    out.set(prop, v === 'initial' ? INITIAL.get(prop)! : v);
  }
  return out;
}

const pick = <T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(v ?? '') ? (v as T) : fallback;

function resolvePaint(state: State, vp: Viewport, ctx: Ctx): GlyphPaint {
  const colorOf = (prop: string) => (CURRENT.test(state.get(prop)!) ? state.get('color')! : state.get(prop)!);
  const [fill, stroke] = [colorOf('fill'), colorOf('stroke')];
  const [fillOpacity, strokeOpacity] = [opacity(state.get('fill-opacity')), opacity(state.get('stroke-opacity'))];
  const hidden = ['hidden', 'collapse'].includes(state.get('visibility')!);
  const width = length(state.get('stroke-width'), diagonal(vp));
  const dash = dashArray(state.get('stroke-dasharray'), diagonal(vp));
  if (width === undefined || dash === null) ctx.readable = false;
  const w = width ?? ctx.rootStroke;
  const join = state.get('stroke-linejoin');
  const limit = Number(state.get('stroke-miterlimit'));
  return {
    fills: !hidden && paints(fill) && fillOpacity > 0,
    strokes: !hidden && paints(stroke) && strokeOpacity > 0 && w > 0,
    fill, stroke, fillOpacity, strokeOpacity,
    fillRule: pick(state.get('fill-rule'), ['nonzero', 'evenodd'], 'nonzero'),
    strokeFirst: state.get('paint-order')!.split(/\s+/).find((w) => w !== 'markers') === 'stroke',
    width: w,
    cap: pick(state.get('stroke-linecap'), ['butt', 'round', 'square'], 'butt'),
    join: join === 'miter-clip' ? 'miter' : join === 'arcs' ? 'round' : pick(join, ['miter', 'round', 'bevel'], 'miter'),
    miterLimit: Number.isFinite(limit) && limit >= 1 ? limit : 4,
    ...(dash ? { dash } : {}),
    dashOffset: length(state.get('stroke-dashoffset'), diagonal(vp)) ?? 0,
  };
}

const arcRectD = (x: number, y: number, w: number, h: number, rx: number, ry: number) =>
  rx <= 0 || ry <= 0
    ? `M${x} ${y}H${x + w}V${y + h}H${x}Z`
    : `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}`
      + `A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}`
      + `V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
const ellipseD = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;

/** A shape's outline as path data; undefined when it draws nothing, null when a value cannot be read. */
function shapeD(name: string, decl: ReadonlyMap<string, string>, vp: Viewport): string | undefined | null {
  let bad = false;
  const len = (key: string, ref: number, fallback: number | undefined = 0) => {
    const v = decl.get(key);
    if (v === undefined || v === 'auto') return fallback;
    const l = length(v, ref);
    if (l === undefined) bad = true;
    return l ?? 0;
  };
  const d = (() => {
    switch (name) {
      case 'path': {
        const v = decl.get('d');
        const css = v && /^path\(\s*(["'])([\s\S]*)\1\s*\)$/.exec(v);
        if (v !== undefined && /^(?:path|none)\b/.test(v) && !css && v !== 'none') bad = true;
        return css ? css[2] : v === 'none' ? undefined : v;
      }
      case 'rect': {
        const [w, h] = [len('width', vp.w), len('height', vp.h)];
        if (!(w! > 0 && h! > 0)) return undefined;
        const rx0 = len('rx', vp.w, undefined);
        const ry0 = len('ry', vp.h, undefined);
        const rx = Math.min(rx0 ?? ry0 ?? 0, w! / 2), ry = Math.min(ry0 ?? rx0 ?? 0, h! / 2);
        return arcRectD(len('x', vp.w)!, len('y', vp.h)!, w!, h!, rx, ry);
      }
      case 'circle': {
        const r = len('r', diagonal(vp))!;
        return r > 0 ? ellipseD(len('cx', vp.w)!, len('cy', vp.h)!, r, r) : undefined;
      }
      case 'ellipse': {
        const rx0 = len('rx', vp.w, undefined), ry0 = len('ry', vp.h, undefined);
        const [rx, ry] = [rx0 ?? ry0 ?? 0, ry0 ?? rx0 ?? 0];
        return rx > 0 && ry > 0 ? ellipseD(len('cx', vp.w)!, len('cy', vp.h)!, rx, ry) : undefined;
      }
      case 'line': return `M${len('x1', vp.w)} ${len('y1', vp.h)}L${len('x2', vp.w)} ${len('y2', vp.h)}`;
      default: {
        // A list in error is drawn up to its last whole pair.
        const ns: number[] = [];
        for (const s of (decl.get('points') ?? '').trim().split(/\s*,\s*|\s+/)) {
          const n = Number(s);
          if (s === '' || !Number.isFinite(n)) break;
          ns.push(n);
        }
        if (ns.length < 4) return undefined;
        const pairs = Array.from({ length: Math.floor(ns.length / 2) }, (_, i) => `${ns[2 * i]} ${ns[2 * i + 1]}`);
        return `M${pairs.join('L')}${name === 'polygon' ? 'Z' : ''}`;
      }
    }
  })();
  return bad ? null : d;
}

/** A nested `<svg>`'s viewport and content mapping; undefined when it renders nothing. */
function viewportOf(decl: ReadonlyMap<string, string>, vp: Viewport, ctx: Ctx) {
  const len = (key: string, ref: number, fallback: number) => {
    const v = decl.get(key);
    if (v === undefined || v === 'auto') return fallback;
    const l = length(v, ref);
    if (l === undefined) ctx.readable = false;
    return l ?? fallback;
  };
  const [x, y, w, h] = [len('x', vp.w, 0), len('y', vp.h, 0), len('width', vp.w, vp.w), len('height', vp.h, vp.h)];
  if (!(w > 0 && h > 0)) return undefined;
  const raw = decl.get('viewBox')?.trim().split(/\s*,\s*|\s+/).map(Number);
  const vb = raw?.length === 4 && raw.every(Number.isFinite) ? raw : undefined;
  if (vb && !(vb[2]! > 0 && vb[3]! > 0)) return undefined;
  const content = multiply(translate(x, y), vb ? viewBoxMap(vb, w, h, decl.get('preserveAspectRatio')) : identity());
  const overflow = decl.get('overflow')?.toLowerCase();
  return {
    box: { x, y, w, h }, content, clips: overflow !== 'visible' && overflow !== 'auto',
    inner: vb ? { w: vb[2]!, h: vb[3]! } : { w, h },
  };
}

function walkNodes(
  nodes: readonly MarkupNode[], state: State, ctm: Affine, vp: Viewport, ctx: Ctx, inText: boolean,
): GlyphChild[] {
  const out: GlyphChild[] = [];
  for (const node of nodes) {
    if (typeof node === 'string') {
      if (inText) out.push(node);
      continue;
    }
    const decl = declared(node);
    const alpha = opacity(decl.get('opacity'));
    if (INERT.has(node.name) || decl.get('display') === 'none' || alpha === 0) continue;
    const own = inherit(state, decl);
    const t = aboutOrigin(readTransform(decl.get('transform')), decl.get('transform-origin'));
    if (!t.exact || decl.get('vector-effect') === 'non-scaling-stroke') ctx.readable = false;
    if (UNMODELED.some((p) => decl.has(p) && decl.get(p) !== 'none')) ctx.readable = false;
    const here = multiply(ctm, t.m);
    const base = { el: node, transform: t.m, opacity: alpha, ctm: here };
    if (CONTAINERS.has(node.name)) {
      out.push({ ...base, kind: 'group', children: walkNodes(node.children, own, here, vp, ctx, inText) });
    } else if (node.name === 'svg' && !inText) {
      const v = viewportOf(decl, vp, ctx);
      if (!v) continue;
      const { inner, ...viewport } = v;
      const children = walkNodes(node.children, own, multiply(here, v.content), inner, ctx, false);
      out.push({ ...base, ...viewport, kind: 'viewport', children });
    } else if (SHAPES.has(node.name) && !inText) {
      const paint = resolvePaint(own, vp, ctx);
      const d = shapeD(node.name, decl, vp);
      if (d === undefined) continue;
      if (d === null) ctx.readable = false;
      out.push({ ...base, kind: 'part', children: [], paint, ...(d === null ? {} : { path: pathFromD(d) }) });
    } else {
      // Text, `<use>`, an image or anything unknown: ink the walk cannot work out, so a mark is cut by outline.
      ctx.readable = false;
      const children = walkNodes(node.children, own, here, vp, ctx, true);
      out.push({ ...base, kind: 'part', children, paint: resolvePaint(own, vp, ctx) });
    }
  }
  return out;
}

/** Resolve `body`, drawn on a frame of `frame` units and stroked `rootStroke` wide where it does not say. */
export function walkGlyph(body: readonly MarkupNode[], frame: number, rootStroke: number): GlyphWalk {
  const ctx: Ctx = { readable: true, rootStroke };
  const nodes = walkNodes(body, rootState(rootStroke), identity(), { w: frame, h: frame }, ctx, false);
  return { nodes, readable: ctx.readable };
}
