import type { Handle, Mix, Motion as BlitsMotion } from '@msb235/blits';
import { clamp as clampTo, lerp } from '@weasel-js/geom';
import { cueSpring } from '../codecVoice';
import { createLaneMix, type Out } from '../lanes';

/** A handed-off animation's axes as a pure function of its own clock, which is what lets the
 *  whole run be sampled into keyframes ahead of time. */
export interface Motion {
  /** ms on its own clock from its start to its end. */
  readonly ms: number;
  /** Its axes `t` ms into its run, `t` held to [0, ms]. */
  at(t: number): number[];
  /** Its velocity `t` ms into its run, in axis units per second. */
  velocity(t: number): number[];
}

const clamp = (t: number, ms: number): number => clampTo(t, 0, ms);

/** A tween: `path(easing(u))` at linear progress `u`, or a straight line per axis from `from`
 *  by `delta`. */
export function tweenMotion(o: {
  ms: number;
  easing: (u: number) => number;
  from: readonly number[];
  delta: readonly number[];
  path: ((eased: number) => number[]) | null;
}): Motion {
  const { ms, easing, from, delta, path } = o;
  const at = (t: number): number[] => {
    const e = easing(clamp(t, ms) / ms);
    return path ? path(e) : from.map((x, i) => x + delta[i]! * e);
  };
  return {
    ms,
    at,
    velocity(t) {
      // The easing is any function, so its slope is read off it.
      const h = Math.min(1, ms / 2);
      const a = clamp(t - h, ms);
      const b = clamp(t + h, ms);
      if (b <= a) return from.map(() => 0);
      const pa = at(a);
      const pb = at(b);
      return pa.map((x, i) => ((pb[i]! - x) * 1000) / (b - a));
    },
  };
}

/** How long a run is allowed before it is called at rest regardless: a spring so lightly
 *  damped it rings for minutes is sampled for this long and then lands. */
const LONGEST_MS = 60_000;
const STEP_MS = 1000 / 120;

/** Plays `mix` to the first frame time, `STEP_MS` apart past each bound blits gives, at which
 *  `handle` has landed, and answers it. */
function playToLanding(mix: Mix<unknown, Out>, handle: Handle<unknown>, key: unknown): number {
  const pose = mix.pose();
  for (let t = 0; ; t = Math.min(LONGEST_MS, t + Math.max(STEP_MS, handle.landsIn))) {
    mix.sync(t);
    mix.probe(key, pose);
    if (handle.landed || t >= LONGEST_MS) return t;
  }
}

/**
 * A spring toward `to`, or with `to` null a coast, from `start` at `velocity`: the voice the
 * animator's own physics cues, alone on a mix of its own, and read off it. It ends where the
 * animator's would, as the voice lands: a spring once within `threshold` of `to` and slower than
 * it, a coast once slower than it.
 */
export function physicsMotion(o: {
  start: readonly number[];
  velocity: readonly number[];
  to: readonly number[] | null;
  stiffness: number;
  damping: number;
  mass: number;
  threshold: number;
}): Motion {
  const mix = createLaneMix(o.start.length);
  const key = {};
  mix.sync(0);
  const handle = cueSpring(mix, key, {
    from: o.start.slice(), to: o.to && o.to.slice(), velocity: o.velocity.slice(),
    stiffness: o.stiffness, damping: o.damping, mass: o.mass, settle: o.threshold,
  });
  const ms = playToLanding(mix, handle, key);
  const read = (t: number) => handle.read(key, clamp(t, ms)) as BlitsMotion<number[]>;
  return {
    ms,
    at: (t) => read(t).value.slice(),
    velocity: (t) => read(t).velocity.slice(),
  };
}

/** The times `motion` is sampled at: `rate` a second, at least two, at most `cap`. */
export function sampleTimes(ms: number, rate: number, cap: number): number[] {
  const n = Math.max(1, Math.min(cap - 1, Math.ceil((ms / 1000) * rate)));
  const out: number[] = [];
  for (let i = 0; i <= n; i++) out.push((ms * i) / n);
  return out;
}

/** How far a dropped sample may sit from the straight line between the kept ones on each side, as
 *  a share of its axis's range over the run. */
const TOLERANCE = 0.002;

/**
 * The indexes of `rows` (one row of axes a sample, at `times`) to keep: the fewest for which a
 * straight line in time between neighbors stays within {@link TOLERANCE} of every sample dropped.
 * A browser blends keyframes that way, and every one it is given costs it to parse and hold.
 */
export function keptSamples(times: readonly number[], rows: readonly (readonly number[])[]): number[] {
  const n = rows.length;
  if (n <= 2) return rows.map((_, i) => i);
  const axes = rows[0]!.length;
  const tol: number[] = [];
  for (let a = 0; a < axes; a++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const r of rows) { lo = Math.min(lo, r[a]!); hi = Math.max(hi, r[a]!); }
    tol.push(Math.max((hi - lo) * TOLERANCE, 1e-9));
  }
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const spans: [number, number][] = [[0, n - 1]];
  while (spans.length) {
    const [i, j] = spans.pop()!;
    let worst = -1;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const u = (times[k]! - times[i]!) / (times[j]! - times[i]!);
      for (let a = 0; a < axes; a++) {
        const off = Math.abs(rows[k]![a]! - lerp(rows[i]![a]!, rows[j]![a]!, u)) / tol[a]!;
        if (off > worst) { worst = off; at = k; }
      }
    }
    if (worst > 1) {
      keep[at] = 1;
      spans.push([i, at], [at, j]);
    }
  }
  const out: number[] = [];
  for (let k = 0; k < n; k++) if (keep[k]) out.push(k);
  return out;
}
