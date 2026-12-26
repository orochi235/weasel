/**
 * A mark's markup walked as the SVG renderer draws it: inherited paint from the root's defaults down through `<g>`
 * and nested `<svg>`, presentation attributes overridden by `style`, transforms and nested viewports accumulated
 * into the mark's frame. It yields the ink each part lays down, clipped, and the resolved tree the outline cut is
 * written from when some part cannot be read.
 */
import { flatSubpaths, identity, multiply, pathFromD, transformPoint, translate, type Affine, type PolygonPath } from '@weasel-js/geom';
import { strokeToPath } from '@weasel-js/stroke';
import { clipRing, type Pt } from './markHull';
import { declared, type MarkupElement, type MarkupNode } from './markup';
import {
  aboutOrigin, dashArray, diagonal, length, opacity, paints, readTransform, stretches, viewBoxMap, type Viewport,
} from './markValues';

/** How a part paints once its inherited state is resolved. */
export interface PartPaint {
  fills: boolean;
  strokes: boolean;
  width: number;
  cap: 'butt' | 'round' | 'square';
  join: 'miter' | 'round' | 'bevel';
  miterLimit: number;
  dash?: number[];
  dashOffset: number;
}

/** A walked element: a group, a nested viewport, or a part that paints, each with the transform into the frame. */
export type InkNode =
  | { kind: 'group'; el: MarkupElement; children: InkChild[] }
  | {
    kind: 'viewport'; el: MarkupElement; children: InkChild[];
    /** The viewport in its parent's units, and the affine taking its content there. */
    box: { x: number; y: number; w: number; h: number }; content: Affine; clips: boolean;
    /** Its parent's units into the frame. */
    ctm: Affine;
  }
  | { kind: 'part'; el: MarkupElement; children: InkChild[]; paint: PartPaint; ctm: Affine };

/** A walked node, or text kept inside a part the walk cannot read. */
export type InkChild = InkNode | string;

/** What a walk found: the tree, the ink in the frame, and whether every part of the mark was read. */
export interface MarkWalk {
  nodes: InkChild[];
  ink: Pt[];
  /** How far inside the ink its points may fall, on the frame: a round end or join is drawn in chords. */
  shortfall: number;
  readable: boolean;
}

const INHERITED = [
  'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
  'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'visibility',
] as const;
type State = ReadonlyMap<string, string>;

const INITIAL: State = new Map([
  ['fill', 'black'], ['fill-opacity', '1'], ['fill-rule', 'nonzero'], ['stroke', 'none'], ['stroke-width', '1'],
  ['stroke-opacity', '1'], ['stroke-linecap', 'butt'], ['stroke-linejoin', 'miter'], ['stroke-miterlimit', '4'],
  ['stroke-dasharray', 'none'], ['stroke-dashoffset', '0'], ['visibility', 'visible'],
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
  ink: Pt[];
  shortfall: number;
  /** Flatness, in the frame's units. */
  tolerance: number;
  markStroke: number;
}

/** The root's defaults, as `<Icon>`'s `<svg>` and the mark's group set them. */
function rootState(markStroke: number): State {
  return new Map([...INITIAL, ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', String(markStroke)],
    ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]);
}

function inherit(parent: State, decl: ReadonlyMap<string, string>): State {
  const out = new Map(parent);
  for (const prop of INHERITED) {
    const v = decl.get(prop);
    if (v === undefined || v === 'inherit' || v === 'unset') continue;
    out.set(prop, v === 'initial' ? INITIAL.get(prop)! : v);
  }
  return out;
}

const pick = <T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(v ?? '') ? (v as T) : fallback;

function resolvePaint(state: State, vp: Viewport, ctx: Ctx): PartPaint {
  const hidden = ['hidden', 'collapse'].includes(state.get('visibility')!);
  const width = length(state.get('stroke-width'), diagonal(vp));
  const dash = dashArray(state.get('stroke-dasharray'), diagonal(vp));
  if (width === undefined || dash === null) ctx.readable = false;
  const w = width ?? ctx.markStroke;
  const join = state.get('stroke-linejoin');
  const limit = Number(state.get('stroke-miterlimit'));
  return {
    fills: !hidden && paints(state.get('fill')) && opacity(state.get('fill-opacity')) > 0,
    strokes: !hidden && paints(state.get('stroke')) && opacity(state.get('stroke-opacity')) > 0 && w > 0,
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

/** A flattened path's runs as rings of points: a fill closes every run, and a run of fewer than three encloses nothing. */
function rings(path: PolygonPath, tolerance: number): number[][] {
  const { closed, open } = flatSubpaths(path, tolerance);
  return [...closed, ...open].filter((r) => r.length >= 6).map((r) => [...r]);
}

/** `strokeToPath` draws a round end or join as chords of this angle whatever the flatness asked for, each falling
 *  inside its arc by `1 - cos(step / 2)` of the radius. */
const ROUND_CHORD = (10 * Math.PI) / 180;

/** The ink a part lays down, in the frame and clipped, added to `ctx.ink`. */
function addInk(path: PolygonPath, paint: PartPaint, ctm: Affine, clips: readonly Pt[][], ctx: Ctx): void {
  const { min, max } = stretches(ctm);
  if (!(min > 1e-12)) return;
  const tolerance = ctx.tolerance / max;
  const local: number[][] = [];
  if (paint.fills) local.push(...rings(path, tolerance));
  if (paint.strokes) {
    const outline = strokeToPath(path, {
      width: paint.width, cap: paint.cap, join: paint.join, miterLimit: paint.miterLimit,
      ...(paint.dash ? { dash: paint.dash, dashOffset: paint.dashOffset } : {}),
    }, { flattenTolerance: tolerance });
    local.push(...rings(outline, tolerance));
    if (paint.cap === 'round' || paint.join === 'round') {
      ctx.shortfall = Math.max(ctx.shortfall, max * (paint.width / 2) * (1 - Math.cos(ROUND_CHORD / 2)));
    }
  }
  for (const ring of local) {
    let pts: Pt[] = [];
    for (let i = 0; i + 1 < ring.length; i += 2) pts.push(transformPoint(ctm, ring[i]!, ring[i + 1]!));
    for (const clip of clips) pts = clipRing(pts, clip);
    ctx.ink.push(...pts);
  }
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
  nodes: readonly MarkupNode[], state: State, ctm: Affine, clips: readonly Pt[][], vp: Viewport, ctx: Ctx, inText: boolean,
): InkChild[] {
  const out: InkChild[] = [];
  for (const node of nodes) {
    if (typeof node === 'string') {
      if (inText) out.push(node);
      continue;
    }
    const decl = declared(node);
    if (INERT.has(node.name) || decl.get('display') === 'none' || opacity(decl.get('opacity')) === 0) continue;
    const own = inherit(state, decl);
    const t = aboutOrigin(readTransform(decl.get('transform')), decl.get('transform-origin'));
    if (!t.exact || decl.get('vector-effect') === 'non-scaling-stroke') ctx.readable = false;
    if (UNMODELED.some((p) => decl.has(p) && decl.get(p) !== 'none')) ctx.readable = false;
    const here = multiply(ctm, t.m);
    if (CONTAINERS.has(node.name)) {
      out.push({ kind: 'group', el: node, children: walkNodes(node.children, own, here, clips, vp, ctx, inText) });
    } else if (node.name === 'svg' && !inText) {
      const v = viewportOf(decl, vp, ctx);
      if (!v) continue;
      const { x, y, w, h } = v.box;
      const edge: Pt[] = v.clips ? [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([px, py]) => transformPoint(here, px!, py!)) : [];
      const children = walkNodes(node.children, own, multiply(here, v.content), v.clips ? [...clips, edge] : clips, v.inner, ctx, false);
      out.push({ kind: 'viewport', el: node, children, box: v.box, content: v.content, clips: v.clips, ctm: here });
    } else if (SHAPES.has(node.name) && !inText) {
      const paint = resolvePaint(own, vp, ctx);
      const d = shapeD(node.name, decl, vp);
      if (d === null) ctx.readable = false;
      else if (d === undefined) continue;
      else addInk(pathFromD(d), paint, here, clips, ctx);
      out.push({ kind: 'part', el: node, children: [], paint, ctm: here });
    } else {
      // Text, `<use>`, an image or anything unknown: ink the walk cannot work out, so the mark is cut by outline.
      ctx.readable = false;
      const children = walkNodes(node.children, own, here, clips, vp, ctx, true);
      out.push({ kind: 'part', el: node, children, paint: resolvePaint(own, vp, ctx), ctm: here });
    }
  }
  return out;
}

/** Walk `body`, drawn on a frame of `frame` units at `markStroke`, flattening curves to within `tolerance`. */
export function walkMark(body: readonly MarkupNode[], frame: number, markStroke: number, tolerance: number): MarkWalk {
  const ctx: Ctx = { readable: true, ink: [], shortfall: 0, tolerance, markStroke };
  const nodes = walkNodes(body, rootState(markStroke), identity(), [], { w: frame, h: frame }, ctx, false);
  return { nodes, ink: ctx.ink, shortfall: ctx.shortfall, readable: ctx.readable };
}
