/**
 * A clip and the SVG nodes it moves written as a Lottie animation: one shape layer per path, its
 * geometry baked in, with the clip's opacity and trim tracks keyframed on it.
 */
import { sampleTrack, type Clip, type ClipSampledTrack, type SampledTrack } from '@weasel-js/animator';
import { boundsOfPath, identity, multiply, rotatePathAbout, transformPath, type Affine, type Path, type Rect } from '@weasel-js/geom';
import { dashPattern, tryParseColor } from '@weasel-js/paint';
import { lossesOf, type KindFields } from '@weasel-js/registry';
import { framedContentOf, settledPaint, svgBoundsOf, type SvgGroupNode, type SvgNode, type SvgPaint, type SvgPathNode, type SvgStroke } from '@weasel-js/svg';
import {
  clipTimingOf, createWarnOnce, nodeKindsIn, pathsIn, planWritableClip, strokeLossWarning, strokelessTrimWarning, trimEdgesOf, trimsByLength, uniformScaleOf, writableTracks, type Frame, type PlannedTrack,
  type Warn,
} from '@weasel-js/svg/internal';
import { crossingsIn, SAME, sideIn } from './crossings';
import { scalarOf } from './keyframes';
import { lottieShapesOf } from './shape';
import type {
  LottieAnimation, LottieDash, LottieFill, LottieGroup, LottieGroupTransform, LottiePoint, LottieScalar, LottieShapeItem, LottieShapeLayer, LottieStatic,
  LottieStroke, LottieTransform, LottieTrim,
} from './types';
import { CLIP, CLIP_KEY, CLIP_TRACK, GROUP, PATH, STROKE } from './writeCoverage';

/** What `writeLottie` takes beside the SVG nodes and the clip. */
export interface WriteLottieOptions {
  /** Frames a second. Default 60. */
  fps?: number;
  /** Called once for each thing the animation cannot carry. */
  onWarn?: (message: string) => void;
  /** The canvas, in the nodes' coordinates. Default: `svgBoundsOf` of the nodes without their groups' clips, which are not written. */
  viewBox?: Rect;
}

/**
 * A path node with everything above it folded in: `ctm` maps its path to the root. Where `ctm` keeps
 * the path's shape, `path` is in root coordinates; otherwise it is in the node's own and `placed`
 * is the transform its group carries, so a trim and a stroke follow `ctm` as SVG's do.
 */
interface Leaf { node: SvgPathNode; path: Path; ctm: Affine; opacity: number; placed?: LottieGroupTransform }

const held = <T>(k: T): LottieStatic<T> => ({ a: 0, k });
/** `ms` as a frame count, to four decimals. */
const frameOf = (ms: number, fps: number): number => Number(((ms / 1000) * fps).toFixed(4));
const CAPS = { butt: 1, round: 2, square: 3 } as const;
const JOINS = { miter: 1, round: 2, bevel: 3 } as const;
function transformOf(position: LottiePoint, opacity: LottieScalar): LottieTransform {
  return { a: held([0, 0]), p: held(position), s: held([100, 100]), r: held(0), o: opacity };
}

/** Whether `ctm` turns, moves and scales evenly, so lengths along a path keep their proportions under it. */
function keepsShape([a, b, c, d]: Affine): boolean {
  const tolerance = 1e-9 * Math.max(1, a * a + b * b);
  return Math.abs(a * a + b * b - (c * c + d * d)) <= tolerance && Math.abs(a * c + b * d) <= tolerance;
}

const DEG = 180 / Math.PI;

/**
 * `ctm` as a group's `tr`: lottie-web composes position, rotation, a skew along x (`sa` 0), then scale,
 * so `ctm` is factored as a turn times an upper-triangular shear and scale. Null where it collapses.
 */
function placedBy([a, b, c, d, e, f]: Affine): LottieGroupTransform | null {
  const sx = Math.hypot(a, b);
  const sy = (a * d - b * c) / sx;
  if (!(sx > 1e-12) || !(Math.abs(sy) > 1e-12)) return null;
  const sk = -Math.atan((a * c + b * d) / (sx * sy)) * DEG;
  return {
    ty: 'tr', ...transformOf([e, f], held(100)), s: held([sx * 100, sy * 100]), r: held(Math.atan2(b, a) * DEG),
    ...(sk === 0 ? {} : { sk: held(sk), sa: held(0) }),
  };
}

/** The drawn path nodes of `nodes` in document order, each in root coordinates. */
function leavesOf(nodes: readonly SvgNode[], warn: Warn, ctm: Affine = identity(), opacity = 1): Leaf[] {
  return nodes.flatMap((node): Leaf[] => {
    if (node.hidden) return [];
    if (node.kind === 'group') {
      for (const { lost } of lossesOf<Omit<SvgGroupNode, 'kind'>>(GROUP, node)) warn(lost);
      const own = node.opacity ?? 1;
      const leaves = leavesOf(node.children, warn, node.transform ? multiply(ctm, node.transform) : ctm, opacity * own);
      if (own !== 1 && leaves.length > 1) {
        warn('a group\'s opacity is applied to each path in it, so where they overlap they show through each other');
      }
      return leaves;
    }
    if (node.kind !== 'path') {
      warn(`a ${node.kind} node has no Lottie form here; it is skipped`);
      return [];
    }
    for (const { lost } of lossesOf<KindFields<SvgNode, 'path'>>(PATH, node)) warn(lost);
    // A framed path is drawn in its frame, as a group transform's content is.
    const content = framedContentOf(node);
    if (content) {
      const { frame, ...rest } = node;
      // A layer has no transform of a gradient's own, so one held in the document's space is placed in the frame.
      const fill = settledPaint(content.fill);
      const stroke = content.stroke && { ...content.stroke, paint: settledPaint(content.stroke.paint) };
      return leafOf({ ...rest, ...content, fill, ...(stroke ? { stroke } : {}) }, multiply(ctm, frame!), opacity);
    }
    return leafOf(node, ctm, opacity);
  });
}

/** Whether `ctm` flattens what it draws to a line or a point, of which SVG draws nothing. */
const collapses = ([a, b, c, d]: Affine): boolean => !(Math.abs(a * d - b * c) > 1e-12 * (a * a + b * b + c * c + d * d));

/** Path `node` under `ctm` as a leaf: in root coordinates where `ctm` keeps its shape, else placed by it; none where `ctm` collapses it. */
function leafOf(node: SvgPathNode, ctm: Affine, opacity: number): Leaf[] {
  if (collapses(ctm)) return [];
  let path = node.path;
  if (node.rotation) {
    const b = boundsOfPath(path);
    path = rotatePathAbout(path, b.x + b.width / 2, b.y + b.height / 2, node.rotation);
  }
  const placed = keepsShape(ctm) ? null : placedBy(ctm);
  return [placed ? { node, path, ctm, opacity, placed } : { node, path: transformPath(path, ctm), ctm, opacity }];
}

/** A solid paint as a Lottie color and opacity in percent; null for any other, warning where its color is unreadable. */
function colorOf(paint: SvgPaint, alpha: number, what: string, warn: Warn): { c: LottieStatic<number[]>; o: LottieScalar } | null {
  if (paint.kind !== 'solid') return null;
  const rgba = tryParseColor(paint.color);
  if (!rgba) {
    warn(`${what} color ${paint.color}, which this writer cannot read; it is skipped`);
    return null;
  }
  const [r, g, b, a] = rgba;
  return { c: held([r, g, b, 1]), o: held(a * (paint.opacity ?? 1) * alpha * 100) };
}

/**
 * What a length of `leaf`'s stroke, its width or a dash, is multiplied by as written: into root units where its path is in
 * them, else left in its own, which its group scales.
 */
function lengthScaleOf(stroke: SvgStroke, { ctm, placed }: Leaf, label: string, warn: Warn): number {
  if (typeof stroke.width === 'number') return placed ? 1 : uniformScaleOf(ctm);
  warn(`${label}'s stroke keeps its width on screen, which a Lottie stroke cannot; it is written as a width that scales with the animation`);
  if (!placed) return 1;
  warn(`${label}'s stroke keeps its width on screen under an uneven scale; it is written at the mean scale, which its group scales unevenly`);
  return 1 / uniformScaleOf(ctm);
}

/** The `dash` of a stroke as Lottie lists it, each length times `scale`. An odd list is written twice over, as SVG repeats it. */
function dashOf(dash: readonly number[], offset: number, scale: number): LottieDash[] {
  const lengths = dash.length % 2 === 0 ? dash : [...dash, ...dash];
  return [
    ...lengths.map((v, n): LottieDash => ({ n: n % 2 === 0 ? 'd' : 'g', v: held(v * scale) })),
    ...(offset !== 0 && Number.isFinite(offset) ? [{ n: 'o', v: held(offset * scale) } as const] : []),
  ];
}

function strokeOf(stroke: SvgStroke, leaf: Leaf, label: string, warn: Warn): LottieStroke | null {
  const dropped = [...new Set(lossesOf(STROKE, stroke).map(({ lost }) => lost))];
  if (dropped.length > 0) warn(strokeLossWarning(label, dropped));
  // The kit draws no line for a dash that is not finite.
  const dash = dashPattern(stroke.dash);
  if (dash === 'non-finite') return null;
  if (stroke.paint.kind === 'gradient') {
    warn(`${label} has a gradient stroke, which this writer does not write; it is skipped`);
    return null;
  }
  const color = colorOf(stroke.paint, stroke.opacity ?? 1, `${label} has a stroke`, warn);
  if (!color) return null;
  const scale = lengthScaleOf(stroke, leaf, label, warn);
  const width = typeof stroke.width === 'number' ? stroke.width : stroke.width.px;
  return {
    ty: 'st', ...color, w: held(width * scale), lc: CAPS[stroke.cap ?? 'butt'], lj: JOINS[stroke.join ?? 'miter'], ml: stroke.miterLimit ?? 4,
    ...(dash === 'solid' ? {} : { d: dashOf(dash, stroke.dashOffset ?? 0, scale) }),
  };
}

function fillOf({ node, path }: Leaf, label: string, warn: Warn): LottieFill | null {
  if (node.fill.kind === 'gradient') {
    warn(`${label} has a gradient fill, which this writer does not write; it is skipped`);
    return null;
  }
  const color = colorOf(node.fill, 1, `${label} has a fill`, warn);
  if (!color) return null;
  return { ty: 'fl', ...color, r: path.kind === 'polygon' && path.fillRule === 'evenodd' ? 2 : 1 };
}

/** An edge's value at a time: its track sampled there, else `rest`. */
function edgeOf(track: PlannedTrack | undefined, rest: number): (t: number) => number {
  if (!track) return () => rest;
  const { still, frames } = track;
  if (still) return () => still.value as number;
  const keyed = { kind: 'sampled', keys: frames.map(({ t, value, easing }) => ({ t, value, easing })) } as SampledTrack<number>;
  const built = new Map();
  return (t) => sampleTrack(keyed, t, built) as number;
}

/**
 * A trim as Lottie's `tm`. lottie-web swaps `s` and `e` where `s > e`, drawing the span between
 * them where SVG draws nothing, so a trim that never moves and is empty is written as `s = e`, and
 * one whose edges cross while it plays, between two frames included, warns.
 */
function trimOf(
  edges: [start: PlannedTrack | undefined, end: PlannedTrack | undefined], rest: readonly [number, number], label: string,
  { fps, op, warn }: { fps: number; op: number; warn: Warn },
): LottieTrim {
  const [start, end] = edges;
  const [startAt, endAt] = [edgeOf(start, rest[0]), edgeOf(end, rest[1])];
  if (!start?.frames.length && !end?.frames.length) {
    const e = endAt(0) * 100;
    return { ty: 'tm', s: held(Math.min(startAt(0) * 100, e)), e: held(e), o: held(0), m: 2 };
  }
  const drawn = Array.from({ length: Math.ceil(op) + 1 }, (_, k) => (k * 1000) / fps);
  const keyed = [...new Set(edges.flatMap((track) => track?.frames.map((f) => f.t) ?? []))].sort((a, b) => a - b);
  const gap = (t: number): number => endAt(t) - startAt(t);
  const passes = [...keyed, ...drawn].some((t) => gap(t) < -SAME)
    || keyed.slice(1).some((t, n) => sideIn(gap, keyed[n], t) < 0 || crossingsIn(gap, keyed[n], t).length > 0);
  if (passes) {
    warn(`${label}'s trim start passes its end while it plays; Lottie draws the span between them there, where SVG draws nothing`);
  }
  return { ty: 'tm', s: percentOf(start, rest[0] * 100, fps), e: percentOf(end, rest[1] * 100, fps), o: held(0), m: 2 };
}

/** A track's value times `factor` as a scalar in percent, or `fallback` where there is no track. */
function percentOf(track: PlannedTrack | undefined, fallback: number, fps: number, factor = 1): LottieScalar {
  const percent = (f: Frame) => (f.value as number) * factor * 100;
  if (!track) return held(fallback);
  return track.still ? held(percent(track.still)) : scalarOf(track.frames, percent, fps);
}

function layerOf(leaf: Leaf, tracks: Map<string, PlannedTrack>, ctx: { fps: number; op: number; origin: LottiePoint; ind: number; warn: Warn }): LottieShapeLayer {
  const { node, opacity } = leaf;
  const { fps, warn } = ctx;
  const label = node.id === undefined ? 'a path' : `#${node.id}`;
  const shapes = lottieShapesOf(leaf.path).map((k): LottieShapeItem => ({ ty: 'sh', ks: held(k) }));
  const stroke = node.stroke ? strokeOf(node.stroke, leaf, label, warn) : null;
  const fill = fillOf(leaf, label, warn);
  const tr: LottieShapeItem = leaf.placed ?? { ty: 'tr', ...transformOf([0, 0], held(100)) };
  const start = tracks.get('trim.start');
  const end = tracks.get('trim.end');
  if (!stroke && (start || end)) {
    warn(node.stroke ? `${label}'s trim tracks move a stroke this writer does not write; they are skipped` : strokelessTrimWarning(label));
  }
  const groups: LottieGroup[] = [];
  if (stroke && (start || end || node.stroke?.trim)) {
    const rest = trimEdgesOf(node);
    const tm = trimOf([start, end], rest, label, ctx);
    if (stroke.d && (start ? [start.still, ...start.frames].some((f) => f !== undefined && f.value !== 0) : rest[0] !== 0)) {
      warn(`${label}'s dashes start where its trim does, as Lottie lays them, rather than at the start of its path`);
    }
    groups.push({ ty: 'gr', it: [...shapes, stroke, tm, tr] });
    if (fill) groups.push({ ty: 'gr', it: [...shapes, fill, tr] });
  } else {
    groups.push({ ty: 'gr', it: [...shapes, ...(stroke ? [stroke] : []), ...(fill ? [fill] : []), tr] });
  }
  const o = percentOf(tracks.get('opacity'), (node.opacity ?? 1) * opacity * 100, fps, opacity);
  return {
    ddd: 0, ind: ctx.ind, ty: 4, nm: node.id ?? `path ${ctx.ind}`, sr: 1, ks: transformOf(ctx.origin, o), ao: 0,
    shapes: groups, ip: 0, op: ctx.op, st: 0, bm: 0,
  };
}

/** Says what `clip` and those of its tracks in `written` set that no Lottie keyframe holds. */
function warnClip(clip: Clip, written: readonly PlannedTrack[], warn: Warn): void {
  for (const { lost } of lossesOf(CLIP, clip)) warn(lost);
  const targets = new Set(written.map((t) => `${t.id}.${t.prop}`));
  for (const track of clip.tracks) {
    if (track.kind !== 'sampled' || track.target === undefined || !targets.has(track.target)) continue;
    for (const { lost } of lossesOf<Omit<ClipSampledTrack, 'kind'>>(CLIP_TRACK, track)) warn(`${track.target} ${lost}`);
    for (const key of track.keys) for (const { lost } of lossesOf(CLIP_KEY, key)) warn(`${track.target} ${lost}`);
  }
}

/** `nodes` less their groups' clips. */
const unclipped = (nodes: readonly SvgNode[]): SvgNode[] =>
  nodes.map((n) => (n.kind === 'group' ? { ...n, clip: undefined, children: unclipped(n.children) } : n));

/**
 * `nodes` as a Lottie animation moved by `clip`, at `opts.fps` frames a second (default 60). Each
 * drawn path is a shape layer with its solid fill and stroke, the last drawn first, as Lottie draws
 * its first layer on top; group transforms and rotations are baked into the geometry, except a
 * transform that scales unevenly or skews, which its group carries over the path's own coordinates
 * so its stroke and trim follow it as SVG's do. A track
 * `<id>.opacity` keys the layer's opacity, and `<id>.trim.start` / `<id>.trim.end` (fractions of
 * the path by its stroke's own pace) a trim of its stroke; an edge with no track rests where the stroke's own trim
 * puts it. The clip's ranges are written as markers. The canvas is `opts.viewBox`, else `svgBoundsOf`
 * the nodes without their groups' clips, which are not written. Lottie players loop,
 * so a clip that does not loop warns; so does each track, paint or node this cannot write, through
 * `opts.onWarn`, once each.
 */
export function writeLottie(nodes: SvgNode[], clip: Clip, opts: WriteLottieOptions = {}): LottieAnimation {
  const fps = opts.fps ?? 60;
  const warn = createWarnOnce(opts.onWarn);
  const paths = pathsIn(nodes);
  const timing = clipTimingOf(clip);
  const eligible = writableTracks(clip, timing.duration, 'Lottie', warn);
  const plan = planWritableClip(trimsByLength(eligible, (id) => paths.get(id)), nodeKindsIn(nodes), 'Lottie', warn, undefined, timing);
  warnClip(clip, plan.tracks, warn);
  if (plan.passes !== Infinity) {
    const times = plan.passes === 1 ? 'once' : `${plan.passes} times`;
    warn(`the clip plays ${times}, but Lottie has no field for how often an animation plays and players loop by default`);
  }
  const byId = new Map<string, Map<string, PlannedTrack>>();
  for (const track of plan.tracks) {
    const label = `${track.id}.${track.prop}`;
    if ([track.still, ...track.frames].some((f) => f !== undefined && typeof f.value !== 'number')) {
      warn(`${label} holds a value that is not a number; it is skipped`);
      continue;
    }
    const props = byId.get(track.id) ?? byId.set(track.id, new Map()).get(track.id)!;
    props.set(track.prop, track);
  }
  const box = opts.viewBox ?? svgBoundsOf(unclipped(nodes));
  const op = Math.max(1, frameOf(plan.duration, fps));
  const origin: LottiePoint = [-box.x, -box.y];
  const leaves = leavesOf(nodes, warn);
  const moved = new Set<string>();
  const layers = leaves.map((leaf, n) => {
    // A copy of a node moves as the node does, a track naming the node moving each copy of it too.
    const id = [leaf.node.id, leaf.node.copyOf].find((name) => name !== undefined && byId.has(name));
    const tracks = (id !== undefined && byId.get(id)) || new Map<string, PlannedTrack>();
    if (id !== undefined) moved.add(id);
    return layerOf(leaf, tracks, { fps, op, origin, ind: n + 1, warn });
  }).reverse();
  for (const id of byId.keys()) if (!moved.has(id)) warn(`the clip moves #${id}, which is not a drawn path; its tracks are skipped`);
  const markers = Object.entries(clip.ranges ?? {}).map(([cm, [from, to]]) => ({ cm, tm: frameOf(from, fps), dr: frameOf(to - from, fps) }));
  return {
    v: '5.12.0', fr: fps, ip: 0, op, w: Math.ceil(box.width), h: Math.ceil(box.height), ddd: 0, assets: [], layers,
    ...(markers.length > 0 ? { markers } : {}),
  };
}
