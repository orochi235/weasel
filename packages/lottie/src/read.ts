/**
 * A Lottie animation read into what an SVG import gives: `SvgNode`s, a `Clip` whose tracks name
 * them as `svgClipBinder` does, and the records that binder lowers moving geometry and transforms
 * against. `svgNodesToKitDrafts` puts the result in a scene, and `svgClipBinder` binds the clip.
 */
import type { Clip, ClipTrack } from '@weasel-js/animator';
import type { ParseResult, SvgNode } from '@weasel-js/svg';
import { createWarnOnce } from '@weasel-js/svg/internal';
import { setOwn } from '@weasel-js/registry';
import { createReadCtx, msOf, type ReadCtx } from './read/context';
import type { RawAnimation, RawAsset } from './read/json';
import { compOf } from './read/layers';
import { ANIMATION_KEYS, checkKeys } from './read/vocabulary';

/** What `readLottie` takes beside the animation. */
export interface ReadLottieOptions {
  /** Called once for each thing the import cannot carry: an expression, a mask, a layer type it skips. */
  onWarn?: (message: string) => void;
}

/** A Lottie animation as an SVG import: a `ParseResult` whose `clip` loops over the animation's frames. */
export interface LottieImport extends ParseResult {
  clip: Clip;
  /** The animation's frame rate, frames a second. */
  fps: number;
}

const IDENTITY = [1, 0, 0, 1, 0, 0] as const;

/** The node id a track names: the part before `.transform.`, `.trim.` or its last dot. */
function nodeOfTarget(name: string): string {
  const cut = [name.lastIndexOf('.transform.'), name.lastIndexOf('.trim.')].find((n) => n > 0);
  return name.slice(0, cut ?? name.lastIndexOf('.'));
}

/** The ids of `nodes` that draw something: a path, or a group with one under it. */
function drawnIds(nodes: readonly SvgNode[], out = new Set<string>()): boolean {
  let any = false;
  for (const n of nodes) {
    const drawn = n.kind === 'group' ? drawnIds(n.children, out) : true;
    if (drawn && n.id !== undefined) out.add(n.id);
    any ||= drawn;
  }
  return any;
}

/** How many leaves `nodes` hold; warns of each group fading more than one, which an import fades leaf by leaf, but for
 *  one the read itself faded out until its first frame. */
function leafCount(nodes: readonly SvgNode[], ctx: ReadCtx): number {
  let n = 0;
  for (const node of nodes) {
    if (node.kind !== 'group') {
      n++;
      continue;
    }
    const under = leafCount(node.children, ctx);
    if (node.opacity !== undefined && under > 1 && !ctx.concealed.has(node.id ?? '')) {
      ctx.warn(`"${node.id}" fades as a whole in Lottie, and the import fades each path under it, so where they overlap they show through each other`);
    }
    n += under;
  }
  return n;
}

/** `tracks` less those naming a node that draws nothing, which no binder could resolve; `drawnOnly` drops its records alike. */
function pruned(tracks: readonly ClipTrack[], drawn: ReadonlySet<string>): ClipTrack[] {
  return tracks.flatMap((t): ClipTrack[] => {
    if (t.kind === 'sampled') return t.target === undefined || drawn.has(nodeOfTarget(t.target)) ? [t] : [];
    if (t.kind !== 'timeline') return [t];
    const inner = pruned(t.timeline.tracks, drawn);
    const shown = t.shown !== undefined && drawn.has(nodeOfTarget(t.shown)) ? t.shown : undefined;
    if (inner.length === 0 && shown === undefined) return [];
    const { shown: _, window, ...rest } = t;
    return [{ ...rest, timeline: { ...t.timeline, tracks: inner }, ...(shown ? { shown, window } : {}) }];
  });
}

/** The records of `records` whose node draws something, or null where none does. */
function drawnOnly<T>(records: Record<string, T>, drawn: ReadonlySet<string>): Record<string, T> | null {
  const kept = Object.entries(records).filter(([id]) => drawn.has(id));
  return kept.length ? Object.fromEntries(kept) : null;
}

/** The animation's markers as a clip's named ranges, in ms from its in point; null where it has none. */
function rangesOf({ markers }: RawAnimation, ip: number, ctx: ReadCtx): Clip['ranges'] | null {
  if (!Array.isArray(markers) || markers.length === 0) return null;
  const ranges: NonNullable<Clip['ranges']> = {};
  for (const { cm = '', tm = 0, dr = 0 } of markers) {
    if (Object.hasOwn(ranges, cm)) ctx.warn(`two markers are named "${cm}", and the import keeps the last`);
    setOwn(ranges, cm, [msOf(tm - ip, ctx.fr), msOf(tm - ip + dr, ctx.fr)]);
  }
  return ranges;
}

/**
 * `json` (a Lottie animation, or its text) as SVG nodes and a looping clip. Shape, solid and
 * precomposition layers are drawn, null layers lend their transforms to the layers parented to
 * them, and each layer's in and out points, start time, stretch and time remap time its tracks.
 * Keys become clip keys at `frame / fr * 1000` ms, their tangents a bezier easing and a hold an end
 * step. Its markers become the clip's ranges. What it cannot carry — an expression, a mask or matte, an
 * image or text layer, a modifier such as a repeater, a field it does not know — is said through `opts.onWarn`, once each.
 * Throws a `TypeError` for JSON that is not an object, such as `null`.
 */
export function readLottie(json: unknown, opts: ReadLottieOptions = {}): LottieImport {
  const warnings: string[] = [];
  const warn = createWarnOnce((m) => {
    warnings.push(m);
    opts.onWarn?.(m);
  });
  const parsed: unknown = typeof json === 'string' ? JSON.parse(json) : json;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError(`readLottie: a Lottie animation is a JSON object, not ${parsed === null ? 'null' : Array.isArray(parsed) ? 'an array' : `a ${typeof parsed}`}`);
  }
  const raw = parsed as RawAnimation;
  const fr = typeof raw.fr === 'number' && raw.fr > 0 ? raw.fr : 60;
  if (fr !== raw.fr) warn(`the animation gives no frame rate; it is read at ${fr} frames a second`);
  const [ip, op] = [raw.ip ?? 0, raw.op ?? 0];
  const ctx = createReadCtx(fr, warn);
  checkKeys(ANIMATION_KEYS, raw, 'the animation', ctx);
  const assets = new Map((raw.assets ?? []).filter((a): a is RawAsset => typeof a?.id === 'string').map((a) => [a.id, a]));
  const comp = compOf({ layers: raw.layers ?? [], assets, prefix: '', bounds: [ip, op], span: [ip, op], depth: 0 }, [...IDENTITY], ctx);
  // Keys are on the composition's frames; the clip starts at its in point.
  const tracks: ClipTrack[] = ip === 0 ? comp.tracks : [{ kind: 'timeline', at: -msOf(ip, fr), timeline: { tracks: comp.tracks } }];
  leafCount(comp.nodes, ctx);
  const ranges = rangesOf(raw, ip, ctx);
  for (const message of ctx.unread.all()) warn(message);
  const drawn = new Set<string>();
  drawnIds(comp.nodes, drawn);
  const shapes = drawnOnly(ctx.shapes, drawn);
  const transforms = drawnOnly(ctx.transforms, drawn);
  const width = raw.w ?? 0;
  const height = raw.h ?? 0;
  return {
    nodes: comp.nodes,
    warnings,
    clip: { version: 1, loop: true, duration: msOf(op - ip, fr), tracks: pruned(tracks, drawn), ...(ranges ? { ranges } : {}) },
    fps: fr,
    ...(shapes ? { animatedShapes: shapes } : {}),
    ...(transforms ? { animatedTransforms: transforms } : {}),
    viewBox: { x: 0, y: 0, width, height },
    width,
    height,
    ...(raw.nm ? { title: raw.nm } : {}),
  };
}
