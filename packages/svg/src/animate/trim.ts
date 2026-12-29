/**
 * Trim lowered to what SVG can animate: a stroke drawn on `pathLength="1"` with one dash as long as
 * the trimmed span, moved along by its offset (`dashLowering`). Which paths can carry it, where their own trim
 * puts its edges, and a clip's trim tracks replaced by the dash's.
 */
import { isBlitsEasing, resolveKeyEasing, sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type ClipTrack, type SampledTrack } from '@weasel-js/animator';
import { lerp, pathFromD, pathLengthTable } from '@weasel-js/geom';
import { resolveTrim } from '@weasel-js/stroke';
import { framedContentOf } from '../geometry/framedPath';
import { turnedOver } from '../smil/dashSwitch';
import { pathFormOf } from '../write/pathForm';
import type { SvgPathNode } from '../types';
import { dashKeysOf, type EdgeKeys, type TrimEdges } from './dashLowering';
import { keysWithin } from './cutKeys';
import { breakpointsOf, easingTurns, isHold, stepsOf } from './easing';
import { keysThrough, piecesInto, SAMPLES, type WarnExpansion } from './keysThrough';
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

type Blend = (a: ClipKey['value'], b: ClipKey['value'], u: number) => ClipKey['value'] | null;
const blendD: Blend = (a, b, u) => lerpFor('d', a, b, u);
const blendEdge: Blend = (a, b, u) => lerp(a as number, b as number, u);

function holdInto(from: ClipKey, to: ClipKey): ClipKey[] {
  return [{ t: to.t, value: from.value }, { t: to.t, value: to.value }];
}

/** Represent a discontinuity by its incoming and outgoing values at the same time. */
function jumpsIn(keys: readonly ClipKey[], blend: Blend, warn?: WarnExpansion): ClipKey[] {
  return keys.flatMap((to, i) => {
    const from = keys[i - 1];
    if (!from || from.t === to.t || from.value === to.value) return [to];
    if (isHold(to.easing)) return holdInto(from, to);
    const at = (u: number) => blend(from.value, to.value, u) ?? (u < 0.5 ? from.value : to.value);
    if (stepsOf(to.easing)) return piecesInto(from, to, at, warn);
    if (blend(from.value, to.value, 0) !== null) {
      const ease = to.easing;
      const points = isBlitsEasing(ease) && 'linear' in ease && ease.linear ? breakpointsOf(ease.linear) : [];
      return points.some((point, i) => point.t === points[i - 1]?.t) ? piecesInto(from, to, at, warn) : [to];
    }
    return turnedOver(from, to, (u) => u >= 0.5)
      .flatMap((key, i, turned) => isHold(key.easing) ? holdInto(turned[i - 1] ?? from, key) : [key]);
  });
}

const edgeAt = (keys: ClipKey[], t: number) =>
  sampleTrack({ kind: 'sampled', keys } as SampledTrack<number>, t) as number;

function edgeWindow(keys: ClipKey[], from: number, to: number): ClipKey[] {
  const inside = keysWithin(keys.map((key) => ({ ...key, t: key.t - from })), to - from, blendEdge)
    .map((key) => ({ ...key, t: key.t + from }));
  const middle = inside.filter((key) => key.t > from && key.t < to);
  const first = inside.filter((key) => key.t === from).at(-1) ?? { t: from, value: edgeAt(keys, from) };
  const last = inside.find((key) => key.t === to) ?? { t: to, value: edgeAt(keys, to) };
  return [{ t: from, value: first.value }, ...middle, last];
}

function sampledEdge(
  from: ClipKey, to: ClipKey, edge: ClipKey[] | undefined, measure: (d: string, v?: number) => number,
): ClipKey[] {
  const times = Array.from({ length: SAMPLES + 1 }, (_, k) => lerp(from.t, to.t, k / SAMPLES));
  for (const { t } of easingTurns(to.easing)) times.push(lerp(from.t, to.t, t));
  edge?.forEach((key, i) => {
    times.push(key.t);
    if (i > 0) for (const { t } of easingTurns(key.easing)) times.push(lerp(edge[i - 1].t, key.t, t));
  });
  const keyed = new Map<number, ClipKey[]>();
  for (const key of edge ?? []) {
    const at = keyed.get(key.t) ?? [];
    at.push(key);
    keyed.set(key.t, at);
  }
  const ease = resolveKeyEasing(to.easing);
  return [...new Set(times)].sort((a, b) => a - b).flatMap((t) => {
    const d = t === from.t ? from.value : t === to.t ? to.value
      : blendD(from.value, to.value, ease((t - from.t) / (to.t - from.t)));
    const values = keyed.get(t)?.map((key) => key.value as number) ?? [edge && edgeAt(edge, t)];
    return values.map((v) => ({ t, value: measure(String(d), v) }));
  });
}

function morphEdge(
  node: SvgPathNode, d: ClipKey[], given: ClipKey[] | undefined, k: 0 | 1, warn?: WarnExpansion,
): ClipKey[] {
  const edge = given && jumpsIn(given, blendEdge, warn);
  const first = d[0], last = d[d.length - 1];
  const head = Math.min(0, first.t, edge?.[0].t ?? first.t);
  const tail = Math.max(last.t, edge?.at(-1)?.t ?? last.t);
  const shapes = [{ t: head, value: first.value }, ...d, { t: tail, value: last.value }];
  const local = new Map<string, SvgPathNode>();
  const shape = (data: string) => local.get(data) ?? local.set(data, localShapeOf(node, data)).get(data)!;
  const measure = (data: string, v?: number) => v === undefined ? trimEdgesOf(shape(data))[k] : anchorMapOf(shape(data))?.(v) ?? v;
  const mapped = shapes.flatMap((to, i) => {
    const from = shapes[i - 1];
    if (!from || to.t === from.t) return [];
    const keys = edge && edgeWindow(edge, from.t, to.t);
    if (from.value !== to.value) return sampledEdge(from, to, keys, measure);
    const data = String(from.value);
    return keys ? edgeKeysByLength(shape(data), keys, warn) : [{ t: from.t, value: measure(data) }, { t: to.t, value: measure(data) }];
  });
  mapped.push({ t: tail, value: measure(String(last.value), edge && edgeAt(edge, tail)) });
  return mapped.filter((key, i) => key.t !== mapped[i - 1]?.t || key.value !== mapped[i - 1]?.value);
}

function edgesThroughMorph(node: SvgPathNode, d: readonly ClipKey[], edges: EdgeKeys, warn?: WarnExpansion): EdgeKeys {
  const trim = node.stroke?.trim;
  const moving = (k: 0 | 1) => {
    if (edges[k]) return trim?.pace === 'anchor';
    const at = k === 0 ? trim?.start : trim?.end;
    return at !== undefined && (trim?.pace === 'anchor' || typeof at !== 'number');
  };
  if (!moving(0) && !moving(1)) return edges;
  const shapes = jumpsIn(d, blendD, warn);
  const lower = (k: 0 | 1) => moving(k) ? morphEdge(node, shapes, edges[k], k, warn) : edges[k];
  return [lower(0), lower(1)];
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
    if (node && d && d.length > 1 && d.some((k) => k.value !== d[0].value)) morphed.set(id, edgesThroughMorph(node, d, pair, (steps) => warn?.(id, steps)));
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
