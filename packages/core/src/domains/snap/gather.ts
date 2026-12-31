import type { SnapCandidate, SnapResolution, Vec } from '@weasel-js/geom/nd';
import { distinct } from './marks';
import type { SnapCollect, SnapGesture, SnapMark, SnapProbeAt, SnapSource, SourceCandidate } from './types';
import type { SnapBegin } from 'interactions/actions/depTypes/snapDep';

const DEFAULT_GESTURES: readonly SnapGesture[] = ['point', 'move', 'resize'];

/** The sources that answer `gesture`: those naming it, and, for one naming none, point, move and resize. */
export function snapSourcesFor<S extends Pick<SnapSource<unknown>, 'gestures'>>(sources: readonly S[], gesture: SnapGesture): S[] {
  return sources.filter((s) => (s.gestures ?? DEFAULT_GESTURES).includes(gesture));
}

/** Throws if two of `sources` share an id: one would silently replace the other. */
export function assertSnapSourceIds(sources: readonly Pick<SnapSource<unknown>, 'id'>[]): void {
  const seen = new Set<string>();
  for (const { id } of sources) {
    if (seen.has(id)) {
      throw new Error(`[snap] two snap sources share the id '${id}'. Give one its own id, or drop one.`);
    }
    seen.add(id);
  }
}

/** The sources one gesture asks: `asked`, less those `req.omit` names, then
 *  `req.sources`. Throws if two of them share an id. */
export function sourcesForRequest(asked: readonly SnapSource[], req: Pick<SnapBegin, 'sources' | 'omit'>): SnapSource[] {
  const omit = new Set(req.omit);
  const out = [...asked.filter((s) => !omit.has(s.id)), ...(req.sources ?? [])];
  assertSnapSourceIds(out);
  return out;
}

/** What a candidate draws when the result meets it. */
export type SnapCandidateMark<P> = NonNullable<SourceCandidate<P>['mark']>;

/** A resolver candidate as a source offered it, with its `holds` check. */
export type GatheredCandidate<P> = SnapCandidate<SnapCandidateMark<P>> & Pick<SourceCandidate<P>, 'holds'>;

/** How near `origin` a point target counts as on it, relative to its magnitude. */
const ORIGIN_EPS = 1e-9;

/** How `gatherSnapCandidates` reads a host's points. */
export interface GatherSnapOptions<P> {
  /** `p` as a resolver tuple. */
  toVec(p: P): Vec;
  /** The reach of a source that sets none, in screen px. */
  reachPx: number;
  /** Where the geometry being drawn starts: no point target on it is offered. */
  origin?: P;
}

/**
 * One frame's resolver candidates: each source is asked, through `ask`, about
 * the probes whose role it matches and the reach that applies to it (its
 * own `reachPx`, else `opts.reachPx`), and what it answers for a probe it was
 * not offered, or a point on `origin`, is dropped. Sources run in order, and
 * an earlier source, then an earlier yield, wins a full tie. The building
 * block of a host's own snap session over `resolveSnap`.
 */
export function gatherSnapCandidates<P>(
  sources: readonly SnapSource<P>[],
  probes: readonly SnapProbeAt<P>[],
  ask: (source: SnapSource<P>, offered: SnapProbeAt<P>[], reachPx: number) => SnapCollect<P>,
  opts: GatherSnapOptions<P>,
): GatheredCandidate<P>[] {
  const origin = opts.origin === undefined ? null : opts.toVec(opts.origin);
  const out: GatheredCandidate<P>[] = [];
  let order = 0;
  for (const source of sources) {
    const offered = probes.filter((q) => source.roles.includes(q.role));
    if (offered.length === 0) continue;
    const ids = new Set(offered.map((q) => q.id));
    const reachPx = source.reachPx ?? opts.reachPx;
    for (const c of source.collect(ask(source, offered, reachPx))) {
      if (!ids.has(c.probe)) continue;
      const at = opts.toVec(c.locus.at);
      if (origin && c.locus.dirs.length === 0 && same(at, origin)) continue;
      out.push({
        probe: c.probe, locus: { at, dirs: c.locus.dirs.map(opts.toVec) },
        ...(c.locus.span ? { span: c.locus.span } : {}),
        source: source.id, order: order++, tier: source.tier ?? 'target', reachPx,
        ...(c.required ? { required: true } : {}),
        ...(c.mark ? { mark: c.mark } : {}),
        ...(c.holds ? { holds: c.holds } : {}),
      });
    }
  }
  return out;
}

/**
 * `resolve` over `candidates`, then again without one member whose `holds`
 * the resolved move breaks, until every member holds: the result a host's
 * session takes. Where several break, drop an offer that fails on its own first.
 * Among offers that hold alone, drop the one that moves the gesture farthest
 * from where the input holds it. Break ties by dropping the later offer. A candidate
 * the result meets without being a member is left out of `satisfied` when the
 * move breaks its `holds`, so its mark is not drawn. `toPoint` reads the
 * resolver's move as the host's point.
 */
export function resolveHolding<P>(
  candidates: readonly GatheredCandidate<P>[],
  resolve: (candidates: readonly GatheredCandidate<P>[]) => SnapResolution<SnapCandidateMark<P>>,
  toPoint: (delta: Vec) => P,
): SnapResolution<SnapCandidateMark<P>> {
  let kept = candidates;
  let res = resolve(kept);
  // Each pass drops one candidate, so this ends.
  for (;;) {
    const delta = toPoint(res.delta);
    const breaks = (c: SnapCandidate<SnapCandidateMark<P>>) => (c as GatheredCandidate<P>).holds?.(delta) === false;
    const broken = res.members.filter(breaks) as GatheredCandidate<P>[];
    if (broken.length === 0) {
      return res.satisfied.some(breaks) ? { ...res, satisfied: res.satisfied.filter((c) => !breaks(c)) } : res;
    }
    const drop = broken.length === 1 ? broken[0]! : farthestAlone(broken, resolve, toPoint);
    kept = kept.filter((c) => c !== drop);
    res = resolve(kept);
  }
}

/** Of `broken`, the one that alone moves the gesture farthest from where the input holds it, one it cannot meet
 *  alone first, the later offered on a tie. */
function farthestAlone<P>(
  broken: readonly GatheredCandidate<P>[],
  resolve: (candidates: readonly GatheredCandidate<P>[]) => SnapResolution<SnapCandidateMark<P>>,
  toPoint: (delta: Vec) => P,
): GatheredCandidate<P> {
  const held = resolve([]).delta;
  const away = (c: GatheredCandidate<P>): number => {
    const alone = resolve([c]);
    if (alone.members.length === 0 || c.holds?.(toPoint(alone.delta)) === false) return Infinity;
    return Math.hypot(...alone.delta.map((v, i) => v - held[i]!));
  };
  let worst = broken[0]!;
  let worstAway = away(worst);
  for (const c of broken.slice(1)) {
    const d = away(c);
    if (d > worstAway || (d === worstAway && c.order > worst.order)) { worst = c; worstAway = d; }
  }
  return worst;
}

function same(a: Vec, b: Vec): boolean {
  return a.every((v, i) => Math.abs(v - b[i]) <= Math.max(ORIGIN_EPS, 2 * Number.EPSILON * Math.abs(b[i])));
}

/** The marks of the candidates a result meets, with `delta` the resolved
 *  move, and repeats dropped so a target several probes meet is drawn once. */
export function resolvedSnapMarks<P>(
  satisfied: readonly { mark?: SnapCandidateMark<P> }[], delta: P,
): SnapMark<P>[] {
  return distinct(satisfied.flatMap((c) => marksOf(c.mark, delta)));
}

function marksOf<P>(mark: SnapCandidateMark<P> | undefined, delta: P): readonly SnapMark<P>[] {
  if (!mark) return [];
  const m = typeof mark === 'function' ? mark(delta) : mark;
  return 'kind' in m ? [m as SnapMark<P>] : (m as readonly SnapMark<P>[]);
}
