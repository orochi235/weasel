/**
 * Trim lowered to what SVG can animate: a stroke drawn on `pathLength="1"` with one dash as long as
 * the trimmed span, moved along by its offset (`dashLowering`). Which paths can carry it, where their own trim
 * puts its edges, and a clip's trim tracks replaced by the dash's.
 */
import type { Clip, ClipKey, ClipSampledTrack, ClipTrack } from '@weasel-js/animator';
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
import { dashKeysOf, type EdgeKeys, type TrimEdges } from './dashLowering';
import { keysThrough } from './keysThrough';

export type { TrimEdges } from './dashLowering';

const TRIM = /^(.*)\.trim\.(start|end)$/;

/** The node id a sampled track trims, or undefined where it is no trim edge with keys. */
export function trimmedIdOf(track: ClipTrack): string | undefined {
  return track.kind === 'sampled' && track.keys.length > 0 ? TRIM.exec(track.target ?? '')?.[1] : undefined;
}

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

/** How many subpaths of `node`'s path have a length for a stroke to be drawn along. */
export function drawnSubpathsOf(node: SvgPathNode): number {
  const { runStart } = strokedLengthsOf(node);
  return runStart.subarray(1).filter((end, k) => end > runStart[k]).length;
}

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
  clip: Clip, restOf: (id: string) => TrimEdges | undefined = () => undefined,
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
    const { dash, offset } = dashKeysOf(pair, restOf(id) ?? UNTRIMMED);
    const track = (prop: string, keys: ClipKey[]): ClipSampledTrack => ({ kind: 'sampled', label: `#${id} trim`, target: `${id}.${prop}`, keys });
    tracks.push(track('stroke-dasharray', dash), track('stroke-dashoffset', offset));
  }
  return { clip: { ...clip, tracks }, trimmed: kept };
}
