import type { BendAt } from './bend';
import { reachesCenter } from './bend';
import { lerp } from '../scalar';
import type { TrackCorner, TrackLift, TrackShape, TrackStation } from './shape';

/** How a break of the base reads on the shifted track: a corner it rounds without a gap, a gap (a lift), or a fold. */
export type BreakTurn = 'smooth' | 'apart' | 'fold';

/** What a reach of a shifted track past its bounded stretch reads off its base. */
export interface ReachBase {
  readonly shape: TrackShape;
  readonly shift: number;
  /** A base station moved `shift` along its normal. */
  readonly moved: (s: TrackStation) => TrackStation;
  /** How a base corner reads shifted. */
  readonly turn: (corner: { before: TrackStation; after: TrackStation }) => BreakTurn;
  /** The base's curvature against its normal, where it offers one. */
  readonly bend: BendAt | undefined;
  /** Even samples per unit of base fraction. */
  readonly density: number;
}

/** A lift of the shifted track, at shifted distance `d` from its start, from base fraction `g`. */
export interface ReachLift {
  readonly g: number;
  readonly d: number;
  readonly before: TrackStation;
  readonly after: TrackStation;
}

/**
 * One side of a shifted track past its bounded stretch: base fractions `keys` and the shifted distances `dist` they
 * fall at, both ascending, the lifts met, and the station where it ends. It ends `held` where the shifted track would
 * fold, carrying on no further, else at the end of the stretch it was asked for.
 */
export interface ShiftReach {
  readonly keys: readonly number[];
  readonly dist: readonly number[];
  readonly lifts: readonly ReachLift[];
  /** The far end's base fraction, shifted distance and moved station. */
  readonly endG: number;
  readonly endD: number;
  readonly end: TrackStation;
  readonly held: boolean;
}

const MAX_SAMPLES = 2048;
const dot = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x * b.x + a.y * b.y;
const gap = (a: TrackStation, b: TrackStation) => Math.hypot(b.point.x - a.point.x, b.point.y - a.point.y);

interface Sample {
  readonly g: number;
  readonly arrive: TrackStation;
  readonly leave: TrackStation;
  readonly lift: boolean;
  readonly fold: 'none' | 'corner' | 'bend';
}

/**
 * The shifted track past one end of its bounded stretch, over base fractions `lo..hi`, from the end at `lo`
 * (`dir` 1, distances growing from `anchor`) or at `hi` (`dir` -1, distances falling from `anchor`). `breaks` are the
 * base's lifts and corners on the way. Each step is held to the fold tests the bounded stretch is held to.
 */
export function shiftReach(
  base: ReachBase, lo: number, hi: number, dir: 1 | -1, anchor: number, breaks: readonly (TrackLift | TrackCorner)[],
  corners: ReadonlySet<TrackLift | TrackCorner>,
): ShiftReach {
  const { shape, shift, moved, turn, bend } = base;
  const n = Math.max(1, Math.min(MAX_SAMPLES, Math.ceil(base.density * (hi - lo))));
  // A break at the end it starts from counts: past a lift there, the track carries on from the lift's far side.
  const from = dir === 1 ? lo : hi;
  const inside = new Map(breaks.filter(({ f }) => (lo < f && f < hi) || f === from).map((entry) => [entry.f, entry]));
  const even = Array.from({ length: n + 1 }, (_, i) => lerp(lo, hi, i / n));
  const gs = [...new Set([...even, ...inside.keys()])].sort((a, b) => a - b);
  const reached = (g: number) => bend !== undefined && reachesCenter(shift * bend(g));
  const samples: Sample[] = gs.map((g) => {
    const entry = inside.get(g);
    const kind = entry === undefined ? 'smooth' : corners.has(entry) ? turn(entry) : 'apart';
    if (entry && kind !== 'smooth') {
      return { g, arrive: moved(entry.before), leave: moved(entry.after), lift: kind === 'apart', fold: kind === 'fold' ? 'corner' : 'none' };
    }
    const s = moved(shape.at(g, { open: true }));
    return { g, arrive: s, leave: s, lift: false, fold: reached(g) ? 'bend' : 'none' };
  });
  const regular = (a: TrackStation, b: TrackStation) => {
    const step = { x: b.point.x - a.point.x, y: b.point.y - a.point.y };
    return dot(step, { x: a.tangent.x + b.tangent.x, y: a.tangent.y + b.tangent.y }) > 0;
  };
  /** Where the bend first reaches a center between `from`, short of it, and `to`, past it. */
  const crossing = (from: number, to: number) => {
    let [a, b] = [from, to];
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (reached(m)) b = m;
      else a = m;
    }
    return a;
  };

  const keys = [samples[dir === 1 ? 0 : samples.length - 1]!.g];
  const dist = [anchor];
  const lifts: ReachLift[] = [];
  let d = anchor;
  let end = dir === 1 ? samples[0]!.leave : samples.at(-1)!.arrive;
  let held = false;
  const count = samples.length;
  const first = samples[dir === 1 ? 0 : count - 1]!;
  if (first.fold !== 'none') held = true;
  else if (first.lift) lifts.push({ g: first.g, d, before: first.arrive, after: first.leave });
  for (let k = 1; k < count && !held; k++) {
    const next = samples[dir === 1 ? k : count - 1 - k]!;
    const into = dir === 1 ? next.arrive : next.leave;
    if (next.fold === 'bend') {
      const g = crossing(keys.at(-1)!, next.g);
      const s = moved(shape.at(g, { open: true }));
      d += dir * gap(end, s);
      keys.push(g);
      dist.push(d);
      end = s;
      held = true;
      break;
    }
    if (!regular(dir === 1 ? end : into, dir === 1 ? into : end)) {
      held = true;
      break;
    }
    d += dir * gap(end, into);
    keys.push(next.g);
    dist.push(d);
    if (next.fold === 'corner') {
      end = into;
      held = true;
      break;
    }
    const out = dir === 1 ? next.leave : next.arrive;
    if (next.lift) lifts.push({ g: next.g, d, before: dir === 1 ? into : out, after: dir === 1 ? out : into });
    end = out;
  }
  if (dir === -1) {
    keys.reverse();
    dist.reverse();
    lifts.reverse();
  }
  const endG = dir === 1 ? keys.at(-1)! : keys[0]!;
  return { keys, dist, lifts, endG, endD: dir === 1 ? dist.at(-1)! : dist[0]!, end, held };
}
