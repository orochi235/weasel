/**
 * Finishing an edit of constrained paths so their constraints hold: one path
 * on its own, or several solved together when links — constraints naming
 * anchors of more than one — tie them.
 */

import type { PolygonPath } from '../path';
import type { PointOrigin } from '../paths/anchorOrigins';
import { unsatisfiedConstraints } from './check';
import { anchorsBefore, nextAnchorsOver, pathAnchorPoints, withAnchorPoints } from './pathConstraints';
import { orientedMaps, orientOnPath } from './orient';
import { anchorsTurned, remapThrough } from './remap';
import { FLOAT32_EPSILON, type ConstraintPoint, type HandleRef } from './points';
import type { ConstraintProjection, ConstraintProjections } from './projection';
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
  /**
   * `constraints` is a new list for the path rather than the one `before` was kept true to: every one of
   * them has to hold after the edit, whether or not it held before.
   */
  replaces?: boolean;
  /** For a path the edit left alone: its anchors give way as freely as any the edit did not move, rather than only when the edited paths cannot. */
  yields?: boolean;
  /** The path must stay at its after geometry, as it does in a whole-node transform or when locked. */
  locked?: boolean;
}

/**
 * A constraint across paths. Its anchors are numbered over the anchors of
 * `paths` — indices into the items — one after another in that order: with
 * `paths: [2, 0]` and a 5-anchor item 2, anchor 6 is item 0's anchor 1. Its
 * directions, lengths, and angles are the reference frame's, which is the
 * world with no `projections`.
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
  /** Whether every constraint that held before the edit holds after it, and every one of a list it `replaces`. */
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

/** Where link anchor `a`, numbered over `link.paths` with `counts` anchors each, sits: its place in `paths`, and
 *  its anchor there. Undefined for every anchor of a link naming a path that is not one of the items. */
function linkAnchorAt(link: PathLink, counts: readonly number[], a: number): { place: number; anchor: number } | undefined {
  if (!link.paths.every((p) => Number.isInteger(p) && p >= 0 && p < counts.length)) return undefined;
  const local = starts(link.paths.map((p) => counts[p]));
  const place = link.paths.findIndex((_, k) => a >= local[k] && a < local[k + 1]);
  return place < 0 ? undefined : { place, anchor: a - local[place] };
}

/** Global index `g` as an item and its anchor there. */
function itemOf(g: number, offsets: readonly number[]): { item: number; anchor: number } {
  let item = 0;
  while (item + 1 < offsets.length - 1 && g >= offsets[item + 1]) item++;
  return { item, anchor: g - offsets[item] };
}

/** Every constraint of `items` and `links`, numbered over all the anchors before the edit: the items' own first. */
function numbered(items: readonly PathsEditItem[], links: readonly PathLink[], counts: readonly number[], offsets: readonly number[]) {
  const all: PathConstraint[] = [];
  const angles: (number | undefined)[] = [];
  // One naming an anchor its own path lacks stays out of the solve, and comes back as it was, failing.
  const misfit = new Map<number, { item: number; c: PathConstraint }>();
  const replaced = new Set<number>();
  items.forEach((it, i) => {
    for (const c of it.constraints) {
      const mapped = constraintFits(c, counts[i]) && mapConstraintAnchors(c, (a) => offsets[i] + a);
      if (!mapped) misfit.set(all.length, { item: i, c });
      if (it.replaces) replaced.add(all.length);
      all.push(mapped || { kind: 'fixed', anchor: -1 });
      angles.push(it.axisAngle);
    }
  });
  const ownCount = all.length;
  // For each link, the place in its `paths` each anchor it names was reached through: a path it lists twice has two.
  const places = links.map((link) => constraintAnchors(link.constraint).map((a) => linkAnchorAt(link, counts, a)?.place ?? -1));
  links.forEach((link) => {
    all.push(mapConstraintAnchors(link.constraint, (a) => {
      const at = linkAnchorAt(link, counts, a);
      return at && offsets[link.paths[at.place]] + at.anchor;
    }) ?? { kind: 'fixed', anchor: -1 });
    angles.push(0);
  });
  return { all, angles, misfit, replaced, ownCount, places };
}

/**
 * An edit of constrained paths, finished so their constraints and the links
 * between them hold, as one solve over every anchor: the anchors and handles
 * the edit moved are held, and so are the anchors of a path it left alone
 * (`after === before`), except one held on a segment or on a path that
 * `yields`; `fixed` anchors go
 * back to where they were, and the rest move the least they must. A constraint
 * that did not hold before the edit is left out of the solve, and reported,
 * unless its path's list is one the edit `replaces`.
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

  const { all, angles, misfit, replaced, ownCount, places } = numbered(items, links, was.map((p) => p.length), wasStart);
  /** The maps constraint `i` of `all` reads its anchors through, those at `slots` of the ones it named, when given. */
  const mapsOf = (i: number, slots?: readonly number[]): ConstraintProjections | undefined => {
    const l = i - ownCount;
    const maps = links[l]?.projections;
    return maps && (slots ? slots.map((slot) => places[l][slot]) : places[l]).map((place) => maps[place]);
  };

  const wasAll = was.flat();
  const nowAll = now.flat();
  const wasFrom = items.flatMap((it, i) => was[i].map(() => it.before.origin));
  const nextBefore = nextAnchorsOver(items.map((it) => it.before));
  // Before the edit, an `onPath` holds only on a segment the paths drew, measured the way they ran it.
  const oriented = all.map((c) => orientOnPath(c, nextBefore));
  const broken = new Set([
    ...unsatisfiedConstraints(wasAll, oriented.map((o, i) => o?.constraint ?? all[i]), {
      axisAngles: angles, projections: all.map((_, i) => orientedMaps(mapsOf(i), !!oriented[i]?.swapped)), float32: true, storedFrom: wasFrom,
    }),
    ...oriented.flatMap((o, i) => (o || misfit.has(i) ? [] : [i])),
  ].filter((i) => !replaced.has(i)));
  const turned = items.flatMap((it, i) => (it.origins ? anchorsTurned(it.after, it.origins) : now[i].map(() => false)));
  const remapped = remapThrough(all, {
    wasAnchor, turned, nextBefore, nextAfter: nextAnchorsOver(items.map((it) => it.after)),
  });
  const kept = remapped.map((r) => r.constraint);
  const from = remapped.map((r) => r.from);
  const skip = from.flatMap((old, i) => (broken.has(old) ? [i] : []));
  const reference = wasAnchor.map((old, i) => {
    if (old === undefined) return undefined;
    const p = wasAll[old];
    return turned[i] ? { ...p, inHandle: p.outHandle, outHandle: p.inHandle } : p;
  });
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
  const movedOff = nowAll.map((p, i) => {
    const r = reference[i];
    return !r || r.x !== p.x || r.y !== p.y;
  });
  // An anchor the edit left alone still carries the rounding its path stored into it before; any other was stored afresh.
  const storedFrom = nowFrom.map((o, i) => (movedOff[i] ? o : referenceFrom[i]));
  const solved = solveConstraints(nowAll, kept, {
    held: nowAll.flatMap((_, i) => (movedOff[i] ? [i] : [])),
    locked: new Set(nowAll.flatMap((_, i) => (items[itemOf(i, nowStart).item].locked ? [i] : []))),
    still: nowAll.flatMap((_, i) => (isStill(i) ? [i] : [])),
    heldHandles: handlesMoved(nowAll, reference, nowFrom, referenceFrom),
    reference,
    skip,
    axisAngles: from.map((old) => angles[old]),
    projections: remapped.map((r) => mapsOf(r.from, r.slots)),
    float32: true,
    storedFrom,
    referenceFrom,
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
      const { item } = itemOf(constraintAnchors(all[old])[0], wasStart);
      const out = outItems[item];
      if (failing.has(k)) out.unsatisfied.push(out.constraints.length);
      out.constraints.push(mapConstraintAnchors(c, (g) => g - nowStart[item])!);
      return;
    }
    const link = links[old - ownCount];
    const local = starts(link.paths.map((p) => now[p].length));
    const placeOf = remapped[k].slots.map((slot) => places[old - ownCount][slot]);
    outLinks[old - ownCount] = {
      constraint: mapConstraintAnchors(c, (g, slot) => local[placeOf[slot]] + g - nowStart[link.paths[placeOf[slot]]]),
      satisfied: !failing.has(k),
    };
  });
  // A replaced list has to hold whole: one of it left out of the solve, as a misfit or one the edit dropped, fails it.
  const lost = [...replaced].some((old) => misfit.has(old) || !keptAt.has(old));
  return { items: outItems, links: outLinks, converged: solved.converged && !lost };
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
