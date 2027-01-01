/** The snap resolver: every gesture's snap, in any dimension, as one search
 *  over affine constraints on the move `δ`. */

import { nearestOnFlat, flatDim, intersectFlats, isFiniteVec, type Flat, type Vec } from './flat';
import { nearestInSpan } from './boundedSpan';
import { distance } from '../points';
import { screenMetric, type ScreenMetric } from './screenMetric';
import { SAME_PX } from './reachFit';

/** A `fallback` candidate holds only the axes no `target` claims. */
export type SnapTier = 'target' | 'fallback';
/** What a probe stands for on the subject; sources match probes by role.
 *  `'anchor'` is a point a node declares in its own box frame. */
export type ProbeRole = 'origin' | 'box' | 'geometry' | 'pointer' | 'anchor';

/** A point on the subject that should land on a locus. `role` says which
 *  sources may match it. */
export interface SnapProbe {
  id: string;
  at: Vec;
  role: ProbeRole;
}

/** One probe paired with one locus. `M` is the mark payload, opaque here. */
export interface SnapCandidate<M> {
  /** `SnapProbe.id`. */
  probe: string;
  locus: Flat;
  /** One interval per locus dir, in multiples of that dir. A solution
   *  outside it fails the candidate. */
  span?: readonly (readonly [number, number])[];
  source: string;
  /** Stable tiebreak: lower wins when everything else is equal. */
  order: number;
  tier: SnapTier;
  reachPx: number;
  /** When any required candidate exists, the result includes one of them,
   *  whatever its reach. */
  required?: boolean;
  mark?: M;
}

/** One frame's snap: the probes, the input subspace, the raw move, and the candidates. */
export interface SnapProblem<M> {
  probes: readonly SnapProbe[];
  /** `H`, the subspace of δ-space the result stays inside. */
  input: Flat;
  /** The unsnapped move. */
  delta0: Vec;
  /** World point at which the input move is measured. Defaults to the first probe. */
  inputAt?: Vec;
  candidates: readonly SnapCandidate<M>[];
  /** World to screen pixels. A non-finite result puts that position out of reach. */
  toScreen(world: Vec): Vec;
  /** Candidates kept per probe in each tier, nearest first, besides the
   *  required ones, which are all kept. Default 24. */
  poolSize?: number;
  /** World-space tolerance for "on the locus". Default 1e-6. */
  tolerance?: number;
}

/** The move `resolveSnap` chose and the candidates it meets. */
export interface SnapResolution<M> {
  /** The point of `input` nearest `delta0` on screen when nothing snaps. */
  delta: Vec;
  members: readonly SnapCandidate<M>[];
  /** Every in-reach candidate the result meets: the ones whose marks show. */
  satisfied: readonly SnapCandidate<M>[];
  /** How many dimensions of `H` the result pins. */
  codim: number;
}

/** A candidate that can be met on its own: its probe, and `H ∩ C` in δ-space. */
interface Live<M> {
  c: SnapCandidate<M>;
  probe: Vec;
  /** `C`, unbounded, in δ-space. */
  own: Flat;
  within: Flat;
  px: number;
}

interface Combo<M> {
  members: Live<M>[];
  /** Whether `delta` meets every member. One that does not is no result, though a constraint more may move it back
   *  onto them. */
  held: boolean;
  flat: Flat;
  dim: number;
  targetFlat: Flat;
  /** Where the target-tier members alone put the move. */
  targetDelta: Vec;
  delta: Vec;
  codim: number;
  targetCodim: number;
  px: number;
}

const DEFAULT_POOL = 24;
const DEFAULT_EPS = 1e-6;
const plus = (a: Vec, b: Vec): Vec => a.map((v, i) => v + b[i]);
const minus = (a: Vec, b: Vec): Vec => a.map((v, i) => v - b[i]);

/** What the resolver needs to measure a candidate against a trial δ. */
interface Measure {
  /** Screen pixels the probe moves going from δ0 (projected into `H`) to
   *  `delta`; NaN when either end has no finite screen position. */
  move(probeId: string, probe: Vec, delta: Vec): number;
  /** The point of a flat in δ-space that moves the probes of `moving` least on screen; δ0 projected into `H` for none.
   *  Where that takes one of `limited` past its reach, a point that keeps them all in reach when the flat has one. */
  near<M>(f: Flat, moving: readonly { probe: Vec }[], limited?: readonly { c: SnapCandidate<M>; probe: Vec }[]): Vec;
  /** A spanned candidate's own nearest δ: in `within`, on the bounded part of its locus. Null when no δ is both. */
  nearInSpan<M>(c: SnapCandidate<M>, probe: Vec, within: Flat, moving?: readonly Vec[]): Vec | null;
  eps: number;
}

function makeMeasure<M>(problem: SnapProblem<M>, base: Vec, metric: ScreenMetric, eps: number): Measure {
  const home = new Map<string, Vec>();
  const measure: Measure = {
    eps,
    near(f, moving, limited = []) {
      if (moving.length === 0) return base;
      const least = metric.near(f, base, [...new Set(moving.map((l) => l.probe))]);
      const reach = new Map<Vec, number>();
      let past = false;
      for (const { c, probe } of limited) {
        if (c.required || !(c.reachPx < Infinity)) continue;
        reach.set(probe, Math.min(c.reachPx, reach.get(probe) ?? Infinity));
        past ||= !(measure.move(c.probe, probe, least) <= c.reachPx + SAME_PX);
      }
      if (!past) return least;
      const probes = [...new Set([...reach.keys(), ...moving.map((l) => l.probe)])];
      return metric.nearInReach(f, least, base, probes, [...reach.values()]);
    },
    nearInSpan: (c, probe, within, moving = [probe]) => (c.span
      ? metric.nearInSpan({ at: minus(c.locus.at, probe), dirs: c.locus.dirs }, c.span, within, base, moving, eps)
      : metric.near(within, base, moving)),
    move(probeId, probe, delta) {
      let h = home.get(probeId);
      if (!h) {
        h = problem.toScreen(plus(probe, base));
        home.set(probeId, h);
      }
      const d = distance(problem.toScreen(plus(probe, delta)), h);
      return Number.isFinite(d) ? d : NaN;
    },
  };
  return measure;
}

/** Whether the move `delta` puts the probe within `eps`, in world units, of the bounded part of its candidate's locus,
 *  which `own` is in δ-space. */
function meets<M>({ c, own }: { c: SnapCandidate<M>; own: Flat }, delta: Vec, eps: number): boolean {
  return distance(nearestInSpan(own, delta, c.span), delta) <= eps;
}

/** The probe's screen move under `reachAt`, or null when that is out of reach.
 *  A target's reach is measured where the targets alone put the probe, so a fallback's pull on the
 *  other axes never carries it out of reach, unless off the screen altogether. */
function reached<M>(m: Measure, c: SnapCandidate<M>, probe: Vec, delta: Vec, reachAt: Vec = delta): number | null {
  const measured = m.move(c.probe, probe, c.tier === 'target' ? reachAt : delta);
  if (!c.required) {
    if (!(measured <= c.reachPx + SAME_PX)) return null;
    if (c.tier === 'target' && reachAt !== delta && Number.isNaN(m.move(c.probe, probe, delta))) return null;
  }
  return Number.isNaN(measured) ? Infinity : measured;
}

/** A candidate's probe, and `C` and `H ∩ C` in δ-space. */
type Placed = { probe: Vec; own: Flat; within: Flat } | null;

/** Each candidate's {@link Placed}, or null for one with no probe, a non-finite probe or locus, or
 *  no meeting with `H`. */
function placed<M>(problem: SnapProblem<M>, eps: number): Placed[] {
  const probes = new Map(problem.probes.map((p) => [p.id, p.at]));
  return problem.candidates.map((c) => {
    const probe = probes.get(c.probe);
    if (!probe || !isFiniteVec(probe) || !isFiniteVec(c.locus.at) || !c.locus.dirs.every(isFiniteVec)) return null;
    const own = { at: minus(c.locus.at, probe), dirs: c.locus.dirs };
    const within = intersectFlats(problem.input, own, eps);
    return within ? { probe, own, within } : null;
  });
}

/** The candidates that can be met on their own. A spanned one is measured where its bounded part is nearest,
 *  not where its unbounded locus is, so one whose span ends short of that still combines with others. */
function liveCandidates<M>(problem: SnapProblem<M>, at: readonly Placed[], m: Measure): Live<M>[] {
  const live: Live<M>[] = [];
  for (const [i, c] of problem.candidates.entries()) {
    const p = at[i];
    if (!p) continue;
    const { probe, own, within } = p;
    const delta = m.nearInSpan(c, probe, within);
    if (!delta) continue;
    const px = reached(m, c, probe, delta);
    if (px !== null) live.push({ c, probe, own, within, px });
  }
  return live;
}

/** `list` nearest first, those within `SAME_PX` of the nearest one left counted as tied and put in source order. */
function nearestFirst<M>(list: readonly Live<M>[]): Live<M>[] {
  const sorted = [...list].sort((a, b) => a.px - b.px);
  const out: Live<M>[] = [];
  while (out.length < sorted.length) {
    const first = out.length;
    let end = first + 1;
    while (end < sorted.length && sorted[end]!.px <= sorted[first]!.px + SAME_PX) end++;
    for (const l of sorted.slice(first, end).sort((a, b) => a.c.order - b.c.order)) out.push(l);
  }
  return out;
}

/** Each probe's `size` nearest ordinary candidates in each tier, so that none of one tier is crowded out by the
 *  other, and all its required ones, nearest first: a combination lies on the locus it took first, so a required
 *  candidate goes no earlier than its distance puts it. Exported for its test. */
export function pool<M>(live: Live<M>[], size: number): Live<M>[] {
  const byProbe = new Map<string, Live<M>[]>();
  for (const l of live) {
    const list = byProbe.get(l.c.probe) ?? [];
    list.push(l);
    byProbe.set(l.c.probe, list);
  }
  return [...byProbe.values()].flatMap((list) => {
    const ordinary = (tier: SnapTier) =>
      nearestFirst(list.filter(({ c }) => !c.required && c.tier === tier)).slice(0, size);
    return nearestFirst([...list.filter((l) => l.c.required), ...ordinary('target'), ...ordinary('fallback')]);
  });
}

function compareOrders<M>(a: Live<M>[], b: Live<M>[]): number {
  const oa = a.map((l) => l.c.order).sort((x, y) => x - y);
  const ob = b.map((l) => l.c.order).sort((x, y) => x - y);
  for (let i = 0; i < Math.min(oa.length, ob.length); i++) if (oa[i] !== ob[i]) return oa[i] - ob[i];
  return oa.length - ob.length;
}

/** The closest combinations of the best codimension, tied relative to the least displacement. */
function comboRanking<M>(initial: Combo<M>[] = []) {
  let tied = initial;
  let least = initial[0]?.px ?? Infinity;
  return {
    add(c: Combo<M>) {
      const held = tied[0];
      const rank = held ? c.targetCodim - held.targetCodim || c.codim - held.codim : 1;
      if (rank < 0) return;
      if (rank > 0) {
        tied = [c];
        least = c.px;
      } else if (c.px <= least + SAME_PX) {
        if (c.px < least) {
          least = c.px;
          tied = tied.filter((a) => a.px <= least + SAME_PX);
        }
        tied.push(c);
      }
    },
    best: () => tied.reduce<Combo<M> | null>((best, c) =>
      !best || compareOrders(c.members, best.members) < 0 ? c : best, null),
  };
}

const hasRequired = <M>(members: readonly Live<M>[]): boolean => members.some((l) => l.c.required);

/** `parent` plus `l`, or null when `l` adds no constraint, takes a member out of reach, or leaves no way back onto a
 *  member. A required `l` joins a parent with no required member even when it adds no constraint. */
function extend<M>(parent: Combo<M>, l: Live<M>, input: Flat, m: Measure): Combo<M> | null {
  const joins = l.c.required && !hasRequired(parent.members);
  if (parent.dim === 0 && !joins) return null;
  const flat = intersectFlats(parent.flat, l.within, m.eps);
  if (!flat) return null;
  const dim = flatDim(flat);
  if (dim >= parent.dim && !joins) return null;
  const members = [...parent.members, l];
  // A target's reach is measured at `targetDelta`, so where they differ only the fallbacks limit `delta`.
  const targets = members.filter((mem) => mem.c.tier === 'target');
  const others = members.filter((mem) => mem.c.tier !== 'target');
  const delta = m.near(flat, members, others.length > 0 ? others : targets);
  if (!isFiniteVec(delta)) return null;
  let { targetFlat, targetDelta } = parent;
  if (l.c.tier === 'target') {
    targetFlat = intersectFlats(targetFlat, l.within, m.eps) ?? flat;
    targetDelta = others.length === 0 ? delta : m.near(targetFlat, targets, targets);
  }
  const px = new Map<Live<M>, number>();
  for (const mem of members) {
    const p = reached(m, mem.c, mem.probe, delta, targetDelta);
    if (p === null) return null;
    px.set(mem, p);
  }
  const off = new Set(members.filter((mem) => !meets(mem, delta, m.eps)));
  if (off.size > 0 && dim === 0) return null;
  const targetDim = flatDim(targetFlat);
  const kept = prune(members, off, input, dim, targetDim, m.eps);
  const hDim = parent.dim + parent.codim;
  return {
    members: kept, held: off.size === 0, flat, dim, targetFlat, targetDelta, delta,
    px: Math.max(...kept.map((mem) => px.get(mem)!)),
    codim: hDim - dim,
    targetCodim: hDim - targetDim,
  };
}

/** The flat `members` pin inside `input`, and the one their target-tier members pin. */
function flatsOf<M>(members: readonly Live<M>[], input: Flat, eps: number): { dim: number; targetDim: number } | null {
  let flat: Flat | null = input;
  let target: Flat = input;
  for (const mem of members) {
    flat = intersectFlats(flat, mem.within, eps);
    if (!flat) return null;
    if (mem.c.tier === 'target') target = intersectFlats(target, mem.within, eps) ?? flat;
  }
  return { dim: flatDim(flat), targetDim: flatDim(target) };
}

/** `members` less every one the rest already imply, oldest first, so a
 *  redundant member neither shows in `members` nor decides a tie on order.
 *  The last required member stays, implied or not, and so does one of `off`, still to be met. */
function prune<M>(
  members: Live<M>[], off: ReadonlySet<Live<M>>, input: Flat, dim: number, targetDim: number, eps: number,
): Live<M>[] {
  let kept = members;
  for (let i = 0; i < kept.length && kept.length > 1;) {
    const rest = kept.filter((_, j) => j !== i);
    if (off.has(kept[i]!) || (kept[i]!.c.required && !hasRequired(rest))) {
      i++;
      continue;
    }
    const f = flatsOf(rest, input, eps);
    if (f && f.dim === dim && f.targetDim === targetDim) kept = rest;
    else i++;
  }
  return kept;
}

/** The best combination; when any can include a required candidate, the best of those. */
function search<M>(candidates: Live<M>[], root: Combo<M>, m: Measure): Combo<M> {
  const anyRequired = hasRequired(candidates);
  const any = comboRanking([root]);
  const required = comboRanking<M>();
  const visit = (start: number, parent: Combo<M>) => {
    for (let i = start; i < candidates.length; i++) {
      const next = extend(parent, candidates[i], root.flat, m);
      if (!next) continue;
      if (next.held) {
        any.add(next);
        if (anyRequired && hasRequired(next.members)) required.add(next);
      }
      // One already a point can still take in a required candidate that point meets.
      if (next.dim > 0 || (anyRequired && !hasRequired(next.members))) visit(i + 1, next);
    }
  };
  visit(0, root);
  return required.best() ?? any.best()!;
}

/** Every candidate the result meets and has in reach. A target's reach is measured where the winning targets and it
 *  alone put the probe, on the bounded part of its locus. */
function satisfiedBy<M>(problem: SnapProblem<M>, at: readonly Placed[], win: Combo<M>, m: Measure): SnapCandidate<M>[] {
  const targets = win.members.filter((l) => l.c.tier === 'target');
  const members = new Set(win.members.map((l) => l.c));
  return problem.candidates.filter((c, i) => {
    if (members.has(c)) return true;
    const p = at[i];
    if (!p || !meets({ c, own: p.own }, win.delta, m.eps)) return false;
    if (c.tier !== 'target') return reached(m, c, p.probe, win.delta) !== null;
    const shared = intersectFlats(win.targetFlat, p.within, m.eps);
    if (!shared) return false;
    const moving = [...targets, p];
    const reachAt = c.span
      ? m.nearInSpan(c, p.probe, shared, [...new Set(moving.map((l) => l.probe))])
      : m.near(shared, moving, [...targets, { c, probe: p.probe }]);
    return reachAt !== null && reached(m, c, p.probe, win.delta, reachAt) !== null;
  });
}

/** The move within `H` nearest `delta0` on screen that meets the best-ranked set of
 *  candidates in reach, or the point of `H` nearest `delta0` on screen when none is. */
export function resolveSnap<M>(problem: SnapProblem<M>): SnapResolution<M> {
  const { input, delta0 } = problem;
  const origin = problem.inputAt ?? problem.probes[0]?.at ?? delta0.map(() => 0);
  const metric = screenMetric(problem.toScreen, plus(origin, nearestOnFlat(input, delta0)));
  let base = metric.near(input, delta0, [origin]);
  if (!isFiniteVec(base)) base = isFiniteVec(input.at) ? input.at : input.at.map(() => 0);
  const m = makeMeasure(problem, base, metric, problem.tolerance ?? DEFAULT_EPS);
  const hDim = flatDim(input);
  const root: Combo<M> = {
    members: [], held: true, flat: input, dim: hDim, targetFlat: input, targetDelta: base, delta: base, codim: 0, targetCodim: 0, px: 0,
  };
  const at = placed(problem, m.eps);
  const live = pool(liveCandidates(problem, at, m), problem.poolSize ?? DEFAULT_POOL);
  // Search reaches a combination only along a path whose dimension drops each step, so a fallback
  // tried first could pin every axis before a target is tried.
  const ordered = [...live.filter((l) => l.c.tier === 'target'), ...live.filter((l) => l.c.tier !== 'target')];
  const win = search(ordered, root, m);
  return {
    delta: win.delta,
    members: win.members.map((l) => l.c),
    satisfied: satisfiedBy(problem, at, win, m),
    codim: win.codim,
  };
}
