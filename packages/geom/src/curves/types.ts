import type { CurvatureSource } from '../paths/curvature';
import type { PolygonPath } from '../path';
import type { SpiroKind } from '../paths/spiro';

/** A point in the shared anchor set. Every representation reads only the
 *  fields it cares about: cubic Bezier reads inHandle/outHandle; NURBS
 *  reads weight; Spiro reads spiroType. Edits to position propagate to
 *  every representation; edits to per-rep fields only affect that rep. */
export interface SharedAnchor {
  x: number;
  y: number;
  /** Cubic Bezier tangent handles in world coords. Default undefined =
   *  smooth (handles auto-derived from neighbors). */
  inHandle?: { x: number; y: number };
  outHandle?: { x: number; y: number };
  /** Positive finite NURBS weight. Default 1. Invalid weights use 1e-3 times the largest valid weight. */
  weight?: number;
  /** What holds at this anchor read as a spiro point. Default `'smooth'`. */
  spiroType?: SpiroKind;
}

/** Which curve representation an anchor set is interpreted through. */
export type CurveRepKind = 'bezierCubic' | 'bezierQuadratic' | 'nurbs' | 'spiro';

/** A user-facing control surfaced by a representation. Rendered uniformly
 *  by the demo's panel sidebar. */
export type Discriminator =
  | { kind: 'slider'; label: string; anchorIndex: number; field: string;
      min: number; max: number; step: number; value: number }
  | { kind: 'enum'; label: string; anchorIndex: number; field: string;
      options: readonly string[]; value: string }
  | { kind: 'handle'; anchorIndex: number; which: 'in' | 'out' };

/** A curve representation. Same anchor set rendered four ways. */
export interface CurveRepresentation {
  kind: CurveRepKind;
  label: string;
  /** Prepare a sampling source from the current anchors, taking the later piece at an interior join. */
  prepare(anchors: SharedAnchor[]): CurvatureSource;
  /** Evaluate the curve at parameter `t ∈ [0, 1]`. */
  evaluate(anchors: SharedAnchor[], t: number): { x: number; y: number };
  /** Convert anchors to a kit PolygonPath for the renderer. */
  toPath(anchors: SharedAnchor[]): PolygonPath;
  /** How many pieces the curve drawn from `anchors` is made of: one per pair of neighbouring anchors
   *  for a curve through them, one per nonempty knot span for NURBS. 0 below 2 anchors. */
  segmentCount(anchors: readonly SharedAnchor[]): number;
  /** Signed local curvature at parameter `t`. Drives the curvature-comb
   *  overlay; positive curls left, negative curls right. */
  curvatureAt(anchors: SharedAnchor[], t: number): number;
  /** Per-rep controls (handle drag enables, weight sliders, type pickers). */
  discriminators(anchors: SharedAnchor[]): Discriminator[];
}
