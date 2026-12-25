/**
 * Anchors as numbers a person types: the position of the selected anchors,
 * and for a lone anchor its handles' positions, angles and lengths. Reading
 * answers what a field shows; writing sets a value on every selected anchor,
 * or offsets each by an amount.
 */

import { anchorAt, moveHandleTo, translateAnchorBy, type AnchorSet } from './anchorEdits';
import type { PenAnchor } from './anchors';
import { DEG_TO_RAD, RAD_TO_DEG } from '../angle';
import { lerp } from '../scalar';
import { moveHandlesSymmetric, translateEachSymmetric, type AnchorSymmetry } from './anchorSymmetry';

/** One number of an anchor. Handle angles are degrees counterclockwise from
 *  +x as drawn, where y grows downward; lengths and positions are in the
 *  set's own units. */
export type AnchorField =
  | 'x' | 'y'
  | 'inX' | 'inY' | 'inAngle' | 'inLength'
  | 'outX' | 'outY' | 'outAngle' | 'outLength';

/** Every {@link AnchorField}, in the order a panel lists them. */
export const ANCHOR_FIELDS: readonly AnchorField[] = [
  'x', 'y', 'inX', 'inY', 'inAngle', 'inLength', 'outX', 'outY', 'outAngle', 'outLength',
];

/** What a typed field asks for: a value for every anchor, or an amount added to each one's own. Exactly one of
 *  the two: an entry naming both is refused at compile time. */
export type NumberEntry = { to: number; by?: never } | { by: number; to?: never };

/**
 * What each field shows for the anchors at `flatIndexes`: a number where
 * they agree, `null` where they differ, and no key for a field that does not
 * apply. Position applies to any selection; handle fields only to a single
 * anchor, and only for a handle it has.
 */
export type AnchorFieldValues = Partial<Record<AnchorField, number | null>>;

/** Differences below this read as agreement, so float noise does not show as mixed. */
const SAME = 1e-6;

/** The fields for the anchors at `flatIndexes`; `{}` when none of them exists. */
export function readAnchorFields(set: AnchorSet, flatIndexes: Iterable<number>): AnchorFieldValues {
  const anchors = [...new Set(flatIndexes)].flatMap((flat) => anchorAt(set, flat) ?? []);
  if (anchors.length === 0) return {};
  const out: AnchorFieldValues = { x: agreed(anchors.map((a) => a.x)), y: agreed(anchors.map((a) => a.y)) };
  if (anchors.length !== 1) return out;
  const [a] = anchors;
  for (const side of ['in', 'out'] as const) {
    const h = handleOf(a, side);
    if (!h) continue;
    out[`${side}X`] = h.x;
    out[`${side}Y`] = h.y;
    out[`${side}Angle`] = angleOf(a, h);
    out[`${side}Length`] = Math.hypot(h.x - a.x, h.y - a.y);
  }
  return out;
}

/**
 * Write `entry` into `field` of every anchor at `flatIndexes`. Moving an
 * anchor carries its handles. A handle field moves the handle as a drag to
 * the typed spot would (`moveHandleTo`): on a smooth anchor the opposite
 * handle mirrors it, taking its turn and its length, and on a corner it stays
 * where it is. An anchor without that handle is skipped. An angle keeps the
 * handle's length, and a length keeps its angle. Under `syms` each anchor's
 * and handle's images move with it, as `translateEachSymmetric` and
 * `moveHandlesSymmetric` move them. Returns whether anything moved.
 */
export function writeAnchorField(
  set: AnchorSet,
  flatIndexes: Iterable<number>,
  field: AnchorField,
  entry: NumberEntry,
  syms: readonly AnchorSymmetry[] = [],
): boolean {
  if (!Number.isFinite(entry.to !== undefined ? entry.to : entry.by)) return false;
  if (field === 'x' || field === 'y') {
    // An anchor already at the value stays in `deltas` with a zero move, so no image overrides it.
    const deltas = new Map<number, Point>();
    for (const flat of new Set(flatIndexes)) {
      const a = anchorAt(set, flat);
      if (!a) continue;
      const by = apply(a[field], entry) - a[field];
      deltas.set(flat, field === 'x' ? { x: by, y: 0 } : { x: 0, y: by });
    }
    if (syms.length > 0) return translateEachSymmetric(set, deltas, syms);
    let moved = false;
    for (const [flat, d] of deltas) if (d.x !== 0 || d.y !== 0) moved = translateAnchorBy(set, flat, d.x, d.y) || moved;
    return moved;
  }
  const side = field.startsWith('in') ? 'in' : 'out';
  const targets = new Map<number, Point>();
  for (const flat of new Set(flatIndexes)) {
    const a = anchorAt(set, flat);
    if (!a) continue;
    const h = handleOf(a, side);
    if (!h) continue;
    const to = handleTarget(a, h, field.slice(side.length) as 'X' | 'Y' | 'Angle' | 'Length', entry);
    // Under symmetries a handle already at the value still goes in, so no image overrides it.
    if (syms.length > 0 || to.x !== h.x || to.y !== h.y) targets.set(flat, to);
  }
  if (syms.length > 0) {
    // One pass, so a selected handle goes where it was sent whichever anchor's images are written first.
    return moveHandlesSymmetric(set, [...targets].map(([flat, to]) => ({ flat, side, ...to })), false, syms);
  }
  for (const [flat, to] of targets) moveHandleTo(set, flat, side, to.x, to.y, false);
  return targets.size > 0;
}

type Point = { x: number; y: number };

function handleOf(a: PenAnchor, side: 'in' | 'out'): Point | undefined {
  return side === 'in' ? a.inHandle : a.outHandle;
}

function handleTarget(a: PenAnchor, h: Point, part: 'X' | 'Y' | 'Angle' | 'Length', entry: NumberEntry): Point {
  if (part === 'X') return { x: apply(h.x, entry), y: h.y };
  if (part === 'Y') return { x: h.x, y: apply(h.y, entry) };
  const length = Math.hypot(h.x - a.x, h.y - a.y);
  if (part === 'Length') {
    const nextLength = Math.max(0, apply(length, entry));
    if (nextLength === length) return h;
    // Scaling the handle keeps its direction exactly, where a round trip through its angle would not.
    if (length > 0) return { x: lerp(a.x, h.x, nextLength / length), y: lerp(a.y, h.y, nextLength / length) };
  }
  const angle = angleOf(a, h);
  const nextAngle = part === 'Angle' ? apply(angle, entry) : angle;
  if (part === 'Angle' && nextAngle === angle) return h;
  const nextLength = part === 'Length' ? Math.max(0, apply(length, entry)) : length;
  const rad = nextAngle * DEG_TO_RAD;
  return { x: a.x + Math.cos(rad) * nextLength, y: a.y - Math.sin(rad) * nextLength };
}

function apply(current: number, entry: NumberEntry): number {
  return entry.to !== undefined ? entry.to : current + entry.by;
}

function angleOf(a: Point, h: Point): number {
  if (h.x === a.x && h.y === a.y) return 0;
  return Math.atan2(a.y - h.y, h.x - a.x) * RAD_TO_DEG;
}

function agreed(values: number[]): number | null {
  const first = values[0];
  return values.every((v) => Math.abs(v - first) < SAME) ? first : null;
}
