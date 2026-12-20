import { bendSide, lerp, shiftTrack, trackRun, type RunAlign, type TrackRun, type TrackShape } from '@weasel-js/geom';
import { rowRun } from '../Along/rowRun';

/** One ring: the shape it lies on and the run its swatches read along. */
export interface SwatchRing {
  shape: TrackShape;
  run: TrackRun;
}

/** Which way along `shape`'s own normal is in: toward its center of curvature, or for a shape that does not bend, away
 *  from the side its items stand on, so rows stack down the way a grid's do. */
export function inwardSign(shape: TrackShape, run: TrackRun): 1 | -1 {
  return bendSide(shape) || (run.flipped ? 1 : -1);
}

/**
 * How many rings, their middles `depths` in from `shape`, may be laid with swatches `size` across and `gap` apart.
 * Ring k is laid while the shape shifted in to it and then `clear` more still does not fold, `clear` being the radius
 * at which two neighbors' inner corners just meet (only a pitch when they touch anyway, `gap` 0), and at least a
 * pitch. Ring 0 is always laid; every ring is, before a swatch has been measured.
 */
export function viableRings(shape: TrackShape, sign: 1 | -1, depths: readonly number[], size: number, gap: number): number {
  if (size <= 0) return depths.length;
  const clear = Math.max(size + gap, gap > 0 ? (size * (size + gap)) / (2 * gap) : 0);
  let k = 1;
  while (k < depths.length && shiftTrack(shape, sign * (depths[k]! + clear)) !== null) k++;
  return Math.min(k, depths.length);
}

/** How thick each ring is, palette by palette, `counts[i]` rings for palette i: a swatch across, or its lead's
 *  thickness on its first ring where that is more. */
export function ringThicknesses(counts: readonly number[], leads: readonly number[], size: number): number[] {
  return counts.flatMap((n, i) => Array.from({ length: n }, (_, k) => (k === 0 ? Math.max(size, leads[i] ?? 0) : size)));
}

/** How far in from the first ring each ring's middle lies, rings `thick` across with `gap` between each two. */
export function ringDepths(thick: readonly number[], gap: number): number[] {
  let depth = 0;
  return thick.map((t, k) => (k === 0 ? 0 : (depth += thick[k - 1]! / 2 + gap + t / 2)));
}

/**
 * The rings each of a run of palettes takes, given how many rows each has and how many rings there is room for. Each
 * takes as many as it has rows while room lasts, keeping one for every palette after it; what is left of a palette's
 * rows shares its last ring. Every palette takes at least one.
 */
export function ringPlan(rows: readonly number[], room: number): number[] {
  let left = room;
  return rows.map((n, i) => {
    const later = rows.length - 1 - i;
    const take = Math.max(1, Math.min(n, left - later));
    left -= take;
    return take;
  });
}

/**
 * `ringPlan` for `rows` on `shape`, with room judged on the rings the plan keeps: a palette whose lead ring is thicker
 * than a swatch lies deeper once an earlier palette's rows share a ring, so room is narrowed until the kept rings fit,
 * or every palette is down to one.
 */
export function fittedRingPlan(
  shape: TrackShape, sign: 1 | -1, rows: readonly number[], leads: readonly number[], size: number, gap: number,
): number[] {
  const depthsOf = (counts: readonly number[]) => ringDepths(ringThicknesses(counts, leads, size), gap);
  let room = viableRings(shape, sign, depthsOf(rows), size, gap);
  for (;;) {
    const kept = ringPlan(rows, room);
    const laid = kept.reduce((a, b) => a + b, 0);
    const viable = viableRings(shape, sign, depthsOf(kept), size, gap);
    if (viable >= laid || laid <= rows.length) return kept;
    room = Math.max(rows.length, Math.min(viable, laid - 1));
  }
}

/** Rings in from `shape`, their middles `depths` in, each laid from the shape's own start, or from its end under `'rtl'`.
 *  Only the first `room` ({@link viableRings}) are laid: one past there, or one that would fold, lies on the last that is. */
export function ringsOf(
  shape: TrackShape, depths: readonly number[], direction: 'ltr' | 'rtl' = 'ltr', room: number = depths.length,
): SwatchRing[] {
  const run = rowRun(shape, direction);
  const sign = inwardSign(shape, run);
  const side = run.flipped ? 'flipped' : 'path';
  const rings: SwatchRing[] = [];
  depths.forEach((depth, k) => {
    const moved = k === 0 ? shape : k < room ? shiftTrack(shape, sign * depth) : null;
    rings.push(moved ? { shape: moved, run: k === 0 ? run : rowRun(moved, direction, { side }) } : rings[k - 1]!);
  });
  return rings;
}

/** The rings palettes of `rows` rows each take on `shape`, and those rings laid. Each palette takes at least one, and
 *  those past where the curve keeps two swatches apart lie on the last ring before it. */
export function layRings(
  shape: TrackShape, rows: readonly number[], leads: readonly number[], size: number, gap: number, direction: 'ltr' | 'rtl',
): { plan: number[]; rings: SwatchRing[] } {
  const sign = inwardSign(shape, trackRun(shape));
  const plan = fittedRingPlan(shape, sign, rows, leads, size, gap);
  const depths = ringDepths(ringThicknesses(plan, leads, size), gap);
  return { plan, rings: ringsOf(shape, depths, direction, viableRings(shape, sign, depths, size, gap)) };
}

/**
 * `rings` with the palettes {@link ringsOf} folds onto one ring laid end to end along it, rather than each across all
 * of it: ring k's palette takes a stretch `lengths[k]` long, `between` from the next, the whole placed by `align`. On a
 * ring too short for them all, each takes `least`, a swatch's room, or its own length if less, and a share of what is
 * left by how much longer it is; the space between them narrows first where it would leave one less than that. A length
 * not yet measured is 0.
 */
export function shareFoldedRings(
  rings: readonly SwatchRing[], lengths: readonly number[], align: RunAlign, between: number, least = 0,
): SwatchRing[] {
  const out: SwatchRing[] = [];
  for (let k = 0; k < rings.length;) {
    let m = k + 1;
    while (m < rings.length && rings[m] === rings[k]) m++;
    out.push(...(m - k > 1 ? splitRing(rings[k]!, rings.slice(k, m).map((_, i) => lengths[k + i] ?? 0), align, between, least) : [rings[k]!]));
    k = m;
  }
  return out;
}

const sum = (of: readonly number[]): number => of.reduce((a, b) => a + b, 0);

/** How `room` px are shared among palettes `lengths` long, as {@link shareFoldedRings} says: the stretch each takes, and
 *  the gap between each two. */
function shareRoom(room: number, lengths: readonly number[], between: number, least: number): { stretches: number[]; gap: number } {
  const gaps = lengths.length - 1;
  if (sum(lengths) + between * gaps <= room) return { stretches: [...lengths], gap: between };
  const floors = lengths.map((length) => Math.min(length, least));
  const floor = sum(floors);
  if (floor >= room) return { stretches: floors.map((f) => (f * room) / floor), gap: 0 };
  const gap = Math.min(between, (room - floor) / gaps);
  const share = (room - gap * gaps - floor) / (sum(lengths) - floor || 1);
  return { stretches: lengths.map((length, i) => lerp(floors[i]!, length, share)), gap };
}

/** `ring` cut into one stretch per length, as {@link shareFoldedRings} lays them. */
function splitRing(ring: SwatchRing, lengths: readonly number[], align: RunAlign, between: number, least: number): SwatchRing[] {
  const { run } = ring;
  const room = run.length;
  if (room <= 0 || sum(lengths) <= 0) return lengths.map(() => ring);
  const { stretches, gap } = shareRoom(room, lengths, between, least);
  const total = sum(stretches) + gap * (lengths.length - 1);
  let at = align === 'start' ? 0 : align === 'end' ? room - total : (room - total) / 2;
  const side = run.flipped ? 'flipped' : 'path';
  return stretches.map((stretch) => {
    const [a, b] = [run.toShape(at / room), run.toShape((at + stretch) / room)];
    at += stretch + gap;
    return { shape: ring.shape, run: trackRun(ring.shape, Math.min(a, b), Math.max(a, b), { side, direction: run.direction }) };
  });
}
