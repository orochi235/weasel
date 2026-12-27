import type { EditPart } from '@weasel-js/ui-input';
import { deepEqual } from '@weasel-js/registry';
import { trackedIndex } from './gestureTarget';
import type { ControlPoint, FunctionLayerState } from './functionLayerTypes';

type Points = readonly ControlPoint[];

/** The part of a point list one edit changes, and what a layer's whole list says of it. */
export interface PointsPart extends EditPart<Points, Points> {
  of(points: Points, activeIndex: number | null): Points;
  overlay(whole: Points, part: Points): FunctionLayerState;
  /** `whole`, as the last write made it, is going to the owner, whose next list may answer it. */
  sent?(whole: Points): void;
}

function placePoint(whole: Points, point: ControlPoint | undefined, index: number | null, insert: boolean): FunctionLayerState {
  if (index === null || !point) return { points: whole, activeIndex: null };
  if (!insert && whole[index] === point) return { points: whole, activeIndex: index };
  const points = whole.slice();
  points.splice(index, insert ? 0 : 1, point);
  return { points, activeIndex: index };
}

/** One point, followed by the object last written for it, else by its index while the list keeps its length. */
function follow(index: number) {
  let last: { point: ControlPoint; index: number; count: number } | null = null;
  return {
    set: (point: ControlPoint, at: number, count: number): void => { last = { point, index: at, count }; },
    clear: (): void => { last = null; },
    in: (points: Points): number | null => (last ? trackedIndex(points, last.point, last.index, last.count) : null),
    home: index,
  };
}

/** The point at `index`, gone once the list no longer holds it. */
function movedPoint(from: Points, index: number): PointsPart {
  const at = follow(index);
  at.set(from[index]!, index, from.length);
  // A caller that has yet to write an input back, or declines it, still holds the point as it was pressed.
  const find = (points: Points): number | null => {
    const pressed = points.indexOf(from[index]!);
    return pressed !== -1 ? pressed : at.in(points);
  };
  return {
    of: (points, activeIndex) => [points[activeIndex ?? index]!],
    overlay: (whole, [point]) => placePoint(whole, point, find(whole), false),
    read: (whole) => {
      const i = find(whole);
      return i === null ? undefined : [whole[i]!];
    },
    write: (whole, [point]) => {
      const i = find(whole);
      if (i === null) return whole;
      const next = whole.slice();
      next[i] = point!;
      at.set(point!, i, next.length);
      return next;
    },
  };
}

/** An insertion, or a later move of the inserted point, written into `from` as `to`, with the point at `index`. */
interface Proposal {
  from: Points;
  to: Points;
  index: number;
  point: ControlPoint;
}

/** An accepted insertion: the owner's own object for it, in the list it was last found in. */
interface Accepted {
  point: ControlPoint;
  index: number;
  list: Points;
  /** The owner keeps an object of its own for the point rather than the one it was handed. */
  copies: boolean;
}

/** Where the inserted point sits in a list; or that the owner has yet to take it, or that it can no longer be placed. */
type Whereabouts = { index: number; copies: boolean; answers: boolean } | 'waiting' | 'gone';

const beside = (points: Points, i: number): Points => points.filter((_, j) => j !== i);

/** Whether an owner that copies its points holds in `points` what it held as `was`, or left everything around it. */
function sameWhenCopied(points: Points, was: Accepted): boolean {
  if (points.length !== was.list.length) return false;
  return deepEqual(points[was.index], was.point) || deepEqual(beside(points, was.index), beside(was.list, was.index));
}

/**
 * Finds the inserted point in the owner's list `points`, by its id, by identity, or, for an owner that makes the point
 * its own, by its place: a list of the length proposed is the answer to an open proposal, whatever else the owner did to
 * it. With no proposal open, an owner that copies is followed by content, and any other that swapped the point out has
 * replaced it.
 */
function whereabouts(points: Points, open: Proposal | null, held: Accepted | null): Whereabouts {
  const id = held?.point.id ?? open?.point.id;
  const named = id === undefined ? -1 : points.findIndex((p) => p.id === id);
  if (named !== -1) return { index: named, copies: true, answers: points !== open?.from };
  const taken = open ? points.indexOf(open.point) : -1;
  if (taken !== -1) return { index: taken, copies: false, answers: true };
  const kept = held ? points.indexOf(held.point) : -1;
  if (kept !== -1) return { index: kept, copies: held!.copies, answers: false };
  if (open && points !== open.from && points.length === open.to.length) return { index: open.index, copies: true, answers: true };
  if (held) return held.copies && id === undefined && sameWhenCopied(points, held) ? { index: held.index, copies: true, answers: false } : 'gone';
  return open && points.length > open.from.length ? 'gone' : 'waiting';
}

/**
 * A point added at `index` to a list of `count`: no point at all until the owner takes it, which is what a cancel goes
 * back to. Only an insertion sent to the owner can be taken; until then the point is drawn where it was added, and a
 * cancel removes nothing. Once taken, it is the owner's object that is followed, and a list no longer holding it ends the
 * edit: the owner removed it, or replaced it with a point it cannot be told apart from. So does a list that grew with no
 * telling where the point went. The owner's list is left alone either way.
 */
function addedPoint(index: number, count: number): PointsPart {
  let written: Proposal | null = null;
  let open: Proposal | null = null;
  let held: Accepted | null = null;
  const find = (points: Points): Whereabouts => whereabouts(points, open, held);
  const home = (points: Points): number => Math.min(index, points.length);
  return {
    of: (points, activeIndex) => (activeIndex !== null ? [points[activeIndex]!] : points.length > count ? [points[index]!] : []),
    overlay: (whole, [point]) => {
      const at = find(whole);
      if (at === 'gone') return { points: whole, activeIndex: null };
      return at === 'waiting' ? placePoint(whole, point, home(whole), true) : placePoint(whole, point, at.index, false);
    },
    read: (whole) => {
      const at = find(whole);
      if (at === 'gone') return undefined;
      if (at === 'waiting') return [];
      const point = whole[at.index]!;
      held = { point, index: at.index, list: whole, copies: at.copies };
      if (at.answers) open = null;
      return [point];
    },
    write: (whole, [point]) => {
      const at = find(whole);
      if (!point) {
        open = held = null;
        return typeof at === 'string' ? whole : beside(whole, at.index);
      }
      if (at === 'gone') return whole;
      const to = at === 'waiting' ? home(whole) : at.index;
      const next = whole.slice();
      // The point drawn is the pointer's, which has never heard the id the owner gave it.
      const id = at === 'waiting' ? undefined : whole[to]!.id;
      const placed = id === undefined || point.id !== undefined ? point : { ...point, id };
      next.splice(to, at === 'waiting' ? 0 : 1, placed);
      written = { from: whole, to: next, index: to, point: placed };
      return next;
    },
    sent: (whole) => { if (written?.to === whole) open = written; },
  };
}

/**
 * The part of `from` an edit whose first input is `next` changes: the one point it moved or added, so a caller's change
 * to the others outlives the edit. One that changes more than that, a delete or an undo, is of the whole list.
 */
export function pointsPart(from: Points, next: Points): PointsPart {
  const first = next.findIndex((p, i) => p !== from[i]);
  const added = next.length - from.length;
  if (first !== -1 && (added === 0 || added === 1) && next.slice(first + 1).every((p, i) => p === from[first + 1 - added + i])) {
    return added === 0 ? movedPoint(from, first) : addedPoint(first, from.length);
  }
  return {
    of: (points) => points,
    read: (whole) => whole,
    write: (_, points) => points,
    overlay: (whole) => ({ points: whole, activeIndex: null }),
  };
}
