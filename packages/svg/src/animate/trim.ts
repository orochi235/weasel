/**
 * Trim lowered to what SVG can animate: a stroke drawn on `pathLength="1"` with one dash as long as
 * the trimmed span, moved along by its offset (`dashLowering`). Which paths can carry it, where their own trim
 * puts its edges, and a clip's trim tracks replaced by the dash's.
 */
import { resolveKeyEasing, sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type ClipTrack, type SampledTrack } from '@weasel-js/animator';
import { lerp, pathFromD, pathLengthTable } from '@weasel-js/geom';
import { resolveTrim } from '@weasel-js/stroke';
import { framedContentOf } from '../geometry/framedPath';
import { pathFormOf } from '../write/pathForm';
import type { SvgPathNode } from '../types';
import { dashKeysOf, type EdgeKeys, type TrimEdges } from './dashLowering';
import { keysThrough, SAMPLES, type WarnExpansion } from './keysThrough';
import { lerpFor } from './lerpFor';

export type { TrimEdges } from './dashLowering';

const TRIM = /^(.*)\.trim\.(start|end)$/;

/** The node id a sampled track trims, or undefined where it is no trim edge with keys. */
export function trimmedIdOf(track: ClipTrack): string | undefined {
  return track.kind === 'sampled' && track.keys.length > 0 ? TRIM.exec(track.target ?? '')?.[1] : undefined;
}

const UNTRIMMED: TrimEdges = [0, 1];

/** Whether `serializeSvg` writes `node` as one `<path>`, so `pathLength` and a dash reach the whole of it. */
export const writesOnePath = (node: SvgPathNode): boolean => pathFormOf(node) === 'path';

/** The lengths of `node`'s path where its stroke is drawn: in its frame's own coordinates where it has one. */
const strokedLengthsOf = (node: SvgPathNode) => pathLengthTable(framedContentOf(node)?.path ?? node.path);

/** A shape supplied by a d key is already in the stroke's drawing coordinates. */
export function localShapeOf(node: SvgPathNode, d: string): SvgPathNode {
  const { stroke } = framedContentOf(node) ?? node;
  return { ...node, frame: undefined, stroke, path: pathFromD(d) };
}

export function stillTrimShape(node: SvgPathNode, d: readonly ClipKey[] | undefined): SvgPathNode {
  const value = d?.[0]?.value;
  return typeof value === 'string' && d!.every((key) => key.value === value) ? localShapeOf(node, value) : node;
}

/** How many subpaths of `node`'s path have a length for a stroke to be drawn along. */
export function drawnSubpathsOf(node: SvgPathNode): number {
  const { runStart } = strokedLengthsOf(node);
  return runStart.subarray(1).filter((end, k) => end > runStart[k]).length;
}

/** Where `node`'s own stroke trim puts its edges, as fractions of its path's length; `[0, 1]` untrimmed. */
export function trimEdgesOf(node: SvgPathNode): TrimEdges {
  // A trim's lengths are measured where its path is stroked: in a frame's own coordinates, where it has one.
  const { path, stroke } = framedContentOf(node) ?? node;
  const trim = stroke?.trim;
  if (trim === undefined) return UNTRIMMED;
  const table = pathLengthTable(path);
  if (!(table.total > 0)) return UNTRIMMED;
  const whole = { length: table.total };
  const start = resolveTrim(table, { start: trim.start, end: whole, pace: trim.pace })?.from ?? table.total;
  const end = resolveTrim(table, { start: { length: 0 }, end: trim.end, pace: trim.pace })?.to ?? 0;
  return [start / table.total, end / table.total];
}

/** How far along `node`'s path an anchor-paced edge at `v` lies, as a fraction of its length; null where it has none. */
function anchorMapOf(node: SvgPathNode): ((v: number) => number) | null {
  const table = strokedLengthsOf(node);
  if (!(table.total > 0) || !(table.segments > 0)) return null;
  return (v) => (resolveTrim(table, { end: v, pace: 'anchor' })?.to ?? 0) / table.total;
}

/** `keys` of one of `node`'s trim edges, whose fractions follow its trim's pace, as fractions of its path's length.
 *  Within a segment an anchor-paced edge goes by length (`lengthAtAnchor`), so the map is straight between anchors. */
function edgeKeysByLength(node: SvgPathNode, keys: ClipKey[], warn?: WarnExpansion): ClipKey[] {
  if (node.stroke?.trim?.pace !== 'anchor' || !holdsFractions(keys)) return keys;
  const map = anchorMapOf(node);
  const { segments } = strokedLengthsOf(node);
  return map ? keysThrough(keys, map, Array.from({ length: segments + 1 }, (_, k) => k / segments), warn) : keys;
}

/** What `d` keys show at `t`: a key there, the last of several, or between two, what the later eases to. */
function dAt(keys: readonly ClipKey[], t: number): string {
  let n = keys.findIndex((k) => k.t > t);
  if (n < 0) n = keys.length;
  if (n === 0 || keys[n - 1].t === t || n === keys.length) return String(keys[Math.max(0, n - 1)].value);
  const [from, to] = [keys[n - 1], keys[n]];
  const u = resolveKeyEasing(to.easing)((t - from.t) / (to.t - from.t));
  // Path data whose commands differ turns from one to the other halfway, as CSS's does.
  return String(lerpFor('d', from.value, to.value, u) ?? (u < 0.5 ? from.value : to.value));
}

/** The times `d` and `edges` are keyed at, and {@link SAMPLES} even steps through each span `d` moves in. */
function morphTimes(d: readonly ClipKey[], edges: readonly (readonly ClipKey[] | undefined)[]): number[] {
  const keyed = [...new Set([...d, ...edges.flatMap((e) => e ?? [])].map((k) => k.t))].sort((a, b) => a - b);
  return keyed.flatMap((t, i) => {
    const next = keyed[i + 1];
    if (next === undefined || dAt(d, t) === dAt(d, next)) return [t];
    return Array.from({ length: SAMPLES }, (_, k) => lerp(t, next, k / SAMPLES));
  });
}

/**
 * The trim edges of `node`, whose `d` moves by `d`, as fractions of the length of the path at each time: an edge paced
 * by anchor, or one resting at a length or an anchor, moves along the length as the path does. Keyed where either
 * moves, sampled through each span the path moves in. Null for an edge whose fraction the morph leaves alone.
 */
function edgesThroughMorph(node: SvgPathNode, d: readonly ClipKey[], edges: EdgeKeys): EdgeKeys {
  const trim = node.stroke?.trim;
  const anchored = trim?.pace === 'anchor';
  // An edge with no track rests where the node's own trim puts it, which moves along the length where it is not a
  // fraction of it.
  const restMoves = (k: 0 | 1): boolean => {
    const at = k === 0 ? trim?.start : trim?.end;
    return at !== undefined && (anchored || typeof at !== 'number');
  };
  if (!anchored && !restMoves(0) && !restMoves(1)) return edges;
  const times = morphTimes(d, edges);
  const shapeAt = new Map<number, SvgPathNode>();
  const at = (t: number): SvgPathNode => shapeAt.get(t) ?? shapeAt.set(t, localShapeOf(node, dAt(d, t))).get(t)!;
  return ([0, 1] as const).map((k) => {
    const keys = edges[k];
    if (!keys) return restMoves(k) ? times.map((t) => ({ t, value: trimEdgesOf(at(t))[k] })) : undefined;
    if (!anchored) return keys;
    const value = (t: number, v: number): number => anchorMapOf(at(t))?.(v) ?? v;
    // A key keeps its own time, jumps included; between, the edge is sampled where the path moves.
    return times.flatMap((t) => {
      const here = keys.filter((key) => key.t === t);
      if (here.length > 0) return here.map((key) => ({ t, value: value(t, key.value as number) }));
      return [{ t, value: value(t, sampleTrack({ kind: 'sampled', keys } as SampledTrack<number>, t) as number) }];
    });
  }) as EdgeKeys;
}

/**
 * `clip` with each trim track of a node `nodeOf` finds in fractions of its path's length, which its stroke's trim may
 * pace by anchor instead. Where `dOf` gives the node's `d` keys and they move, the fractions follow the path at each
 * time, and an edge resting at a length or an anchor gets a track of its own.
 */
export function trimsByLength(
  clip: Clip, nodeOf: (id: string) => SvgPathNode | undefined, dOf: (id: string) => readonly ClipKey[] | undefined = () => undefined,
  warn?: (id: string, steps: number) => void,
): Clip {
  const byId = new Map<string, EdgeKeys>();
  for (const track of clip.tracks) {
    const id = trimmedIdOf(track);
    const m = id === undefined ? null : TRIM.exec((track as ClipSampledTrack).target!);
    if (!m || !holdsFractions((track as ClipSampledTrack).keys)) continue;
    const pair = byId.get(id!) ?? byId.set(id!, [undefined, undefined]).get(id!)!;
    pair[m[2] === 'start' ? 0 : 1] = (track as ClipSampledTrack).keys;
  }
  const morphed = new Map<string, EdgeKeys>();
  for (const [id, pair] of byId) {
    const node = nodeOf(id);
    const d = dOf(id);
    if (node && d && d.length > 1 && d.some((k) => k.value !== d[0].value)) morphed.set(id, edgesThroughMorph(node, d, pair));
  }
  const tracks: ClipTrack[] = clip.tracks.map((track) => {
    const id = trimmedIdOf(track);
    const node = nodeOf(id ?? '');
    if (!node || track.kind !== 'sampled') return track;
    const moved = morphed.get(id!);
    if (!moved) return { ...track, keys: edgeKeysByLength(stillTrimShape(node, dOf(id!)), track.keys, (steps) => warn?.(id!, steps)) };
    const k = TRIM.exec(track.target!)![2] === 'start' ? 0 : 1;
    return { ...track, keys: moved[k] ?? track.keys };
  });
  // An edge resting at a length or an anchor, given keys by the morph.
  for (const [id, moved] of morphed) {
    const given = byId.get(id)!;
    ([0, 1] as const).forEach((k) => {
      if (!given[k] && moved[k]) tracks.push({ kind: 'sampled', target: `${id}.trim.${k === 0 ? 'start' : 'end'}`, keys: moved[k] });
    });
  }
  return { ...clip, tracks };
}

/** Whether every key of `keys` holds a finite number, as a trim edge's must. */
export function holdsFractions(keys: readonly ClipKey[]): boolean {
  return keys.every((k) => typeof k.value === 'number' && Number.isFinite(k.value));
}

/**
 * `clip` with each node's `<id>.trim.start` and `<id>.trim.end` tracks replaced by
 * `<id>.stroke-dasharray` and `<id>.stroke-dashoffset` tracks, keyed at every time either edge has a key and
 * wherever the edges cross, and sampled through a span where the edges move by different easings or cross by one.
 * While the trimmed span is empty the dash has no length and lies off the path, so it draws no cap and nothing
 * else of the node changes. Their values are fractions of the path's length (see
 * `trimsByLength`). An edge with no track rests where `restOf(id)` puts it
 * (see `trimEdgesOf`), else at 0 (start) or 1 (end). A trim edge holding anything but a finite
 * number is left as it is, with its node's other edge. `trimmed` names the nodes those tracks need
 * drawn on `pathLength="1"`.
 */
export function dashTracksOf(
  clip: Clip, restOf: (id: string) => TrimEdges | undefined = () => undefined, warn?: (id: string, steps: number) => void,
): { clip: Clip; trimmed: ReadonlySet<string> } {
  const edges = new Map<string, EdgeKeys>();
  const tracks: ClipTrack[] = [];
  for (const track of clip.tracks) {
    const m = track.kind === 'sampled' && track.keys.length > 0 ? TRIM.exec(track.target ?? '') : null;
    if (!m) {
      tracks.push(track);
      continue;
    }
    const pair = edges.get(m[1]) ?? edges.set(m[1], [undefined, undefined]).get(m[1])!;
    pair[m[2] === 'start' ? 0 : 1] = (track as ClipSampledTrack).keys;
  }
  const numeric = [...edges].filter(([, pair]) => pair.every((keys) => !keys || holdsFractions(keys)));
  const kept = new Set(numeric.map(([id]) => id));
  tracks.push(...clip.tracks.filter((track) => {
    const id = trimmedIdOf(track);
    return id !== undefined && !kept.has(id);
  }));
  for (const [id, pair] of numeric) {
    const { dash, offset } = dashKeysOf(pair, restOf(id) ?? UNTRIMMED, (steps) => warn?.(id, steps));
    const track = (prop: string, keys: ClipKey[]): ClipSampledTrack => ({ kind: 'sampled', label: `#${id} trim`, target: `${id}.${prop}`, keys });
    tracks.push(track('stroke-dasharray', dash), track('stroke-dashoffset', offset));
  }
  return { clip: { ...clip, tracks }, trimmed: kept };
}
