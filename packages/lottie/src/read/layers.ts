/**
 * A composition's layers as SVG groups and clip tracks. As lottie-web plays them, a layer's own keys
 * are on its composition's clock, and it exists from its in point to its out point (`ip`, `op`): a
 * nested timeline track with that window holds its tracks, `<id>.display` hiding it outside them.
 * A layer's parents lend it their transforms. A precomposition's layers play on a clock of their
 * own, started at the layer's start time (`st`) and run at its stretch (`sr`), or through its time
 * remap (`tm`) where it has one.
 */
import type { ClipRemap, ClipTrack } from '@weasel-js/animator';
import type { Affine } from '@weasel-js/geom';
import type { SvgNode } from '@weasel-js/svg';
import { mintId, msOf, type ReadCtx } from './context';
import { mapProp, readScalar, trackOf } from './keys';
import type { RawAsset, RawLayer } from './json';
import { shapeLayerNodes } from './shapes';
import { chainOf } from './transform';

/** A composition being read: its layers, and the frames it plays. */
export interface Comp {
  readonly layers: readonly RawLayer[];
  readonly assets: ReadonlyMap<string, RawAsset>;
  readonly prefix: string;
  /** `[ip, op]` of the root; null in a precomposition, whose layers are each windowed. */
  readonly bounds: readonly [number, number] | null;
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

/** `tracks` where `layer` exists: as they are where it exists throughout, else in a nested timeline track windowed to it. */
function windowed(layer: Placed, tracks: ClipTrack[], comp: Comp, ctx: ReadCtx): ClipTrack[] {
  const { raw } = layer;
  const [ip, op] = [raw.ip ?? -Infinity, raw.op ?? Infinity];
  if (comp.bounds !== null && ip <= comp.bounds[0] && op >= comp.bounds[1]) return tracks;
  return [{
    kind: 'timeline', label: raw.nm, at: 0, timeline: { tracks },
    window: [msOf(ip, ctx.fr), msOf(op, ctx.fr)], shown: `${layer.id}.display`,
  }];
}

/** A precomposition's tracks on its own clock: started at the layer's start time, at its stretch. */
function started(layer: RawLayer, inner: ClipTrack[], ctx: ReadCtx): ClipTrack[] {
  const at = msOf(layer.st ?? 0, ctx.fr);
  const rate = layer.sr && layer.sr > 0 ? 1 / layer.sr : 1;
  if (at === 0 && rate === 1) return inner;
  return [{ kind: 'timeline', label: layer.nm, at, timeline: { tracks: inner }, ...(rate !== 1 ? { rate } : {}) }];
}

/** A precomposition's tracks played through time remap `tm`, given in seconds of the precomposition against the layer's frames. */
function remapped(layer: RawLayer, inner: ClipTrack[], ctx: ReadCtx): ClipTrack {
  const tm = mapProp(readScalar(layer.tm, 0, ctx, `layer "${layer.nm}"'s time remap`), (s) => s * 1000);
  const freeze = (v: number): ClipRemap => ({ window: [v, v + 1], curve: { linear: [0, 0] }, length: 1 });
  const keys = tm.keys;
  if (!keys) return { kind: 'timeline', at: 0, timeline: { tracks: inner }, remap: freeze(tm.rest) };
  const [first, last] = [keys[0], keys[keys.length - 1]];
  const values = keys.map((k) => k.value);
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  let remap: ClipRemap;
  if (hi === lo || last.t === first.t) remap = freeze(first.value);
  else if (keys.length === 2) {
    remap = { window: [first.value, last.value], length: last.t - first.t, ...(last.ease[0] !== undefined ? { curve: last.ease[0] as ClipRemap['curve'] } : {}) };
  } else {
    if (keys.some((k, n) => n > 0 && k.ease[0] !== undefined)) {
      ctx.warn(`layer "${layer.nm}"'s time remap eases between more than two keys, which the import carries as straight runs between them`);
    }
    const points = keys.map((k): [number, number] => [(k.value - lo) / (hi - lo), (k.t - first.t) / (last.t - first.t)]);
    remap = { window: [lo, hi], length: last.t - first.t, curve: { linear: points } };
  }
  return { kind: 'timeline', at: first.t, timeline: { tracks: inner }, remap };
}

const FEATURES: [keyof RawLayer, string][] = [
  ['hasMask', 'masks'], ['tt', 'a track matte'], ['ef', 'effects'],
];

/** One warning for each thing `raw` does that the import does not carry. */
function warnLayer(raw: RawLayer, ctx: ReadCtx): void {
  const what = `layer "${raw.nm ?? raw.ind}"`;
  for (const [field, name] of FEATURES) {
    const v = raw[field];
    if (v && (!Array.isArray(v) || v.length > 0)) ctx.warn(`${what} has ${name}, which the import does not carry; it is drawn without`);
  }
  if (raw.ddd === 1) ctx.warn(`${what} is a 3D layer, which the import draws flat`);
  if (raw.bm) ctx.warn(`${what} blends in a mode other than normal, which the import does not carry; it is drawn normally`);
  if (raw.ao === 1) ctx.warn(`${what} turns to face along its path, which the import does not carry yet`);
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
  if (comp.depth >= MAX_DEPTH) {
    ctx.warn(`precompositions nest deeper than ${MAX_DEPTH}; "${raw.refId}" is skipped`);
    return [];
  }
  const inner = compOf({ layers: asset.layers, assets: comp.assets, prefix: `${id}/`, bounds: null, depth: comp.depth + 1 }, ctm, ctx);
  if (raw.tm) tracks.push(remapped(raw, inner.tracks, ctx));
  else tracks.push(...started(raw, inner.tracks, ctx));
  return boxed(raw, inner.nodes);
}

/** A precomposition's `nodes` clipped to its layer's `w` × `h`, as lottie-web clips one with no masks. */
function boxed(raw: RawLayer, nodes: SvgNode[]): SvgNode[] {
  if (raw.hasMask || typeof raw.w !== 'number' || typeof raw.h !== 'number') return nodes;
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
export function compOf(comp: Comp, ctm: Affine, ctx: ReadCtx): CompRead {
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
    warnLayer(raw, ctx);
    let at = ctm;
    let collapsed = false;
    const wraps: ((n: SvgNode[]) => SvgNode[])[] = [];
    for (const up of ancestorsOf(raw, byInd)) {
      const chain = chainOf(up.raw.ks, `${id}^${up.id}`, at, ctx, tracks, `layer "${up.raw.nm}"`);
      collapsed = chain.collapsed;
      if (collapsed) break;
      at = chain.inner;
      wraps.push(chain.wrap);
    }
    if (collapsed) continue;
    const own: ClipTrack[] = [];
    const chain = chainOf(raw.ks, id, at, ctx, own, `layer "${raw.nm}"`);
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
