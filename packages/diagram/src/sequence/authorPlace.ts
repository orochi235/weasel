/**
 * Where on a sequence a pointer is: which root it is over, and in that root's
 * frame, the lifeline nearest it, the participant index it falls between, and
 * the row slot nearest it. What the authoring actions read a press with.
 */
import type { Vec2, AnyScene } from '@weasel-js/core';
import { collectSequences, placedSequences, type PlacedSequence } from './layer';
import { SLOT_STEP } from './rows';
import { sequenceRootOf } from './trait';
import type { SequenceData, StepPlace } from './types';

/** A root under a pointer: where it is, its data, and the pointer in its frame. */
export interface SequenceHit {
  root: PlacedSequence;
  data: SequenceData;
  local: Vec2;
}

/** The topmost unlocked, shown sequence root whose box holds `world`, or `null`. */
export function sequenceAt(scene: AnyScene, world: Vec2): SequenceHit | null {
  return sequenceUnderPointer(scene, world, false);
}

export function sequenceUnderPointer(scene: AnyScene, world: Vec2, includeLocked: boolean): SequenceHit | null {
  const all = collectSequences(scene, includeLocked);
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
 * The row slot nearest local `y`, among those `keep` passes. Slots either side of a mark stand only `SLOT_STEP`
 * apart; such a cluster shares out the reach of the row it stands in, in order, so each one has a band a pointer can
 * find rather than a sliver.
 */
export function slotNear(root: PlacedSequence, y: number, keep: (place: StepPlace) => boolean = () => true): { y: number; place: StepPlace } | null {
  const slots = root.geometry.slots.filter((s) => keep(s.place)).sort((a, b) => a.y - b.y);
  const i = nearestIndex(slots.map((s) => s.y), y);
  if (i < 0) return null;
  const close = (a: number, b: number) => slots[b]!.y - slots[a]!.y <= SLOT_STEP + 1e-6;
  let lo = i;
  let hi = i;
  while (lo > 0 && close(lo - 1, lo)) lo--;
  while (hi < slots.length - 1 && close(hi, hi + 1)) hi++;
  const tied = slots.slice(lo, hi + 1);
  if (tied.length === 1) return tied[0]!;
  const top = tied[0]!.y;
  const bottom = tied.at(-1)!.y;
  const above = lo > 0 ? slots[lo - 1]!.y : -Infinity;
  const below = hi < slots.length - 1 ? slots[hi + 1]!.y : Infinity;
  if (!Number.isFinite(above) && !Number.isFinite(below)) return slots[i]!;
  const first = Number.isFinite(above) ? (above + top) / 2 : top - (below - bottom) / 2;
  const last = Number.isFinite(below) ? (bottom + below) / 2 : bottom + (top - above) / 2;
  if (y <= first) return tied[0]!;
  if (y >= last) return tied.at(-1)!;
  return tied[Math.ceil((y - first) / (last - first) * tied.length) - 1]!;
}

