import { isBlitsEasing, resolveKeyEasing, type KeyEasing } from '@weasel-js/animator';
import { cubicAxisExtremaTs, cubicEvalAt, easingBezier, easingDataOf, lerp, maxOf, minOf } from '@weasel-js/geom';
import { KEY_BUDGET } from '../smil/smilLayout';

type Jump = 'start' | 'end' | 'none' | 'both';
type Bezier = [number, number, number, number];
/** A point of an expanded easing, and the bezier easing the segment into it; linear without one. */
export type Point = { t: number; v: number; ease?: Bezier };
export type Steps = { steps: number; jump?: Jump };

const SAMPLES = 24;

/** A number with at most 4 decimals and no trailing zeros. */
export function numText(n: number): string {
  return String(Number(n.toFixed(4)) + 0);
}

/** A number with at most 7 decimals and no trailing zeros, for a fraction of a path's length. */
export function fineText(n: number): string {
  return String(Number(n.toFixed(7)) + 0);
}

/** A number with at most 4 decimals, as a number. */
export function rounded(n: number): number {
  return Number(numText(n));
}

const bezierOf = (easing: KeyEasing | undefined) => (isBlitsEasing(easing) ? null : easingBezier(easing));

/** Steps of at least one; zero steps never move, which reads as linear. */
export function stepsOf(easing: KeyEasing | undefined): Steps | null {
  return isBlitsEasing(easing) && 'steps' in easing && easing.steps !== undefined && easing.steps >= 1 ? easing : null;
}

function isLinear(easing: KeyEasing | undefined): boolean {
  return easing === undefined || easing === 'linear' || (isBlitsEasing(easing) && 'steps' in easing && !stepsOf(easing));
}

/** Whether `easing` holds its value to the key and then jumps, as SMIL's discrete and a Lottie hold do. */
export function isHold(easing: KeyEasing | undefined): boolean {
  const steps = stepsOf(easing);
  return steps !== null && steps.steps === 1 && (steps.jump ?? 'end') === 'end';
}

function sampled(easing: KeyEasing | undefined): number[] {
  const fn = resolveKeyEasing(easing);
  return Array.from({ length: SAMPLES + 1 }, (_, i) => fn(i / SAMPLES));
}

/** The value held through step `k` of `n`; past the last, where the steps would go on alike. */
export function stepValue(k: number, n: number, jump: Jump): number {
  if (jump === 'start') return (k + 1) / n;
  if (jump === 'none') return n > 1 ? k / (n - 1) : 1;
  if (jump === 'both') return (k + 1) / (n + 1);
  return k / n;
}

/**
 * The steps of `easing` where they are more than a writer with no form for steps writes out as points: two points a
 * step, past {@link KEY_BUDGET} keys, the most a SMIL repeat is laid out as. Null where they are not.
 */
export function stepsPastBudget(easing: KeyEasing | undefined): number | null {
  const steps = stepsOf(easing);
  return steps && steps.steps * 2 > KEY_BUDGET ? steps.steps : null;
}

/** What a writer says of `target`, whose easing steps `n` times, past what `format` writes out as points. */
export function stepsPastBudgetWarning(target: string, n: number, format: string): string {
  return `${target} steps ${n} times, more than the ${KEY_BUDGET} keys ${format} writes steps out as; it is written as a linear tween`;
}

function staircase({ steps: n, jump = 'end' }: Steps): Point[] {
  const out: Point[] = [{ t: 0, v: 0 }];
  for (let k = 0; k < n; k++) {
    const v = stepValue(k, n, jump);
    out.push({ t: k / n, v }, { t: (k + 1) / n, v });
  }
  out.push({ t: 1, v: 1 });
  return out.filter((p, i) => i === 0 || p.t !== out[i - 1].t || p.v !== out[i - 1].v);
}

/** The breakpoints of blits `linear` points, placed as CSS `linear()` places them. */
export function breakpointsOf(points: readonly (number | readonly number[])[]): Point[] {
  const out: { v: number; t?: number }[] = [];
  for (const p of points) {
    if (typeof p === 'number') out.push({ v: p });
    else if (p[2] === undefined) out.push({ v: p[0], t: p[1] });
    else out.push({ v: p[0], t: p[1] }, { v: p[0], t: p[2] });
  }
  if (out.length === 0) return [{ t: 0, v: 0 }, { t: 1, v: 1 }];
  out[0].t ??= 0;
  out[out.length - 1].t ??= 1;
  let prev = -Infinity;
  for (const p of out) if (p.t !== undefined) prev = p.t = Math.max(p.t, prev);
  let from = 0;
  for (let i = 1; i < out.length; i++) {
    if (out[i].t === undefined) continue;
    for (let k = from + 1; k < i; k++) {
      out[k].t = out[from].t! + ((out[i].t! - out[from].t!) * (k - from)) / (i - from);
    }
    from = i;
  }
  return out.map((p) => ({ t: p.t!, v: p.v }));
}

/**
 * `pts`, `linear()` breakpoints in order, over 0 to 1 alone, as every reader of a span's points takes them: a point
 * where a segment crosses either end, at its value there, and nothing outside. Past the first and last points the
 * curve carries on along the two nearest, as blits reads `linear()`.
 */
function withinSpan(pts: readonly Point[]): Point[] {
  const n = pts.length;
  const at = (u: number): number => {
    let [hit, below] = [-1, -1];
    for (let i = 0; i < n; i++) {
      if (pts[i].t === u) hit = i;
      if (pts[i].t < u) below = i;
    }
    if (hit >= 0) return pts[hit].v;
    const [a, b] = [pts[Math.min(Math.max(below, 0), n - 2)], pts[Math.min(Math.max(below, 0), n - 2) + 1]];
    if (a.t === b.t) return u < a.t ? a.v : b.v;
    return lerp(a.v, b.v, (u - a.t) / (b.t - a.t));
  };
  const inside = pts.filter((p) => p.t >= 0 && p.t <= 1);
  return [...(inside[0]?.t === 0 ? [] : [{ t: 0, v: at(0) }]), ...inside, ...(inside.at(-1)?.t === 1 ? [] : [{ t: 1, v: at(1) }])];
}

/** A named curve as the bezier or `linear()` points blits stores it as, so it writes out as data, not samples. */
function dataOf(easing: KeyEasing | undefined): KeyEasing | undefined {
  return typeof easing === 'string' && easing !== 'linear' ? easingDataOf(easing) : easing;
}

const QUAD_IN: Bezier = [1 / 3, 0, 2 / 3, 1 / 3];
const QUAD_OUT: Bezier = [1 / 3, 2 / 3, 2 / 3, 1];
const B = 2.75;
/** easeOutBounce exactly: its parabolas from each contact to the next peak and back, quad out then in. */
const BOUNCE_OUT: readonly Point[] = [
  { t: 0, v: 0 },
  { t: 1 / B, v: 1, ease: QUAD_IN },
  { t: 1.5 / B, v: 0.75, ease: QUAD_OUT },
  { t: 2 / B, v: 1, ease: QUAD_IN },
  { t: 2.25 / B, v: 0.9375, ease: QUAD_OUT },
  { t: 2.5 / B, v: 1, ease: QUAD_IN },
  { t: 2.625 / B, v: 0.984375, ease: QUAD_OUT },
  { t: 1, v: 1, ease: QUAD_IN },
];

const reversedBezier = ([x1, y1, x2, y2]: Bezier): Bezier => [1 - x2, 1 - y2, 1 - x1, 1 - y1];

/** `pts` run backward, 1 − f(1 − t): each segment keeps its curve, turned end for end. */
function reflected(pts: readonly Point[]): Point[] {
  const n = pts.length;
  return pts.map((_, i) => {
    const p = pts[n - 1 - i];
    const into = i === 0 ? undefined : pts[n - i].ease;
    return into ? { t: 1 - p.t, v: 1 - p.v, ease: reversedBezier(into) } : { t: 1 - p.t, v: 1 - p.v };
  });
}

const BOUNCE_IN = reflected(BOUNCE_OUT);
const half = (pts: readonly Point[], at: number): Point[] => pts.map((p) => ({ ...p, t: at + p.t / 2, v: at + p.v / 2 }));
const EXACT: Readonly<Record<string, readonly Point[]>> = {
  easeOutBounce: BOUNCE_OUT,
  easeInBounce: BOUNCE_IN,
  easeInOutBounce: [...half(BOUNCE_IN, 0), ...half(BOUNCE_OUT, 0.5).slice(1)],
};

/** The keys a named curve made of bezier segments is exactly, each eased into by its segment; none for any other. */
export function exactPointsOf(easing: KeyEasing | undefined): readonly Point[] | undefined {
  return typeof easing === 'string' && Object.hasOwn(EXACT, easing) ? EXACT[easing] : undefined;
}

/** Points to insert where a format, or a cut, has no form for the easing. */
export function expandedOf(easing: KeyEasing | undefined): readonly Point[] {
  const steps = stepsOf(easing);
  // Past the budget, a straight line, off by at most about one step; writers warn of it.
  if (steps) return stepsPastBudget(steps) ? [{ t: 0, v: 0 }, { t: 1, v: 1 }] : staircase(steps);
  if (isBlitsEasing(easing) && 'linear' in easing && easing.linear !== undefined) {
    const pts = breakpointsOf(easing.linear);
    return pts.length < 2 ? pts : withinSpan(pts);
  }
  return sampled(easing).map((v, i) => ({ t: i / SAMPLES, v }));
}

function cssLinearPoint(p: number | readonly number[]): string {
  if (typeof p === 'number') return numText(p);
  const [out, from, to] = p;
  const at = (x: number) => `${numText(x * 100)}%`;
  return [numText(out), from === undefined ? '' : at(from), to === undefined ? '' : at(to)].filter(Boolean).join(' ');
}

/** The CSS `animation-timing-function` for an easing. */
export function cssTimingOf(named: KeyEasing | undefined): string {
  const easing = dataOf(named);
  if (isLinear(easing)) return 'linear';
  const bezier = bezierOf(easing);
  if (bezier) return `cubic-bezier(${bezier.map(numText).join(', ')})`;
  const steps = stepsOf(easing);
  // One step with no jump at either end is invalid CSS; it holds the end throughout, as jump-start does.
  if (steps) return `steps(${steps.steps}, jump-${steps.steps === 1 && steps.jump === 'none' ? 'start' : steps.jump ?? 'end'})`;
  if (isBlitsEasing(easing) && 'linear' in easing && easing.linear !== undefined) return `linear(${easing.linear.map(cssLinearPoint).join(', ')})`;
  return `linear(${sampled(easing).map(numText).join(', ')})`;
}

/** How a SMIL `animate` eases into a key, or the points to insert where it has no form for it. */
export function smilTimingOf(named: KeyEasing | undefined): {
  calcMode: 'linear' | 'spline' | 'discrete';
  keySpline?: string;
  expand?: readonly Point[];
} {
  const exact = exactPointsOf(named);
  if (exact) return { calcMode: 'spline', expand: exact };
  const easing = dataOf(named);
  if (isLinear(easing)) return { calcMode: 'linear' };
  const bezier = bezierOf(easing);
  // SMIL's keySplines must lie in 0..1, so a bezier overshooting it is written as points.
  if (bezier && bezier.every((v) => v >= 0 && v <= 1)) return { calcMode: 'spline', keySpline: bezier.map(numText).join(' ') };
  if (isHold(easing)) return { calcMode: 'discrete' };
  return { calcMode: 'linear', expand: expandedOf(easing) };
}

/** A Lottie keyframe's outgoing and incoming tangents, a hold, or the points to insert. */
export function lottieTangentsOf(named: KeyEasing | undefined):
  | { o: { x: number; y: number }; i: { x: number; y: number } }
  | { hold: true }
  | { expand: readonly Point[] } {
  const exact = exactPointsOf(named);
  if (exact) return { expand: exact };
  const easing = dataOf(named);
  if (isLinear(easing)) return { o: { x: 0, y: 0 }, i: { x: 1, y: 1 } };
  const bezier = bezierOf(easing);
  if (bezier) return { o: { x: bezier[0], y: bezier[1] }, i: { x: bezier[2], y: bezier[3] } };
  if (isHold(easing)) return { hold: true };
  return { expand: expandedOf(easing) };
}

type Tangents = ReturnType<typeof lottieTangentsOf>;
type Curve = Extract<Tangents, { o: unknown }>;

function curveTurns({ o, i }: Curve): Point[] {
  return cubicAxisExtremaTs(0, o.y, i.y, 1).map((u) => {
    const [t, v] = cubicEvalAt(0, 0, o.x, o.y, i.x, i.y, 1, 1, u);
    return { t, v };
  });
}

/** Where an easing turns or breaks, in elapsed time. */
export function easingTurns(easing: KeyEasing | undefined): readonly Point[] {
  const form = lottieTangentsOf(easing);
  if ('hold' in form) return [];
  return 'expand' in form ? form.expand : curveTurns(form);
}

/** The least and most an easing reaches on its way from 0 to 1, as every writer writes it. */
export function easingRange(easing: KeyEasing | undefined): [min: number, max: number] {
  // Every step holds a value from 0 to 1, read without writing the steps out.
  if (stepsOf(dataOf(easing))) return [0, 1];
  const values = easingTurns(easing).map((p) => p.v);
  return [Math.min(0, minOf(values, (v) => v)), Math.max(1, maxOf(values, (v) => v))];
}
