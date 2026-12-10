/**
 * Finishing an edit of constrained paths so their constraints hold: one path
 * on its own, or several solved together when links — constraints naming
 * anchors of more than one — tie them.
 */

import type { PolygonPath } from '../path';
import { anchorPointIndices, type PointOrigin } from '../paths/anchorOrigins';
import { unsatisfiedConstraints, type UnsatisfiedConstraintsOptions } from './check';
import {
  anchorsBefore, pathAnchorPoints, remapConstraintsJoining, segmentBetween, withAnchorPoints,
} from './pathConstraints';
import { FLOAT32_EPSILON, type ConstraintPoint, type HandleRef } from './points';
import type { ConstraintProjection } from './residuals';
import { solveConstraints } from './solve';
import { constraintAnchors, constraintFits, mapConstraintAnchors, type PathConstraint } from './types';

/** Options for {@link constrainPathEdit}. */
export interface ConstrainPathEditOptions {
  /**
   * Where each point of the edited path came from, as `editAnchorSetTracked`
   * answers. Absent, the edit is taken to keep every anchor's number, and one
   * that changes the anchor count drops every constraint.
   */
  origins?: readonly (PointOrigin | null)[];
  /** See {@link SolveConstraintsOptions.axisAngle}. */
  axisAngle?: number;
}

/** What {@link constrainPathEdit} answers. */
export interface ConstrainedPathEdit {
  /** The edited path with the constraints holding again. */
  path: PolygonPath;
  /** The constraints renumbered for `path`'s anchors. */
  constraints: PathConstraint[];
  /** Whether every constraint that held before the edit holds after it. */
  converged: boolean;
  /** Indices into `constraints` of the ones that do not hold, including any that already did not before the edit. */
  unsatisfied: number[];
}

/** One path of a {@link constrainPathsEdit}: its edit, and its own constraints. */
export interface PathsEditItem extends ConstrainPathEditOptions {
  before: PolygonPath;
  /** `before` as the edit left it; `before` itself for a path the edit did not touch. */
  after: PolygonPath;
  constraints: readonly PathConstraint[];
  /** For a path the edit left alone: its anchors give way as freely as any the edit did not move, rather than only when the edited paths cannot. */
  yields?: boolean;
  /** The path must stay at its after geometry, as it does in a whole-node transform or when locked. */
  locked?: boolean;
}

/**
 * A constraint across paths. Its anchors are numbered over the anchors of
 * `paths` — indices into the items — one after another in that order: with
 * `paths: [2, 0]` and a 5-anchor item 2, anchor 6 is item 0's anchor 1. Its
 * `horizontal` and `vertical` read the world's axes.
 */
export interface PathLink {
  constraint: PathConstraint;
  paths: readonly number[];
  /** Maps from each path's world to the link's reference frame, parallel to `paths`. */
  projections?: readonly (ConstraintProjection | null)[];
}

/** What {@link constrainPathsEdit} answers. */
export interface ConstrainedPathsEdit {
  /**
   * Each item, in order: its path with the constraints holding, and its own constraints renumbered for it.
   * One naming an anchor its path never had comes back unchanged and in `unsatisfied`.
   */
  items: { path: PolygonPath; constraints: PathConstraint[]; unsatisfied: number[] }[];
  /**
   * Each link renumbered over its paths' anchors after the edit; null when the edit removed an anchor it
   * names, or when it names an anchor its paths never had or a path that is not one of the items.
   */
  links: { constraint: PathConstraint | null; satisfied: boolean }[];
  /** Whether every constraint that held before the edit holds after it. */
  converged: boolean;
}

type Origin = PolygonPath['origin'];

/**
 * The handles of `now` turned or stretched from where their anchors' `reference` had them, each
 * point stored from the origin `nowFrom` or `referenceFrom` gives its anchor.
 */
function handlesMoved(
  now: readonly ConstraintPoint[],
  reference: readonly (ConstraintPoint | undefined)[],
  nowFrom: readonly Origin[],
  referenceFrom: readonly Origin[],
): HandleRef[] {
  // Translating an anchor moves its handles by the same amount, but a path stores each coordinate as a
  // float32 offset from its origin, which rounds the anchor and the handle apart by up to an ulp of either.
  const near = (i: number, r: ConstraintPoint, h: ConstraintPoint['inHandle'], g: ConstraintPoint['inHandle']) => {
    if (!h || !g) return h === g;
    const p = now[i];
    const [o, q] = [nowFrom[i] ?? { x: 0, y: 0 }, referenceFrom[i] ?? { x: 0, y: 0 }];
    const close = (a: number, b: number, c: number, d: number, oa: number, oc: number) =>
      Math.abs((b - a) - (d - c))
        <= FLOAT32_EPSILON * (Math.abs(a - oa) + Math.abs(b - oa) + Math.abs(c - oc) + Math.abs(d - oc)) + 1e-12;
    return close(p.x, h.x, r.x, g.x, o.x, q.x) && close(p.y, h.y, r.y, g.y, o.y, q.y);
  };
  return now.flatMap((p, anchor) => {
    const r = reference[anchor];
    if (!r) return [];
    const sides: HandleRef[] = [];
    if (!near(anchor, r, p.inHandle, r.inHandle)) sides.push({ anchor, side: 'in' });
    if (!near(anchor, r, p.outHandle, r.outHandle)) sides.push({ anchor, side: 'out' });
    return sides;
  });
}

const starts = (counts: readonly number[]) => counts.reduce<number[]>((acc, n, i) => [...acc, acc[i] + n], [0]);

/**
 * Link anchor `a`, numbered over `paths` with `counts`, as a global index, given each item's `offsets`;
 * undefined for every anchor of a link naming a path that is not one of the items. `seen`, when given,
 * collects the place in `paths` each global index was reached through, in the order they were asked for.
 */
function linkToGlobal(link: PathLink, counts: readonly number[], offsets: readonly number[], seen?: Map<number, number[]>) {
  if (!link.paths.every((p) => Number.isInteger(p) && p >= 0 && p < counts.length)) return () => undefined;
  const local = starts(link.paths.map((p) => counts[p]));
  return (a: number): number | undefined => {
    for (let k = 0; k < link.paths.length; k++) {
      if (!(a >= local[k] && a < local[k + 1])) continue;
      const g = offsets[link.paths[k]] + a - local[k];
      const at = seen?.get(g);
      if (at) at.push(k);
      else seen?.set(g, [k]);
      return g;
    }
    return undefined;
  };
}

/** Global index `g` as an item and its anchor there. */
function itemOf(g: number, offsets: readonly number[]): { item: number; anchor: number } {
  let item = 0;
  while (item + 1 < offsets.length - 1 && g >= offsets[item + 1]) item++;
  return { item, anchor: g - offsets[item] };
}

function projectionsOf(
  constraints: readonly PathConstraint[],
  origins: readonly number[],
  offsets: readonly number[],
  ownCount: number,
  links: readonly PathLink[],
): UnsatisfiedConstraintsOptions['projections'] {
  return constraints.map((c, i) => {
    const link = links[origins[i] - ownCount];
    if (!link?.projections) return undefined;
    const maps = new Map<number, ConstraintProjection>();
    for (const a of constraintAnchors(c)) {
      if (a < 0 || a >= offsets[offsets.length - 1]) continue;
      const map = link.projections[link.paths.indexOf(itemOf(a, offsets).item)];
      if (map) maps.set(a, map);
    }
    return maps;
  });
}

/**
 * An edit of constrained paths, finished so their constraints and the links
 * between them hold, as one solve over every anchor: the anchors and handles
 * the edit moved are held, and so are the anchors of a path it left alone
 * (`after === before`), except one held on a segment or on a path that
 * `yields`; `fixed` anchors go
 * back to where they were, and the rest move the least they must. A constraint
 * that did not hold before the edit is left out of the solve, and reported.
 * Each item's own `horizontal` and `vertical` read its own `axisAngle`.
 */
export function constrainPathsEdit(items: readonly PathsEditItem[], links: readonly PathLink[] = []): ConstrainedPathsEdit {
  const was = items.map((it) => pathAnchorPoints(it.before));
  const now = items.map((it) => pathAnchorPoints(it.after));
  const wasStart = starts(was.map((p) => p.length));
  const nowStart = starts(now.map((p) => p.length));
  const wasAnchor = items.flatMap((it, i) => {
    const map = it.origins
      ? anchorsBefore(it.before, it.after, it.origins)
      : now[i].map((_, j) => (now[i].length === was[i].length ? j : undefined));
    return map.map((old) => (old === undefined ? undefined : wasStart[i] + old));
  });

  // Every constraint numbered over all the anchors before the edit, the items' own first.
  const all: PathConstraint[] = [];
  const angles: (number | undefined)[] = [];
  // One naming an anchor its own path lacks stays out of the solve, and comes back as it was, failing.
  const misfit = new Map<number, { item: number; c: PathConstraint }>();
  items.forEach((it, i) => {
    for (const c of it.constraints) {
      const mapped = constraintFits(c, was[i].length) && mapConstraintAnchors(c, (a) => wasStart[i] + a);
      if (!mapped) misfit.set(all.length, { item: i, c });
      all.push(mapped || { kind: 'fixed', anchor: -1 });
      angles.push(it.axisAngle);
    }
  });
  const ownCount = all.length;
  // Where in its `paths` each link reached an anchor, so a path it lists twice keeps each anchor's place.
  const reached = links.map(() => new Map<number, number[]>());
  links.forEach((link, l) => {
    all.push(mapConstraintAnchors(link.constraint, linkToGlobal(link, was.map((p) => p.length), wasStart, reached[l]))
      ?? { kind: 'fixed', anchor: -1 });
    angles.push(0);
  });

  const wasAll = was.flat();
  const nowAll = now.flat();
  const wasFrom = items.flatMap((it, i) => was[i].map(() => it.before.origin));
  const broken = new Set(unsatisfiedConstraints(wasAll, all, { axisAngles: angles, projections: projectionsOf(all, all.map((_, i) => i), wasStart, ownCount, links), float32: true, storedFrom: wasFrom }));
  // An `onPath` whose segment the edit split or broke has no segment left to hold its anchor on;
  // one whose subpath the edit turned round reads its segment the way the path now runs it.
  const segmentAt = (ga: number, gb: number) => {
    const [a, b] = [itemOf(ga, nowStart), itemOf(gb, nowStart)];
    return a.item === b.item ? segmentBetween(items[a.item].after, a.anchor, b.anchor) : null;
  };
  const remapped = remapConstraintsJoining(all, wasAnchor, (a, b) => segmentAt(a, b) !== null);
  const turned = items.flatMap((it, i) => anchorsTurned(it, now[i].length));
  const oriented = remapped.constraints.map((c): PathConstraint | null => {
    if (c.kind !== 'onPath') return c;
    const [a, b] = turned[c.segment[0]] && turned[c.segment[1]] ? [c.segment[1], c.segment[0]] : c.segment;
    const run = segmentAt(a, b);
    const base = nowStart[itemOf(a, nowStart).item];
    return run && { ...c, segment: [run[0] + base, run[1] + base] };
  });
  const kept = oriented.filter((c): c is PathConstraint => c !== null);
  const from = remapped.from.filter((_, i) => oriented[i] !== null);
  const skip = from.flatMap((old, i) => (broken.has(old) ? [i] : []));
  const reference = wasAnchor.map((old) => (old === undefined ? undefined : wasAll[old]));
  // A path the edit left alone gives way only when the edited ones cannot, but an anchor held
  // on a segment still follows the segment.
  const sliding = new Set(kept.flatMap((c, i) => (c.kind === 'onPath' && !skip.includes(i) ? [c.anchor] : [])));
  const isStill = (i: number) => {
    const { item } = itemOf(i, nowStart);
    const it = items[item];
    return items.length > 1 && it.before === it.after && !it.yields && !sliding.has(i);
  };
  const nowFrom = items.flatMap((it, i) => now[i].map(() => it.after.origin));
  const referenceFrom = wasAnchor.map((old) => (old === undefined ? undefined : wasFrom[old]));
  // An anchor the edit kept still carries the rounding its path stored into it before.
  const keptFrom = nowFrom.map((o, i) => (wasAnchor[i] === undefined ? o : referenceFrom[i]));
  const held = nowAll.flatMap((p, i) => {
    const r = reference[i];
    return !r || r.x !== p.x || r.y !== p.y ? [i] : [];
  });
  const solved = solveConstraints(nowAll, kept, {
    held,
    locked: new Set(nowAll.flatMap((_, i) => (items[itemOf(i, nowStart).item].locked ? [i] : []))),
    still: nowAll.flatMap((_, i) => (isStill(i) ? [i] : [])),
    heldHandles: handlesMoved(nowAll, reference, nowFrom, referenceFrom),
    reference,
    skip,
    axisAngles: from.map((old) => angles[old]),
    projections: projectionsOf(kept, from, nowStart, ownCount, links),
    float32: true,
    storedFrom: keptFrom,
  });
  const failing = new Set(solved.unsatisfied);

  const outItems: ConstrainedPathsEdit['items'] = items.map((it, i) => ({
    path: withAnchorPoints(it.after, now[i], solved.points.slice(nowStart[i], nowStart[i + 1])),
    constraints: [],
    unsatisfied: [],
  }));
  const outLinks: ConstrainedPathsEdit['links'] = links.map(() => ({ constraint: null, satisfied: false }));
  const keptAt = new Map(from.map((old, k) => [old, k]));
  all.forEach((_, old) => {
    const bad = misfit.get(old);
    if (bad) {
      const out = outItems[bad.item];
      out.unsatisfied.push(out.constraints.length);
      out.constraints.push(bad.c);
      return;
    }
    const k = keptAt.get(old);
    if (k === undefined) return;
    const c = kept[k];
    if (old < ownCount) {
      const { item } = itemOf(constraintFirstAnchor(all[old]), wasStart);
      const out = outItems[item];
      if (failing.has(k)) out.unsatisfied.push(out.constraints.length);
      out.constraints.push(mapConstraintAnchors(c, (g) => g - nowStart[item])!);
      return;
    }
    const toLocal = linkToLocal(links[old - ownCount], now.map((p) => p.length), nowStart, wasAnchor, reached[old - ownCount]);
    outLinks[old - ownCount] = { constraint: mapConstraintAnchors(c, toLocal), satisfied: !failing.has(k) };
  });
  return { items: outItems, links: outLinks, converged: solved.converged };
}

/**
 * Global anchor `g` after the edit numbered over `link.paths` again, at the place in them `reached` says
 * it was reached through before the edit, or else its item's first place there.
 */
function linkToLocal(
  link: PathLink,
  counts: readonly number[],
  offsets: readonly number[],
  wasAnchor: readonly (number | undefined)[],
  reached: ReadonlyMap<number, number[]>,
) {
  const local = starts(link.paths.map((p) => counts[p]));
  return (g: number): number | undefined => {
    const { item, anchor } = itemOf(g, offsets);
    const was = wasAnchor[g];
    const at = was === undefined ? undefined : reached.get(was)?.shift();
    const k = at !== undefined && link.paths[at] === item ? at : link.paths.indexOf(item);
    return k < 0 ? undefined : local[k] + anchor;
  };
}

/** For each anchor of `it.after`, whether its subpath now runs the other way through it. */
function anchorsTurned(it: PathsEditItem, count: number): boolean[] {
  const { origins } = it;
  if (!origins) return Array<boolean>(count).fill(false);
  return anchorPointIndices(it.after).map((point) => origins[point]?.reversed === true);
}

function constraintFirstAnchor(c: PathConstraint): number {
  switch (c.kind) {
    case 'fixed':
    case 'tangent':
    case 'onPath': return c.anchor;
    case 'horizontal':
    case 'vertical':
    case 'length': return c.segment[0];
    case 'coincident': return c.anchors[0];
    default: return c.segments[0][0];
  }
}

/**
 * An edit of a constrained path, `before` → `after`, finished so its
 * constraints hold: the anchors and handles the edit moved are held, `fixed`
 * anchors go back to where they were, and the rest move the least they must.
 * A constraint that did not hold before the edit conflicts with the others
 * and is left out of the solve rather than allowed to pull them out of true;
 * `unsatisfied` reports it.
 */
export function constrainPathEdit(
  before: PolygonPath,
  after: PolygonPath,
  constraints: readonly PathConstraint[],
  opts: ConstrainPathEditOptions = {},
): ConstrainedPathEdit {
  const done = constrainPathsEdit([{ before, after, constraints, ...opts }]);
  const [item] = done.items;
  return { path: item.path, constraints: item.constraints, converged: done.converged, unsatisfied: item.unsatisfied };
}
