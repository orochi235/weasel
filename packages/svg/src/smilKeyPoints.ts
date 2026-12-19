/**
 * An `<animateMotion>`'s `keyPoints` as keys: the path split at each point's distance into stops that its `keyTimes`
 * place, every stop of the path between two of them timed by its distance, and a spline's easing cut at those stops.
 */
import type { ClipKey } from '@weasel-js/animator';
import { curveSpan, lerp, pointAtLength, splitCubicAt, type CubicCoords, type LengthTable } from '@weasel-js/geom';
import { bezierAt, bezierParamAt, bezierPart, type Bezier } from './smilLayout';

type Pt = [number, number];

/** One stop of a motion path: where it is, the handles a curve arrives and leaves it by, and whether it starts a subpath. */
export interface Stop {
  at: Pt;
  in?: Pt;
  out?: Pt;
  /** The pen lifted to reach it, which covers no distance. */
  jump: boolean;
}

/** A motion path measured: its stops, how far along it each is, the table that measured it, and the stop each of the
 *  table's runs starts at. */
export interface MeasuredPath {
  stops: readonly Stop[];
  at: readonly number[];
  table: LengthTable;
  runStarts: readonly number[];
}

/** A stop of a stretch of the path, and how far along the whole path it is. */
interface Piece extends Stop {
  d: number;
}

const plus = (p: Pt, v: Pt): Pt => [p[0] + v[0], p[1] + v[1]];
const minus = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];

/** The segment from stop `a` to stop `b` between curve parameters `t0` and `t1`: its ends, and the handles it leaves
 *  and arrives by where it curves. */
function cut(a: Stop, b: Stop, t0: number, t1: number): { from: Pt; to: Pt; out?: Pt; in?: Pt } {
  if (!a.out && !b.in) {
    const at = (t: number): Pt => [lerp(a.at[0], b.at[0], t), lerp(a.at[1], b.at[1], t)];
    return { from: at(t0), to: at(t1) };
  }
  const c1 = a.out ? plus(a.at, a.out) : a.at;
  const c2 = b.in ? plus(b.at, b.in) : b.at;
  let c: CubicCoords = [...a.at, ...c1, ...c2, ...b.at];
  if (t0 > 0) c = splitCubicAt(...c, t0)[1];
  if (t1 < 1) c = splitCubicAt(...c, (t1 - t0) / (1 - t0))[0];
  const from: Pt = [c[0], c[1]];
  const to: Pt = [c[6], c[7]];
  return { from, to, out: minus([c[2], c[3]], from), in: minus([c[4], c[5]], to) };
}

/** The path from distance `lo` to `hi` along it, `lo` before `hi`, as stops from the one at `lo` to the one at `hi`. */
function forward(m: MeasuredPath, lo: number, hi: number): Piece[] {
  const span = curveSpan(m.table, { from: lo, to: hi });
  if (!span) {
    const [x, y] = pointAtLength(m.table, lo).point;
    return [{ at: [x, y], jump: false, d: lo }];
  }
  const { stops, at } = m;
  const i0 = m.runStarts[span.from.run] + span.from.segment + 1;
  const i1 = m.runStarts[span.to.run] + span.to.segment + 1;
  if (i0 === i1) {
    const c = cut(stops[i0 - 1], stops[i0], span.from.t, span.to.t);
    return [{ at: c.from, out: c.out, jump: false, d: lo }, { at: c.to, in: c.in, jump: false, d: hi }];
  }
  const first = cut(stops[i0 - 1], stops[i0], span.from.t, 1);
  const out: Piece[] = [{ at: first.from, out: first.out, jump: false, d: lo }, { ...stops[i0], in: first.in, d: at[i0] }];
  for (let i = i0 + 1; i < i1; i++) out.push({ ...stops[i], d: at[i] });
  const last = cut(stops[i1 - 1], stops[i1], 0, span.to.t);
  out[out.length - 1] = { ...out[out.length - 1], out: last.out };
  out.push({ at: last.to, in: last.in, jump: false, d: hi });
  return out;
}

/** The path from distance `a` to `b` along it, backward where `b` comes first. */
function piece(m: MeasuredPath, a: number, b: number): Piece[] {
  if (b >= a) return forward(m, a, b);
  const f = forward(m, b, a);
  const n = f.length;
  // Reversed, each stop leaves by the handle it arrived by, and is reached by a lift where its successor was.
  return f.map((_, j) => {
    const s = f[n - 1 - j];
    return { at: s.at, in: s.out, out: s.in, jump: j > 0 && f[n - j].jump, d: s.d };
  });
}

const handlesOf = (s: Stop): ClipKey['handles'] =>
  s.in || s.out ? { ...(s.in ? { in: s.in } : {}), ...(s.out ? { out: s.out } : {}) } : undefined;

/**
 * The keys of path `m` driven by `progress`: keys whose values are fractions of the path's length, as `keyPoints`
 * gives them and `keyTimes` places them. Between two, the path runs from one fraction's point to the next, backward
 * where it falls (`back`), at one speed or eased by the later key's spline; a step holds the point until the next, its
 * handles pointing the way the path runs there.
 */
export function keyPointKeys(m: MeasuredPath, progress: readonly ClipKey[]): ClipKey[] {
  const length = m.table.total;
  const steps = (k: ClipKey | undefined): boolean => typeof k?.easing === 'object' && 'steps' in k.easing;
  const pointAt = (d: number): Pick<ClipKey, 'value' | 'handles'> => {
    const { point: [x, y], tangent: [dx, dy] } = pointAtLength(m.table, d);
    return { value: [x, y], ...(steps(progress[1]) && (dx || dy) ? { handles: { in: [-dx, -dy], out: [dx, dy] } } : {}) };
  };
  const keys: ClipKey[] = [];
  progress.forEach((k, i) => {
    const d = (k.value as number) * length;
    const easing = typeof k.easing === 'object' ? k.easing : undefined;
    const bezier = easing && 'bezier' in easing ? (easing.bezier as Bezier) : null;
    if (i === 0 || steps(k)) {
      keys.push({ t: k.t, ...pointAt(d), ...(k.easing ? { easing: k.easing } : {}) });
      return;
    }
    const prev = progress[i - 1];
    const a = (prev.value as number) * length;
    const stops = piece(m, a, d);
    if (stops.length === 1) {
      // Two keyPoints alike hold the point between them.
      keys.push({ t: k.t, value: stops[0].at });
      return;
    }
    const span = Math.abs(d - a);
    const start = keys[keys.length - 1];
    const leaving = handlesOf({ ...stops[0], in: start.handles?.in as Pt | undefined });
    if (leaving) start.handles = leaving;
    else delete start.handles;
    let s0 = 0;
    stops.slice(1).forEach((stop, j, rest) => {
      const end = j === rest.length - 1;
      const g = end || !(span > 0) ? 1 : Math.abs(stop.d - a) / span;
      let u = g;
      let cutEasing: Bezier | null = null;
      if (bezier) {
        const s = bezierParamAt(bezier, 1, g);
        u = bezierAt(bezier, s)[0];
        cutEasing = bezierPart(bezier, s0, s);
        s0 = s;
      }
      const handles = handlesOf(stop);
      keys.push({
        t: end ? k.t : lerp(prev.t, k.t, u),
        value: stop.at,
        ...(cutEasing ? { easing: { bezier: cutEasing } } : {}),
        ...(handles ? { handles } : {}),
        ...(d < a ? { back: true } : {}),
      });
    });
  });
  return keys;
}
