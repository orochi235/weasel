/**
 * Trim lowered to what SVG can animate: a stroke drawn on `pathLength="1"` with one dash as long as
 * the trimmed span, moved along by its offset, and hidden while the span is empty, since a dash of
 * length 0 still draws its caps.
 */
import { deepEqual } from '@weasel-js/registry';
import { sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type ClipTrack, type SampledTrack } from '@weasel-js/animator';
import { pathLengthTable } from '@weasel-js/geom';
import { resolveTrim } from '@weasel-js/stroke';
import { pathAsSvgDraws } from '../openSubpathFill';
import { headsEatShaft } from '../seatCut';
import { withSeatedHeads } from '../seatedHeads';
import { withDashesResolved } from '../resolvedDashes';
import { framedContentOf } from '../framedPath';
import { writesOutlineOn } from '../outlinedStroke';
import { withTrimsDrawn } from '../trimmedStroke';
import type { SvgPathNode } from '../types';
import { keysThrough, SAMPLES } from './keysThrough';

/** The gap after a dash on the path: longer than the whole path, so a second dash never shows. */
const GAP = 1.0001;
const TRIM = /^(.*)\.trim\.(start|end)$/;

/** The node id a sampled track trims, or undefined where it is no trim edge with keys. */
export function trimmedIdOf(track: ClipTrack): string | undefined {
  return track.kind === 'sampled' && track.keys.length > 0 ? TRIM.exec(track.target ?? '')?.[1] : undefined;
}

type Edges = [start: ClipKey[] | undefined, end: ClipKey[] | undefined];
/** An edge at one time: its value just before and just after, and its first key there, if any. */
interface Side { before: number; after: number; keyed: ClipKey | undefined }
/** Both edges at one time. */
interface Moment { t: number; edges: [Side, Side] }

/** Where a trim's start and end edges sit, as fractions of the path's length. */
export type TrimEdges = readonly [start: number, end: number];

const UNTRIMMED: TrimEdges = [0, 1];

/** Whether `serializeSvg` writes `node` as one `<path>`, so `pathLength` and a dash reach the whole of it. */
export function writesOnePath(node: SvgPathNode): boolean {
  const [drawn] = withTrimsDrawn(withDashesResolved([node]));
  if (drawn?.kind !== 'path' || writesOutlineOn(drawn.path, drawn.stroke) || headsEatShaft(drawn.path, drawn.stroke)) return false;
  const asDrawn = pathAsSvgDraws(drawn);
  // Seated heads split a filled path into its fill and the cut shaft, and draw a cut shaft's mid markers apart.
  const seated = asDrawn.kind === 'path' ? withSeatedHeads(asDrawn) : asDrawn;
  return seated.kind === 'path' && seated.seat?.midApart !== true;
}

/** The lengths of `node`'s path where its stroke is drawn: in its frame's own coordinates where it has one. */
const strokedLengthsOf = (node: SvgPathNode) => pathLengthTable(framedContentOf(node)?.path ?? node.path);

/** Where `node`'s own stroke trim puts its edges, as fractions of its path's length; `[0, 1]` untrimmed. */
export function trimEdgesOf(node: SvgPathNode): TrimEdges {
  const trim = node.stroke?.trim;
  if (trim === undefined) return UNTRIMMED;
  const table = strokedLengthsOf(node);
  if (!(table.total > 0)) return UNTRIMMED;
  const whole = { length: table.total };
  const start = resolveTrim(table, { start: trim.start, end: whole, pace: trim.pace })?.from ?? table.total;
  const end = resolveTrim(table, { start: { length: 0 }, end: trim.end, pace: trim.pace })?.to ?? 0;
  return [start / table.total, end / table.total];
}

/** `keys` of one of `node`'s trim edges, whose fractions follow its trim's pace, as fractions of its path's length. */
function edgeKeysByLength(node: SvgPathNode, keys: ClipKey[]): ClipKey[] {
  if (node.stroke?.trim?.pace !== 'anchor' || !holdsFractions(keys)) return keys;
  const table = strokedLengthsOf(node);
  if (!(table.total > 0) || !(table.segments > 0)) return keys;
  const byLength = (v: number): number => (resolveTrim(table, { end: v, pace: 'anchor' })?.to ?? 0) / table.total;
  return keysThrough(keys, byLength, Array.from({ length: table.segments + 1 }, (_, k) => k / table.segments));
}

/** `clip` with each trim track of a node `nodeOf` finds in fractions of its path's length, which its stroke's trim may
 *  pace by anchor instead. */
export function trimsByLength(clip: Clip, nodeOf: (id: string) => SvgPathNode | undefined): Clip {
  const tracks = clip.tracks.map((track) => {
    const node = nodeOf(trimmedIdOf(track) ?? '');
    return node && track.kind === 'sampled' ? { ...track, keys: edgeKeysByLength(node, track.keys) } : track;
  });
  return { ...clip, tracks };
}

function sideAt(keys: ClipKey[] | undefined, rest: number, t: number): Side {
  if (!keys) return { before: rest, after: rest, keyed: undefined };
  const here = keys.filter((k) => k.t === t);
  if (here.length > 0) return { before: here[0].value as number, after: here[here.length - 1].value as number, keyed: here[0] };
  const v = sampleTrack({ kind: 'sampled', keys } as SampledTrack<number>, t) as number;
  return { before: v, after: v, keyed: undefined };
}

/**
 * How a quantity of the edges at `which` eases from `prev` into `now`: the one easing every edge
 * that moves there moves by over a whole key segment of its own; else linear, which is exact for
 * linear edges and an approximation for the rest.
 */
function easingInto(prev: Moment, now: Moment, which: (0 | 1)[]): ClipKey['easing'] {
  const moving = which.filter((k) => prev.edges[k].after !== now.edges[k].before);
  const into = moving.map((k) => (prev.edges[k].keyed ? now.edges[k].keyed : undefined));
  if (into.length === 0 || into.some((k) => !k || !deepEqual(k.easing, into[0]!.easing))) return undefined;
  return into[0]!.easing;
}

/** Keys for one quantity of the edges: one per moment, two where it jumps. */
function keysOf(moments: Moment[], which: (0 | 1)[], value: (start: number, end: number) => ClipKey['value']): ClipKey[] {
  return moments.flatMap(({ t, edges: [s, e] }, i): ClipKey[] => {
    const before = value(s.before, e.before);
    const after = value(s.after, e.after);
    const easing = i > 0 ? easingInto(moments[i - 1], moments[i], which) : undefined;
    const keys: ClipKey[] = [easing === undefined ? { t, value: before } : { t, value: before, easing }];
    if (!deepEqual(after, before)) keys.push({ t, value: after });
    return keys;
  });
}

const lengthOf = (start: number, end: number): number => Math.max(0, end - start);

/** The gap after the dash: the farther its edges go off the path, the longer, as the dash's repeats move with it. */
function gapOf(moments: Moment[]): number {
  const off = moments.flatMap(({ edges: [s, e] }) => [s.before - 1, s.after - 1, -e.before, -e.after]);
  return GAP + Math.max(0, ...off);
}

/**
 * Visibility through each span: the hold before the first moment, those between moments, and the
 * hold after the last. A span is hidden only where the trimmed length is 0 at both its ends.
 */
function visibilityKeys(moments: Moment[]): ClipKey[] | undefined {
  const empty = ({ edges: [s, e] }: Moment, at: 'before' | 'after'): boolean => lengthOf(s[at], e[at]) <= 0;
  const spans = [
    empty(moments[0], 'before'),
    ...moments.slice(1).map((m, i) => empty(moments[i], 'after') && empty(m, 'before')),
    empty(moments[moments.length - 1], 'after'),
  ];
  if (!spans.includes(true)) return undefined;
  const word = (hidden: boolean): string => (hidden ? 'hidden' : 'visible');
  return moments.flatMap(({ t }, i): ClipKey[] => {
    const [into, from] = [spans[i], spans[i + 1]];
    return into === from ? [{ t, value: word(from) }] : [{ t, value: word(into) }, { t, value: word(from) }];
  });
}

const isLinear = (easing: ClipKey['easing']): boolean => easing === undefined || easing === 'linear';

/**
 * Whether the dash moves exactly as the edges do from `from` to `to`, two times in a row of those either
 * edge has a key at: each edge that moves there moves linearly, or every one moves over a whole key
 * segment of its own by one easing, which the dash's length and offset then move by too.
 */
function easesExactly(edges: Edges, rest: TrimEdges, from: number, to: number): boolean {
  const into: { keyed: boolean; easing: ClipKey['easing'] }[] = [];
  edges.forEach((keys, k) => {
    if (!keys || sideAt(keys, rest[k], from).after === sideAt(keys, rest[k], to).before) return;
    const end = keys.find((key) => key.t >= to);
    if (end) into.push({ keyed: keys.some((key) => key.t === from) && end.t === to, easing: end.easing });
  });
  if (into.every((e) => isLinear(e.easing))) return true;
  return into.every((e) => e.keyed && deepEqual(e.easing, into[0].easing));
}

/** The times the lowered tracks are keyed at: every key time of either edge, with samples through each span
 *  their easings cannot carry exactly. */
function timesOf(edges: Edges, rest: TrimEdges): number[] {
  const keyed = [...new Set(edges.flatMap((keys) => keys?.map((k) => k.t) ?? []))].sort((a, b) => a - b);
  return keyed.flatMap((t, i) => {
    const next = keyed[i + 1];
    if (next === undefined || easesExactly(edges, rest, t, next)) return [t];
    return Array.from({ length: SAMPLES }, (_, k) => t + ((next - t) * k) / SAMPLES);
  });
}

function lowered(id: string, edges: Edges, rest: TrimEdges): ClipSampledTrack[] {
  const times = timesOf(edges, rest);
  const moments = times.map((t): Moment => ({ t, edges: [sideAt(edges[0], rest[0], t), sideAt(edges[1], rest[1], t)] }));
  const label = `#${id} trim`;
  const gap = gapOf(moments);
  const tracks: ClipSampledTrack[] = [
    { kind: 'sampled', label, target: `${id}.stroke-dasharray`, keys: keysOf(moments, [0, 1], (s, e) => [lengthOf(s, e), gap]) },
    { kind: 'sampled', label, target: `${id}.stroke-dashoffset`, keys: keysOf(moments, [0], (s) => -s) },
  ];
  const visibility = visibilityKeys(moments);
  if (visibility) tracks.push({ kind: 'sampled', label, target: `${id}.visibility`, keys: visibility });
  return tracks;
}

/** Whether every key of `keys` holds a finite number, as a trim edge's must. */
export function holdsFractions(keys: readonly ClipKey[]): boolean {
  return keys.every((k) => typeof k.value === 'number' && Number.isFinite(k.value));
}

/**
 * `clip` with each node's `<id>.trim.start` and `<id>.trim.end` tracks replaced by
 * `<id>.stroke-dasharray`, `<id>.stroke-dashoffset` and, where the trimmed span is ever empty,
 * `<id>.visibility` tracks, keyed at every time either edge has a key, and sampled through a span
 * where the edges move by different easings. Their values are fractions of the path's length (see
 * `trimsByLength`). An edge with no track rests where `restOf(id)` puts it
 * (see `trimEdgesOf`), else at 0 (start) or 1 (end). A trim edge holding anything but a finite
 * number is left as it is, with its node's other edge. `trimmed` names the nodes those tracks need
 * drawn on `pathLength="1"`.
 */
export function dashTracksOf(
  clip: Clip, restOf: (id: string) => TrimEdges | undefined = () => undefined,
): { clip: Clip; trimmed: ReadonlySet<string> } {
  const edges = new Map<string, Edges>();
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
  for (const [id, pair] of numeric) tracks.push(...lowered(id, pair, restOf(id) ?? UNTRIMMED));
  return { clip: { ...clip, tracks }, trimmed: kept };
}
