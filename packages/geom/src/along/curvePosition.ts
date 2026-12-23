import { lookupLength } from './arcLookup';
import { segmentArc, tableInternals, type LengthSpan, type LengthTable } from './lengthTable';
import { segmentParam } from './positions';

/**
 * A place on a path that no flattening moves: curve parameter `t` of segment
 * `segment` of run `run`, segments counted from each run's first point, a
 * closed run's closing edge last. Every flattening of the path cuts at the same
 * point for it, whatever its tolerance.
 */
export interface CurvePosition {
  run: number;
  segment: number;
  t: number;
}

/** A stretch of a path between two curve positions, `from` before `to` in pen order. */
export interface CurveSpan {
  from: CurvePosition;
  to: CurvePosition;
}

/** Whether `a` comes before `b`, both in one run, by more than `slack` segments. Unlike a comparison of their lengths
 *  along a flattening, it holds where the curve doubles back by less than the flattening's tolerance. */
export function curveBefore(a: CurvePosition, b: CurvePosition, slack = 0): boolean {
  return b.segment - a.segment + (b.t - a.t) > slack;
}

/** How many segments run `r` of `t` has: its closing edge included when closed, and 0 for an `r` naming no run. */
export function runSegments(t: LengthTable, r: number): number {
  const c = Number.isInteger(r) ? tableInternals(t).cum[r] : undefined;
  return c ? c.length - 1 : 0;
}

/**
 * `span`, pen-order lengths along `t`, as curve positions: where a length falls
 * on a run boundary, `from` starts the later run and `to` ends the earlier one,
 * so neither carries a run of no length. Null when the span is empty.
 */
export function curveSpan(t: LengthTable, span: LengthSpan): CurveSpan | null {
  const from = Math.max(span.from, 0);
  const to = Math.min(span.to, t.total);
  if (!(from < to)) return null;
  const a = curveAtLength(t, from, true);
  const b = curveAtLength(t, to, false);
  return a && b ? { from: a, to: b } : null;
}

/** The pen-order length at curve position `at`: the inverse of {@link curveSpan}. A fractional `run` or `segment`
 *  is floored, and NaN in any field answers NaN. */
export function lengthAtCurve(t: LengthTable, at: CurvePosition): number {
  if (Number.isNaN(at.run) || Number.isNaN(at.segment) || Number.isNaN(at.t)) return NaN;
  const { cum } = tableInternals(t);
  const r = Math.min(Math.max(Math.floor(at.run), 0), t.runs.length - 1);
  if (r < 0) return 0;
  const c = cum[r];
  const segs = c.length - 1;
  if (segs <= 0) return c[0];
  const k = Math.min(Math.max(Math.floor(at.segment), 0), segs - 1);
  const f = Math.min(Math.max(at.t, 0), 1);
  if (f === 1) return c[k + 1];
  const len = c[k + 1] - c[k];
  const arc = f === 0 || !(len > 0) ? null : segmentArc(t, r, k);
  if (!arc) return c[k] + f * len;
  return c[k] + Math.min(lookupLength(arc.coords, t.dim, arc.lookup, f), len);
}

/** The curve position at pen length `s`; `starts` picks the segment leaving a shared point rather than the one arriving. */
function curveAtLength(t: LengthTable, s: number, starts: boolean): CurvePosition | null {
  const { cum } = tableInternals(t);
  for (let r = 0; r < cum.length; r++) {
    const c = cum[r];
    const end = c[c.length - 1];
    if (c.length < 2 || !(end > c[0]) || (starts ? s >= end : s > end)) continue;
    for (let k = 0; k < c.length - 1; k++) {
      const len = c[k + 1] - c[k];
      if (!(len > 0) || (starts ? s >= c[k + 1] : s > c[k + 1])) continue;
      return { run: r, segment: k, t: segmentParam(t, r, k, s, segmentArc(t, r, k)) };
    }
  }
  return null;
}
