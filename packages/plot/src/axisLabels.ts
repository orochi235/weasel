/** Fitting an axis's labels along it: which of them to write so neighbors stand apart, and how far to inset its range
 *  so the labels at either end stay within bounds. Every label is centered on its tick. */
import { lerp } from '@weasel-js/geom';

/** The least room between two written labels. */
export const LABEL_GAP = 8;

/** One label along an axis: where its tick stands, 0 at the range's start and 1 at its end, and how far the label
 *  reaches along the axis. */
export interface AlongLabel {
  at: number;
  extent: number;
}

/** Where a range may run: `from`..`to` bound the range itself, `min`..`max` every label on it. */
export interface AlongBounds {
  from: number;
  to: number;
  min: number;
  max: number;
}

/** The range inside `bounds`, inset so the labels nearest either end stay within `min` and `max` where they can: the
 *  widest it can be, at least 1 long, and never past `from`..`to` unless that is shorter. */
export function insetRange(labels: readonly AlongLabel[], { from, to, min, max }: AlongBounds): { left: number; right: number } {
  if (labels.length === 0 || !(to > from)) return { left: from, right: Math.max(from + 1, to) };
  let first = labels[0]!;
  let last = first;
  for (const l of labels) {
    if (l.at < first.at) first = l;
    if (l.at > last.at) last = l;
  }
  const lo = min + first.extent / 2;
  const hi = max - last.extent / 2;
  let left = from;
  let right = to;
  if (lerp(left, right, first.at) < lo && first.at < 1) left = (lo - right * first.at) / (1 - first.at);
  if (lerp(left, right, last.at) > hi && last.at > 0) right = (hi - left * (1 - last.at)) / last.at;
  // Pulling the far end in moves the near label back out: then both ends are as tight as they can be.
  if (lerp(left, right, first.at) < lo - 1e-9 && last.at > first.at) {
    const span = (hi - lo) / (last.at - first.at);
    left = lo - first.at * span;
    right = left + span;
  }
  left = Math.min(Math.max(from, left), to);
  right = Math.min(Math.max(left, right), to);
  if (right - left < 1) {
    right = Math.min(to, left + 1);
    left = Math.max(from, right - 1);
  }
  return { left, right };
}

/** Whether each of `labels`, centered on its tick along `left`..`right`, lies within `min`..`max`. */
function withinBounds(labels: readonly AlongLabel[], left: number, right: number, { min, max }: AlongBounds): boolean {
  const slack = 1e-6;
  return labels.every((l) => {
    const at = lerp(left, right, l.at);
    return at - l.extent / 2 >= min - slack && at + l.extent / 2 <= max + slack;
  });
}

/** How many times the room they have neighboring labels along `left`..`right` need to stand apart, at worst: at most
 *  1 when every two do. */
export function crowding(labels: readonly AlongLabel[], left: number, right: number): number {
  let worst = 0;
  for (let i = 1; i < labels.length; i++) {
    const a = labels[i - 1]!;
    const b = labels[i]!;
    const need = (a.extent + b.extent) / 2 + LABEL_GAP;
    const has = Math.abs(lerp(left, right, b.at) - lerp(left, right, a.at));
    worst = Math.max(worst, has > 0 ? need / has : Number.POSITIVE_INFINITY);
  }
  return worst;
}

/** Which of `labels` to write, every `stride`th from the first with the least stride that parts them, and the range
 *  inside `bounds` that keeps the written ones at either end within it. With `bounds`, a label no range inside
 *  `from`..`to` keeps within `min`..`max` is not written: where even one cannot be, none is, and the range is
 *  `from`..`to` uninset. With no `bounds`, each label's `at` is where it stands and the range is left as it is,
 *  reported as 0..1. */
export function fitLabels(labels: readonly AlongLabel[], bounds?: AlongBounds): { kept: number[]; left: number; right: number } {
  for (let stride = 1; ; ) {
    const kept: number[] = [];
    for (let i = 0; i < labels.length; i += stride) kept.push(i);
    const written = kept.map((i) => labels[i]!);
    const { left, right } = bounds ? insetRange(written, bounds) : { left: 0, right: 1 };
    const crowded = crowding(written, left, right);
    const inside = bounds === undefined || withinBounds(written, left, right, bounds);
    if ((crowded <= 1 && inside) || kept.length <= 1) {
      return inside || bounds === undefined ? { kept, left, right } : { kept: [], ...insetRange([], bounds) };
    }
    // Spaced evenly, the stride that parts them is about this many times the one tried.
    stride = Math.max(stride + 1, Math.min(labels.length, Math.floor(stride * Math.max(1, crowded))));
  }
}
