/**
 * Where on a sequence a pointer is: which root it is over, and in that root's
 * frame, the lifeline nearest it, the participant index it falls between, and
 * the row slot nearest it. What the authoring actions read a press with.
 */
import type { AnyScene } from '@weasel-js/core';
import { minOf, type Point as Vec2 } from '@weasel-js/geom';
import { samePlace } from './edit';
import { placedSequences, sequenceLocked, shownSequences, type PlacedSequence } from './layer';
import type { SeqSlot } from './layout';
import { SLOT_STEP } from './rows';
import { sequenceRootOf } from './trait';
import type { SequenceData, StepPlace } from './types';

/** A root under a pointer: where it is, its data, and the pointer in its frame. */
export interface SequenceHit {
  root: PlacedSequence;
  data: SequenceData;
  local: Vec2;
}

/** The topmost shown sequence root whose box holds `world`, or `null` for none or one a lock holds: it covers those behind it. */
export function sequenceAt(scene: AnyScene, world: Vec2): SequenceHit | null {
  const hit = sequenceUnder(scene, world);
  return hit === null || sequenceLocked(scene, hit.root.id) ? null : hit;
}

/** The topmost shown sequence root whose box holds `world`, locked or not, or `null`. */
export function sequenceUnder(scene: AnyScene, world: Vec2): SequenceHit | null {
  const all = shownSequences(scene);
  for (let i = all.length - 1; i >= 0; i--) {
    const root = all[i]!;
    const local = root.toLocal(world);
    if (local === null || local.x < 0 || local.y < 0 || local.x > root.pose.width || local.y > root.pose.height) continue;
    const held = sequenceRootOf(scene.get(root.id as never)!);
    if (held !== null) return { root, data: held.sequence, local };
  }
  return null;
}

/** The hit for root `id` with the pointer at `world`, wherever the pointer is. */
export function sequenceHitOf(scene: AnyScene, id: string, world: Vec2): SequenceHit | null {
  const root = placedSequences(scene).find((p) => p.id === id);
  const node = root === undefined ? undefined : scene.get(id as never);
  const held = node === undefined ? null : sequenceRootOf(node);
  if (root === undefined || held === null) return null;
  const local = root.toLocal(world);
  return local === null ? null : { root, data: held.sequence, local };
}

/** The index of the item of `xs` nearest `x`, or `-1` for none. */
export function nearestIndex(xs: readonly number[], x: number): number {
  return xs.reduce((best, v, i) => (best < 0 || Math.abs(v - x) < Math.abs(xs[best]! - x) ? i : best), -1);
}

/** The lifeline nearest local `x`, or `null` in a sequence with none. */
export function columnNear(root: PlacedSequence, x: number): { id: string; x: number; index: number } | null {
  const i = nearestIndex(root.geometry.columns.map((c) => c.x), x);
  return i < 0 ? null : { ...root.geometry.columns[i]!, index: i };
}

/** The participant index a new lifeline at local `x` takes: after every lifeline left of it. */
export const columnIndexAt = (root: PlacedSequence, x: number): number => root.geometry.columns.filter((c) => c.x < x).length;

/**
 * Where each of `slots`, in order down the sequence, gives way to the next. Slots either side of a mark stand only
 * `SLOT_STEP` apart; such a cluster shares out the reach of the row it stands in, in order, so each one has a band a
 * pointer can find rather than a sliver. One with no slot above or below it shares out all of `root` under its heads.
 */
function slotCuts(root: PlacedSequence, slots: readonly SeqSlot[]): number[] {
  const cuts: number[] = [];
  for (let lo = 0, hi = 0; lo < slots.length; lo = ++hi) {
    while (hi + 1 < slots.length && slots[hi + 1]!.y - slots[hi]!.y <= SLOT_STEP + 1e-6) hi++;
    const top = slots[lo]!.y;
    const bottom = slots[hi]!.y;
    const next = hi + 1 < slots.length ? (bottom + slots[hi + 1]!.y) / 2 : undefined;
    const alone = lo === 0 && next === undefined;
    // The heads at the top share the least foot; a created head's is lower.
    const above = lo > 0 ? (slots[lo - 1]!.y + top) / 2 : alone ? minOf([bottom, ...root.geometry.heads.map((h) => h.box.y + h.box.height)]) : undefined;
    const below = alone ? root.pose.height : next;
    const first = above ?? top - ((below ?? bottom) - bottom);
    const last = below ?? bottom + (top - (above ?? top));
    const n = hi - lo + 1;
    for (let k = 1; k < n; k++) cuts.push(first + (last - first) * k / n);
    if (next !== undefined) cuts.push(next);
  }
  return cuts;
}

const slotsOf = (root: PlacedSequence, keep: (place: StepPlace) => boolean): SeqSlot[] =>
  root.geometry.slots.filter((s) => keep(s.place)).sort((a, b) => a.y - b.y);

/** The row slot nearest local `y`, among those `keep` passes: the one whose band holds it, its lower edge included. */
export function slotNear(root: PlacedSequence, y: number, keep: (place: StepPlace) => boolean = () => true): SeqSlot | null {
  const slots = slotsOf(root, keep);
  const i = slotCuts(root, slots).findIndex((cut) => y <= cut);
  return slots[i < 0 ? slots.length - 1 : i] ?? null;
}

/**
 * Local `y` brought into the band {@link slotNear} answers the slot at `place` in, a little inside its edges, or `null`
 * where `keep` passes no such slot.
 */
export function intoSlot(root: PlacedSequence, place: StepPlace, y: number, keep: (place: StepPlace) => boolean): number | null {
  const slots = slotsOf(root, keep);
  const i = slots.findIndex((s) => samePlace(s.place, place));
  if (i < 0) return null;
  const cuts = slotCuts(root, slots);
  const lo = cuts[i - 1] ?? -Infinity;
  const hi = cuts[i] ?? Infinity;
  const inset = Math.min(SLOT_STEP, (hi - lo) / 4);
  return Math.min(Math.max(y, lo + inset), hi - inset);
}
