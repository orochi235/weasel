/**
 * A composition's layers as SVG groups and clip tracks. As lottie-web plays them, a layer's own keys
 * are on its composition's clock, and it exists from its in point to its out point (`ip`, `op`): a
 * nested timeline track with that window holds its tracks, `<id>.display` hiding it outside them.
 * A layer's parents lend it their transforms. A precomposition's layers play on a clock of their
 * own, started at the layer's start time (`st`) and run at its stretch (`sr`, backward below 0), or through its time
 * remap (`tm`) where it has one.
 */
import type { ClipRemap, ClipTrack } from '@weasel-js/animator';
import { lerp, type Affine } from '@weasel-js/geom';
import type { SvgNode } from '@weasel-js/svg';
import { mintId, msOf, type ReadCtx } from './context';
import { flattened, laneOf } from './flatten';
import { HOLD, mapProp, readScalar, trackOf, type Prop } from './keys';
import type { RawAsset, RawLayer } from './json';
import { shapeLayerNodes } from './shapes';
import { chainOf } from './transform';
import { ASSET_KEYS, checkKeys, LAYER_KEYS, WITHOUT } from './vocabulary';

/** Two times in frames, the earlier first. */
type Span = readonly [number, number];

/** A composition being read: its layers, and the frames it plays. */
export interface Comp {
  readonly layers: readonly RawLayer[];
  readonly assets: ReadonlyMap<string, RawAsset>;
  readonly prefix: string;
  /** `[ip, op]` of the root; null in a precomposition, whose layers are each windowed. */
  readonly bounds: readonly [number, number] | null;
  /** The first and last of its own frames its clock can show. */
  readonly span: Span;
  readonly depth: number;
}

/** What a composition reads as: its nodes bottom first, and its tracks. */
export interface CompRead {
  nodes: SvgNode[];
  tracks: ClipTrack[];
}

const MAX_DEPTH = 32;

/** A layer and the id its group goes by. */
interface Placed { raw: RawLayer; id: string }

/** The frame `raw` exists from: its `ip`, else where its composition starts. */
const inPointOf = (raw: RawLayer, comp: Comp): number => raw.ip ?? comp.bounds?.[0] ?? 0;

/** `tracks` where `layer` exists: as they are where it exists throughout, else in a nested timeline track windowed to it. */
function windowed(layer: Placed, tracks: ClipTrack[], comp: Comp, ctx: ReadCtx): ClipTrack[] {
  const { raw } = layer;
  const ip = inPointOf(raw, comp);
  const op = raw.op ?? null;
  if (comp.bounds !== null && ip <= comp.bounds[0] && (op === null || op >= comp.bounds[1])) return tracks;
  return [{
    kind: 'timeline', label: raw.nm, at: 0, timeline: { tracks },
    window: [msOf(ip, ctx.fr), op === null ? null : msOf(op, ctx.fr)], shown: `${layer.id}.display`,
  }];
}

/** The frames of `comp` that `raw` is shown in, of those the composition's clock can show. */
function shownSpan(raw: RawLayer, comp: Comp): Span {
  const from = Math.max(inPointOf(raw, comp), comp.span[0]);
  return [from, Math.max(from, Math.min(raw.op ?? comp.span[1], comp.span[1]))];
}

/** A layer's stretch: how many of its composition's frames one of its content's takes, below 0 where that plays backward. */
const stretchOf = (raw: RawLayer): number => raw.sr || 1;

/** The frames of its own clock a precomposition layer plays while shown through `shown`. */
function innerSpan(raw: RawLayer, shown: Span, ctx: ReadCtx): Span {
  const [a, b] = raw.tm ? remapRange(remapOf(raw, ctx)).map((ms) => (ms / 1000) * ctx.fr) : shown.map((t) => (t - (raw.st ?? 0)) / stretchOf(raw));
  return a <= b ? [a, b] : [b, a];
}

/**
 * A precomposition's tracks on its own clock, `(t - st) / sr` at its layer's frame `t`. A retimed
 * track's clock never runs below 0, so a stretched one is two: the outer runs at the stretch over the
 * frames `shown`, and the inner shifts its clock to start where the layer's does, before 0 included.
 */
function started(layer: RawLayer, inner: ClipTrack[], shown: Span, ctx: ReadCtx): ClipTrack[] {
  const at = msOf(layer.st ?? 0, ctx.fr);
  const rate = 1 / stretchOf(layer);
  if (rate === 1) return at === 0 ? inner : [{ kind: 'timeline', label: layer.nm, at, timeline: { tracks: inner } }];
  const [from, to] = shown.map((t) => msOf(t, ctx.fr));
  // Played backward, the outer clock starts at its duration and runs down to 0 at `to`.
  const shift = (at - (rate > 0 ? from : to)) * rate;
  return [{
    kind: 'timeline', label: layer.nm, at: from, rate,
    timeline: { duration: (to - from) * Math.abs(rate), tracks: [{ kind: 'timeline', at: shift, timeline: { tracks: inner } }] },
  }];
}

/** A layer's time remap, in ms of its precomposition. */
const remapOf = (layer: RawLayer, ctx: ReadCtx): Prop<number> =>
  mapProp(readScalar(layer.tm, 0, ctx, `layer "${layer.nm}"'s time remap`), (s) => s * 1000);

/** The least and greatest a time remap can reach: its values, and where a bezier's handles overshoot them. */
function remapRange({ rest, keys = [] }: Prop<number>): Span {
  const reached = keys.flatMap(({ value, ease: [ease] }, n) => {
    const from = keys[Math.max(0, n - 1)].value;
    const handles = typeof ease === 'object' && ease.bezier ? [ease.bezier[1], ease.bezier[3]] : [];
    return [value, ...handles.map((y) => lerp(from, value, y))];
  });
  return [Math.min(rest, ...reached), Math.max(rest, ...reached)];
}

/** A precomposition's tracks played through time remap `tm`, given in seconds of the precomposition against the layer's frames. */
function remapped(layer: RawLayer, inner: ClipTrack[], ctx: ReadCtx): ClipTrack {
  const tm = remapOf(layer, ctx);
  const keys = tm.keys;
  const frozen: ClipTrack = { kind: 'timeline', at: 0, timeline: { tracks: inner }, remap: { window: [tm.rest, tm.rest + 1], curve: { linear: [0, 0] }, length: 1 } };
  if (!keys) return frozen;
  const [first, last] = [keys[0], keys[keys.length - 1]];
  if (keys.length === 2 && last.t > first.t && last.value !== first.value) {
    const remap: ClipRemap = { window: [first.value, last.value], length: last.t - first.t, ...(last.ease[0] !== undefined ? { curve: last.ease[0] as ClipRemap['curve'] } : {}) };
    return { kind: 'timeline', at: first.t, timeline: { tracks: inner }, remap };
  }
  const { rows, sampled } = flattened([laneOf(tm)], ctx.fr, (_from, _to, ease) => ease === undefined);
  if (rows.every((r) => r.values[0] === rows[0].values[0])) return frozen;
  if (sampled) ctx.warn(`layer "${layer.nm}"'s time remap eases between more than two keys; it is keyed at every frame there, straight between frames`);
  // A jump at the very first key needs a frame before it to jump from.
  const start = rows[1].t === rows[0].t ? first.t - msOf(1, ctx.fr) : first.t;
  const values = rows.map((r) => r.values[0]);
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  const point = (value: number, t: number): [number, number] => [(value - lo) / (hi - lo), (t - start) / (last.t - start)];
  const points = rows.flatMap((r, n) => [
    ...(n === 0 ? [point(values[0], start)] : []),
    ...(n > 0 && r.ease === HOLD ? [point(values[n - 1], r.t)] : []),
    point(values[n], r.t),
  ]).filter((p, n, all) => n === 0 || p[0] !== all[n - 1][0] || p[1] !== all[n - 1][1]);
  return { kind: 'timeline', at: start, timeline: { tracks: inner }, remap: { window: [lo, hi], length: last.t - start, curve: { linear: points } } };
}

/** `raw`'s own content, drawn under `ctm`, its tracks pushed to `tracks`. */
function contentOf(layer: Placed, comp: Comp, ctm: Affine, ctx: ReadCtx, tracks: ClipTrack[]): SvgNode[] {
  const { raw, id } = layer;
  if (raw.ty === 4) return shapeLayerNodes(raw.shapes ?? [], id, ctm, ctx, tracks);
  if (raw.ty === 1) {
    return [{
      kind: 'path', id: mintId(ctx, `${id}/solid`), path: { kind: 'rect', x: 0, y: 0, width: raw.sw ?? 0, height: raw.sh ?? 0 },
      fill: { kind: 'solid', color: (raw.sc ?? '#000000').toLowerCase() },
    }];
  }
  const asset = raw.refId === undefined ? undefined : comp.assets.get(raw.refId);
  if (!asset?.layers) {
    ctx.warn(`layer "${raw.nm}" names a precomposition "${raw.refId}" the file does not hold; it is skipped`);
    return [];
  }
  checkKeys(ASSET_KEYS, asset, `precomposition "${asset.id}"`, ctx);
  if (comp.depth >= MAX_DEPTH) {
    ctx.warn(`precompositions nest deeper than ${MAX_DEPTH}; "${raw.refId}" is skipped`);
    return [];
  }
  const shown = shownSpan(raw, comp);
  const inner = compOf({
    layers: asset.layers, assets: comp.assets, prefix: `${id}/`, bounds: null, span: innerSpan(raw, shown, ctx), depth: comp.depth + 1,
  }, ctm, ctx);
  if (raw.tm) tracks.push(remapped(raw, inner.tracks, ctx));
  else tracks.push(...started(raw, inner.tracks, shown, ctx));
  return boxed(raw, inner.nodes);
}

/** Whether `raw` has masks to be cut by. */
const hasMasks = (raw: RawLayer): boolean =>
  raw.hasMask !== false && Array.isArray(raw.masksProperties) && raw.masksProperties.length > 0;

/** A precomposition's `nodes` clipped to its layer's `w` × `h`, as lottie-web clips every one, masked or not. */
function boxed(raw: RawLayer, nodes: SvgNode[]): SvgNode[] {
  if (typeof raw.w !== 'number' || typeof raw.h !== 'number') return nodes;
  return [{ kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: raw.w, height: raw.h }, children: nodes }];
}

/** The layers `raw` is parented to, outermost first. */
function ancestorsOf(raw: RawLayer, byInd: ReadonlyMap<number, Placed>): Placed[] {
  const out: Placed[] = [];
  const seen = new Set<RawLayer>([raw]);
  for (let p = raw.parent === undefined ? undefined : byInd.get(raw.parent); p && !seen.has(p.raw); p = p.raw.parent === undefined ? undefined : byInd.get(p.raw.parent)) {
    seen.add(p.raw);
    out.unshift(p);
  }
  return out;
}

const DRAWN = new Set([0, 1, 4]);
const KINDS: Record<number, string> = { 2: 'an image', 5: 'a text', 6: 'an audio', 13: 'a camera', 15: 'a data' };

/** Composition `comp`'s layers drawn under `ctm`: its nodes bottom first, as Lottie draws its first layer on top. */
export function compOf(comp: Comp, ctm: Affine, read: ReadCtx): CompRead {
  // A frame early, so rounding never leaves the clock before it.
  const ctx: ReadCtx = { ...read, start: comp.span[0] < 0 ? msOf(comp.span[0] - 1, read.fr) : 0 };
  const placed = comp.layers.map((raw): Placed => ({ raw, id: mintId(ctx, `${comp.prefix}${raw.nm ?? `layer ${raw.ind}`}`) }));
  const byInd = new Map(placed.filter((p) => p.raw.ind !== undefined).map((p) => [p.raw.ind!, p]));
  const nodes: SvgNode[] = [];
  const tracks: ClipTrack[] = [];
  for (const layer of placed) {
    const { raw, id } = layer;
    if (raw.hd === true || raw.ty === 3) continue;
    if (!DRAWN.has(raw.ty)) {
      ctx.warn(`layer "${raw.nm}" is ${KINDS[raw.ty] ?? `a type ${raw.ty}`} layer, which the import does not carry; it is skipped`);
      continue;
    }
    if (raw.td === 1) {
      ctx.warn(`layer "${raw.nm}" is a matte for another, which the import does not carry; it is not drawn`);
      continue;
    }
    const what = `layer "${raw.nm ?? raw.ind}"`;
    checkKeys(LAYER_KEYS, raw, what, ctx);
    if (hasMasks(raw)) ctx.warn(`${what} has masks, ${WITHOUT}`);
    let at = ctm;
    let collapsed = false;
    const wraps: ((n: SvgNode[]) => SvgNode[])[] = [];
    for (const up of ancestorsOf(raw, byInd)) {
      const chain = chainOf(up.raw.ks, `${id}^${up.id}`, at, ctx, tracks, `layer "${up.raw.nm}"`, up.raw.ao === 1);
      collapsed = chain.collapsed;
      if (collapsed) break;
      at = chain.inner;
      wraps.push(chain.wrap);
    }
    if (collapsed) continue;
    const own: ClipTrack[] = [];
    const chain = chainOf(raw.ks, id, at, ctx, own, `layer "${raw.nm}"`, raw.ao === 1);
    if (chain.collapsed) continue;
    const content = contentOf(layer, comp, chain.inner, ctx, own);
    const o = mapProp(readScalar(raw.ks?.o, 100, ctx, `layer "${raw.nm}"'s opacity`), (v) => v / 100);
    const fade = trackOf(`${id}.opacity`, o, ctx, `layer "${raw.nm}"'s opacity`);
    if (fade) own.push(fade);
    let out: SvgNode[] = [{ kind: 'group', id, ...(o.rest !== 1 || fade ? { opacity: o.rest } : {}), children: chain.wrap(content) }];
    for (const wrap of [...wraps].reverse()) out = wrap(out);
    nodes.push(...out);
    tracks.push(...windowed(layer, own, comp, ctx));
  }
  return { nodes: nodes.reverse(), tracks };
}
