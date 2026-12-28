/**
 * Constraints carried through an edit that renumbers, copies, or reverses the
 * anchors they name. Each segment a constraint names is followed on its own,
 * as the directed run of the path it was, so a cut or a reversal leaves every
 * one of them on the curve it measured.
 */

import type { PolygonPath } from '../path';
import { anchorPointIndices, type PointOrigin } from '../paths/anchorOrigins';
import { anchorsBefore, nextAnchors } from './pathConstraints';
import { orientOnPath } from './orient';
import { constraintAnchors, mapConstraintAnchors, segmentSlots, type AnchorPair, type PathConstraint } from './types';

/** What an edit did to the anchors constraints name. */
export interface AnchorEdit {
  /** For each anchor after the edit, the one before it that it is. */
  wasAnchor: readonly (number | undefined)[];
  /** For each anchor after the edit, whether its subpath now runs the other way through it. */
  turned: readonly boolean[];
  /** For each anchor before the edit, the one its path ran to next, or -1. */
  nextBefore: readonly number[];
  /** The same after the edit. */
  nextAfter: readonly number[];
}

/** One constraint after an edit. */
export interface RemappedConstraint {
  constraint: PathConstraint;
  /** Its index in the constraints given. */
  from: number;
  /** For each anchor it names, in {@link constraintAnchors} order, the place that anchor had before the edit. */
  slots: readonly number[];
}

/** For each anchor of `after`, whether its subpath now runs the other way through it. */
export function anchorsTurned(after: PolygonPath, origins: readonly (PointOrigin | null)[]): boolean[] {
  return anchorPointIndices(after).map((point) => origins[point]?.reversed === true);
}

/** The copies of a segment's two ends that still join, as the constraint names them and as the path runs them. */
interface Followed {
  named: AnchorPair;
  run: AnchorPair;
}

/**
 * The segment `named` names, after the edit. Where it was a segment before,
 * only the same curve counts: one running the way `turned` says it runs now.
 * An edge between the same two anchors running the other way is another
 * curve — the other arc of a two-anchor loop, or one the edit drew after
 * splitting this one — so the segment is dropped rather than moved onto it.
 * One naming no segment then takes any that joins its ends now.
 */
function followSegment(named: AnchorPair, copies: ReadonlyMap<number, readonly number[]>, edit: AnchorEdit): Followed | null {
  const { turned, nextBefore, nextAfter } = edit;
  const [a, b] = named;
  const pairs = (copies.get(a) ?? []).flatMap((na) => (copies.get(b) ?? []).map((nb): AnchorPair => [na, nb]));
  const pick = (runOf: (pair: AnchorPair) => AnchorPair): Followed | null => {
    const found = pairs.find((pair) => { const [p, q] = runOf(pair); return nextAfter[p] === q; });
    return found ? { named: found, run: runOf(found) } : null;
  };
  const same = (pair: AnchorPair) => pair;
  const opposite = ([p, q]: AnchorPair): AnchorPair => [q, p];
  const [forward, backward] = [nextBefore[a] === b, nextBefore[b] === a];
  if (!forward && !backward) return pick(same) ?? pick(opposite);
  return pick((pair) => ((turned[pair[0]] && turned[pair[1]]) === forward ? opposite(pair) : pair));
}

/**
 * `constraints` after `edit`. Drop constraints naming an anchor it removed or an
 * `onPath` segment it broke. Renumber an `onPath` whose segment was already missing.
 */
export function remapThrough(
  constraints: readonly PathConstraint[], edit: AnchorEdit, splitSegments?: ReadonlySet<number>,
): RemappedConstraint[] {
  const copies = new Map<number, number[]>();
  edit.wasAnchor.forEach((old, i) => {
    if (old === undefined) return;
    const list = copies.get(old);
    if (list) list.push(i);
    else copies.set(old, [i]);
  });
  return constraints.flatMap((c, from): RemappedConstraint[] => {
    const slots = constraintAnchors(c);
    const bySlot = new Map<number, number>();
    const chosen = new Map<number, number>();
    let run: AnchorPair | undefined;
    for (const { segment, slot } of splitSegments?.has(from) ? [] : segmentSlots(c)) {
      const [a, b] = segment;
      const at = followSegment(segment, copies, edit);
      if (!at) continue;
      bySlot.set(slot, at.named[0]).set(slot + 1, at.named[1]);
      if (!chosen.has(a)) chosen.set(a, at.named[0]);
      if (!chosen.has(b)) chosen.set(b, at.named[1]);
      run = at.run;
    }
    const constraint = mapConstraintAnchors(c, (a, slot) => bySlot.get(slot) ?? chosen.get(a) ?? copies.get(a)?.[0]);
    if (!constraint) return [];
    if (constraint.kind !== 'onPath') return [{ constraint, from, slots: slots.map((_, k) => k) }];
    if (!run) {
      if (!splitSegments?.has(from) && orientOnPath(c, edit.nextBefore)) return [];
      return [{ constraint, from, slots: [0, 1, 2] }];
    }
    const flipped = run[0] !== constraint.segment[0] || run[1] !== constraint.segment[1];
    return [{ constraint: { ...constraint, segment: run }, from, slots: flipped ? [0, 2, 1] : [0, 1, 2] }];
  });
}

/**
 * `constraints` on `before` renumbered for `after`, the path an edit made of
 * it, given the `origins` `editAnchorSetTracked` answered. `from` holds each
 * kept one's index in `constraints`. One naming an anchor the edit removed is
 * dropped, and so is an `onPath` whose segment it split. Where the edit copied
 * an anchor (opening a closed subpath there), each segment takes the copies
 * that still form it. An `onPath` segment comes back in the order `after` runs
 * it when a segment joins its ends. If its segment was already missing, the
 * constraint is kept as long as its anchors survive.
 */
export function remapConstraints(
  constraints: readonly PathConstraint[],
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
): { constraints: PathConstraint[]; from: number[] } {
  const kept = remapThrough(constraints, {
    wasAnchor: anchorsBefore(before, after, origins),
    turned: anchorsTurned(after, origins),
    nextBefore: nextAnchors(before),
    nextAfter: nextAnchors(after),
  });
  return { constraints: kept.map((k) => k.constraint), from: kept.map((k) => k.from) };
}
