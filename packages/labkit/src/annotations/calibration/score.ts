import type { Dims } from '@weasel-js/core';
import { distance, pointSegmentDistance } from '@weasel-js/geom';
import { tryParseColor } from '@weasel-js/paint';
import { drawnVertices } from '../frac';
import { MARK_COLOR, MARK_WIDTH } from '../paint';
import type { Annotation } from '../types';
import type { Box, Exercise, Guide, Pt } from './exercises';

/** Pass at ≤ 2 screen px per geometric error; a freehand stroke passes at a mean ≤ 2 px and a max ≤ 6 px, with no
 *  part of its guide further than 6 px from it. */
export const PASS_PX = 2;
export const FREEHAND_MAX_PX = 6;

export type ScoreStatus = 'pass' | 'fail' | 'missing';

/** How one exercise came out. Errors are in content units and in screen px. */
export interface ExerciseScore {
  id: string;
  status: ScoreStatus;
  markId?: string;
  /** The exercise's headline error: the worst edge or endpoint, a stroke's mean distance, a text label's offset. */
  error?: number;
  errorPx?: number;
  /** How far the stroke, as drawn between its points, gets from its guide at its furthest. */
  max?: number;
  maxPx?: number;
  /** The furthest its guide gets from a stroke: large where the stroke traces only part of it. */
  gap?: number;
  gapPx?: number;
  width?: { expected: number; actual: number; ok: boolean };
  color?: { expected: string; actual: string; ok: boolean };
  reason?: string;
}

/** An error in content units as screen px, for a target drawn at `pxPerUnit` screen px per content unit. */
export function toScreenPx(error: number, pxPerUnit: number): number {
  return error * pxPerUnit;
}

function markBox(m: Annotation, content: Dims): Box {
  return {
    x: m.frac.x * content.width,
    y: m.frac.y * content.height,
    width: m.frac.width * content.width,
    height: m.frac.height * content.height,
  };
}

/** The points a mark is drawn through, as paint draws them: a line or stroke with none stored runs its bounds' diagonal. */
function markPoints(m: Annotation, content: Dims): Pt[] {
  return drawnVertices(m.points ?? [], m.frac).map((p) => ({
    x: p.x * content.width,
    y: p.y * content.height,
  }));
}

/** The worst of the four edges' differences. */
export function boxError(mark: Box, guide: Box): number {
  return Math.max(
    Math.abs(mark.x - guide.x),
    Math.abs(mark.y - guide.y),
    Math.abs(mark.x + mark.width - (guide.x + guide.width)),
    Math.abs(mark.y + mark.height - (guide.y + guide.height)),
  );
}

/** The further endpoint's distance, with the ends paired as given. */
export function segmentError(a: Pt, b: Pt, ga: Pt, gb: Pt): number {
  return Math.max(distance(a, ga), distance(b, gb));
}

/** The distance from `p` to the nearest part of the polyline through `curve`. */
export function distanceToCurve(p: Pt, curve: readonly Pt[]): number {
  if (curve.length === 1) return distance(p, curve[0] as Pt);
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1] as Pt;
    const b = curve[i] as Pt;
    best = Math.min(best, pointSegmentDistance(p.x, p.y, a.x, a.y, b.x, b.y));
  }
  return best;
}

/** Mean and max distance from `points` to the polyline through `curve`: a stroke's to its guide, or a guide's to its stroke. */
export function curveError(
  points: readonly Pt[],
  curve: readonly Pt[],
): { mean: number; max: number } {
  if (points.length === 0 || curve.length === 0) return { mean: Infinity, max: Infinity };
  let sum = 0;
  let max = 0;
  for (const p of points) {
    const d = distanceToCurve(p, curve);
    sum += d;
    max = Math.max(max, d);
  }
  return { mean: sum / points.length, max };
}

/** Content units between the points `drawnMaxError` measures along each drawn segment. Distance to the guide moves at
 *  most one unit per unit along the stroke, so the measured max is within half this of the true one. */
const DRAWN_STEP = 0.25;

/** The furthest any part of the polyline through `stroke`, as paint draws it in straight segments, gets from the
 *  polyline through `curve`: its vertices, and points along each segment between them. */
export function drawnMaxError(stroke: readonly Pt[], curve: readonly Pt[]): number {
  if (stroke.length === 0 || curve.length === 0) return Infinity;
  let max = distanceToCurve(stroke[0] as Pt, curve);
  for (let i = 1; i < stroke.length; i++) {
    const a = stroke[i - 1] as Pt;
    const b = stroke[i] as Pt;
    const steps = Math.max(1, Math.ceil(distance(a, b) / DRAWN_STEP));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      max = Math.max(max, distanceToCurve(p, curve));
    }
  }
  return max;
}

interface Geometry {
  error: number;
  max?: number;
  gap?: number;
  reversed?: boolean;
}

function endsOf(m: Annotation, content: Dims): [Pt, Pt] {
  const pts = markPoints(m, content);
  return [pts[0] as Pt, pts[pts.length - 1] as Pt];
}

function segmentGeometry(
  ex: Exercise,
  guide: Extract<Guide, { kind: 'segment' }>,
  m: Annotation,
  content: Dims,
): Geometry {
  const [a, b] = endsOf(m, content);
  const forward = segmentError(a, b, guide.a, guide.b);
  const backward = segmentError(b, a, guide.a, guide.b);
  if (ex.expect === 'arrow') return { error: forward, reversed: backward < forward };
  return { error: Math.min(forward, backward) };
}

/** The mark's geometric error against the exercise's guide. */
function geometry(ex: Exercise, m: Annotation, content: Dims): Geometry {
  const g = ex.guide;
  if (g.kind === 'segment') return segmentGeometry(ex, g, m, content);
  if (g.kind === 'curve') {
    const pts = markPoints(m, content);
    // The mean is over the recorded points, so PASS_PX keeps its meaning; the max is over the stroke as drawn, so a
    // chord between two points on the guide that cuts across it is caught.
    const { mean } = curveError(pts, g.points);
    return { error: mean, max: drawnMaxError(pts, g.points), gap: curveError(g.points, pts).max };
  }
  const box = markBox(m, content);
  if (ex.expect === 'text') {
    return { error: distance({ x: box.x, y: box.y }, g.box) };
  }
  return { error: boxError(box, g.box) };
}

const center = (b: Box): Pt => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** Whether `p` is in the cell `b`, which holds its top and left edges but not its bottom and right ones, so a point on
 *  an edge two cells share belongs to one of them. */
function inCell(p: Pt, b: Box): boolean {
  return p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
}

/** Whether a mark sits in the exercise's cell: its bounds' center does, or a text label's origin. */
function inArea(ex: Exercise, m: Annotation, content: Dims): boolean {
  const box = markBox(m, content);
  return inCell(ex.expect === 'text' ? box : center(box), ex.area);
}

/** Whether two CSS colors paint the same, compared as 8-bit channels; a spelling no parser reads compares as text. */
function sameColor(a: string, b: string): boolean {
  const pa = tryParseColor(a);
  const pb = tryParseColor(b);
  if (!pa || !pb) return a.trim().toLowerCase() === b.trim().toLowerCase();
  return pa.every((v, i) => Math.round(v * 255) === Math.round((pb[i] as number) * 255));
}

/** Screen px as the results print them. */
export function formatPx(px: number): string {
  return px.toFixed(2);
}

/** Whether `px` is over `limit` as printed, so a verdict never contradicts the number beside it: a read rounds a mark's
 *  position to 4 places, which can put an edge drawn exactly at the limit a few thousandths over it. */
const over = (px: number, limit: number): boolean => Number(formatPx(px)) > limit;

function failure(ex: Exercise, g: Geometry, pxPerUnit: number): string | undefined {
  if (g.reversed) return 'reversed: drawn from B to A';
  const px = toScreenPx(g.error, pxPerUnit);
  if (ex.guide.kind === 'curve') {
    const maxPx = toScreenPx(g.max ?? 0, pxPerUnit);
    if (over(px, PASS_PX)) return `mean ${formatPx(px)} px > ${PASS_PX}`;
    if (over(maxPx, FREEHAND_MAX_PX)) return `max ${formatPx(maxPx)} px > ${FREEHAND_MAX_PX}`;
    const gapPx = toScreenPx(g.gap ?? 0, pxPerUnit);
    if (over(gapPx, FREEHAND_MAX_PX)) {
      return `misses the guide by ${formatPx(gapPx)} px > ${FREEHAND_MAX_PX}`;
    }
    return undefined;
  }
  return over(px, PASS_PX) ? `${formatPx(px)} px > ${PASS_PX}` : undefined;
}

function styleChecks(ex: Exercise, m: Annotation): Pick<ExerciseScore, 'width' | 'color'> {
  const out: Pick<ExerciseScore, 'width' | 'color'> = {};
  if (ex.width !== undefined) {
    const actual = m.width ?? MARK_WIDTH;
    out.width = { expected: ex.width, actual, ok: Math.abs(actual - ex.width) < 1e-6 };
  }
  if (ex.color !== undefined) {
    const actual = m.color ?? MARK_COLOR;
    out.color = { expected: ex.color, actual, ok: sameColor(actual, ex.color) };
  }
  return out;
}

function missing(ex: Exercise, marks: readonly Annotation[], content: Dims): ExerciseScore {
  const other = marks.find((m) => m.kind !== ex.expect && inArea(ex, m, content));
  return {
    id: ex.id,
    status: 'missing',
    ...(other ? { reason: `found a ${other.kind}, expected a ${ex.expect}` } : {}),
  };
}

/** How one mark scores against the exercise. */
function scoreMark(ex: Exercise, m: Annotation, content: Dims, pxPerUnit: number): ExerciseScore {
  const g = geometry(ex, m, content);
  const style = styleChecks(ex, m);
  const reasons = [
    failure(ex, g, pxPerUnit),
    style.width && !style.width.ok
      ? `width ${style.width.actual}, expected ${ex.width}`
      : undefined,
    style.color && !style.color.ok
      ? `color ${style.color.actual}, expected ${ex.color}`
      : undefined,
  ].filter((r): r is string => r !== undefined);
  return {
    id: ex.id,
    status: reasons.length === 0 ? 'pass' : 'fail',
    markId: m.id,
    error: g.error,
    errorPx: toScreenPx(g.error, pxPerUnit),
    ...(g.max !== undefined ? { max: g.max, maxPx: toScreenPx(g.max, pxPerUnit) } : {}),
    ...(g.gap !== undefined ? { gap: g.gap, gapPx: toScreenPx(g.gap, pxPerUnit) } : {}),
    ...style,
    ...(reasons.length > 0 ? { reason: reasons.join('; ') } : {}),
  };
}

/** Whether `a` ranks above `b`: a pass above a failure, then the smaller error. */
function ranksAbove(a: ExerciseScore, b: ExerciseScore): boolean {
  if (a.status !== b.status) return a.status === 'pass';
  return (a.error ?? Infinity) < (b.error ?? Infinity);
}

/** One exercise's score: of the marks of the expected kind in its cell, a passing one if any does, the one that fits
 *  its guide best among those. */
export function scoreExercise(
  ex: Exercise,
  marks: readonly Annotation[],
  content: Dims,
  pxPerUnit: number,
): ExerciseScore {
  let best: ExerciseScore | null = null;
  for (const m of marks) {
    if (m.kind !== ex.expect || !inArea(ex, m, content)) continue;
    const s = scoreMark(ex, m, content, pxPerUnit);
    if (!best || ranksAbove(s, best)) best = s;
  }
  return best ?? missing(ex, marks, content);
}

/** Every exercise's score, in exercise order. */
export function scoreAll(
  exercises: readonly Exercise[],
  marks: readonly Annotation[],
  content: Dims,
  pxPerUnit: number,
): ExerciseScore[] {
  return exercises.map((ex) => scoreExercise(ex, marks, content, pxPerUnit));
}
