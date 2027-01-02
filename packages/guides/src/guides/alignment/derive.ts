import { maxOf, minOf, type Path, type FramedRect as Bounds } from '@weasel-js/geom';
import type { Guide } from '../types';
import { coveredBox, isFiniteBox } from './finite';
import type { DeriveAlignmentGuidesOptions } from './types';
import { type PoseDescriptor, rectFromPlane, visualBoundsViaDescriptor, AUTO_POSE_DESCRIPTOR } from '@weasel-js/core';

/** How far apart, relative to the coordinates that made them, two candidates can be and still be one line: float
 *  noise, and no more, so a scene in small units keeps lines a zoom can tell apart. */
const SAME_LINE = 1e-12;

/** Derive candidate alignment lines from a set of sibling poses plus an
 *  optional page box. Each box contributes up to 3 guides per axis: the two
 *  edges and the center. Coincident offsets (equal up to float noise, at any
 *  scale) collapse to one candidate, whose `span` covers every box that
 *  produced it.
 *  Poses go through `opts.poseDescriptor`, so a rotated sibling advertises
 *  its ink edges rather than its stored box.
 *  The moving selection is measured with its stroke (`drawnBoundsOf`), so
 *  pass each sibling's `drawnAabbOf` box (`siblingBounds` reads them) as its
 *  target for the two to agree.
 *  The lines are in the camera's world: a sibling on a parallax layer needs
 *  `planeOf` to say which plane its pose is in. A box with a coordinate that
 *  is not finite offers no lines. */
export function deriveAlignmentGuides<TPose extends Bounds | Path = Bounds>(
  targets: readonly TPose[],
  opts?: DeriveAlignmentGuidesOptions<TPose>,
): Guide[];
export function deriveAlignmentGuides<TPose>(
  targets: readonly TPose[],
  opts: DeriveAlignmentGuidesOptions<TPose> & { poseDescriptor: PoseDescriptor<TPose> },
): Guide[];
export function deriveAlignmentGuides<TPose>(
  targets: readonly TPose[],
  opts: DeriveAlignmentGuidesOptions<TPose> = {},
): Guide[] {
  const d = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;
  const edges = opts.edges ?? true;
  const centers = opts.centers ?? true;
  const found: Candidate[] = [];
  const add = (axis: 'x' | 'y', offset: number, b: Bounds): void => {
    const min = axis === 'x' ? b.y : b.x;
    const max = min + (axis === 'x' ? b.height : b.width);
    const [at, size] = axis === 'x' ? [b.x, b.width] : [b.y, b.height];
    found.push({ axis, offset, min, max, order: found.length, scale: Math.max(Math.abs(at), Math.abs(at + size)) });
  };

  const emit = (b: Bounds): void => {
    if (!isFiniteBox(b)) return;
    if (edges) {
      add('x', b.x, b);
      add('x', b.x + b.width, b);
      add('y', b.y, b);
      add('y', b.y + b.height, b);
    }
    if (centers) {
      add('x', b.x + b.width / 2, b);
      add('y', b.y + b.height / 2, b);
    }
  };

  targets.forEach((t, i) => {
    const box = visualBoundsViaDescriptor(t, d);
    const plane = opts.planeOf?.(t, i);
    emit(plane ? rectFromPlane(plane, box) : box);
  });
  // The page is read as targets are: the box it covers, a flipped one made positive.
  const page = opts.page ? coveredBox(opts.page) : null;
  if (page) emit(page);

  return [...merged(found, 'x'), ...merged(found, 'y')];
}

/** A line one box offers. `scale` is the size of the coordinates it was computed from, which its float error is
 *  relative to. */
interface Candidate { axis: 'x' | 'y'; offset: number; min: number; max: number; order: number; scale: number }

/** `axis`'s candidates, those that are the lowest offset in their run up to float noise (`SAME_LINE`) merged into one
 *  guide: the first one found names it and places it, and its span covers all of them. In the order they were found. */
function merged(found: readonly Candidate[], axis: 'x' | 'y'): Guide[] {
  const sorted = found.filter((c) => c.axis === axis).sort((a, b) => a.offset - b.offset);
  const runs: Candidate[][] = [];
  for (const c of sorted) {
    const run = runs[runs.length - 1];
    if (run && c.offset - run[0]!.offset <= SAME_LINE * Math.max(run[0]!.scale, c.scale)) run.push(c);
    else runs.push([c]);
  }
  const ids = new Set<string>();
  return runs
    .map((run) => {
      const first = run.reduce((a, b) => (b.order < a.order ? b : a));
      const span = { min: minOf(run, (c) => c.min), max: maxOf(run, (c) => c.max) };
      // Distinct runs can still round to one name.
      const base = `align:${axis}:${first.offset.toFixed(3)}`;
      let id = base;
      for (let n = 2; ids.has(id); n++) id = `${base}~${n}`;
      ids.add(id);
      return { order: first.order, guide: { id, axis, offset: first.offset, span } };
    })
    .sort((a, b) => a.order - b.order)
    .map((r) => r.guide);
}
