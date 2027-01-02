/** A ramp cut where it may jump, for a target that draws each piece by itself. */
import { curve, placeStops } from '@msb235/blits';
import { parseColor } from './color';
import { rgbaBlender } from './mix';
import { rampBlend, rampStops, type ColorRamp } from './ramp';
import { easeCorners } from './rampSamples';
import { clamp01, lerp } from './scalar';

type Rgba = readonly [number, number, number, number];

/** A stretch of a ramp that runs without a jump, its places between 0 and 1. */
export interface RampSpan {
  readonly from: number;
  readonly to: number;
  /** Whether a plain blend of its two end colors, weighed by alpha, is all of it. */
  readonly even: boolean;
  /** Straight RGBA, 0..1, at `f` of the way from `from` to `to`, its two ends as the span itself reaches them. */
  at(f: number): readonly [number, number, number, number];
}

/** How far inside a piece of a stepped easing its ends are read, as a fraction of it. */
const INSIDE = 1e-6;

const flat = (from: number, to: number, color: Rgba): RampSpan => ({ from, to, even: true, at: () => color });

const within = (v: number): boolean => v >= 0 && v <= 1;

/**
 * `ramp` from 0 to 1 as spans end to end, reading as `colorSampler` does, none of them empty but a last one at 1
 * where the ramp jumps as it gets there. With `corners`, an easing made of straight pieces or steps is cut at each of
 * its corners; without, only the stops cut. Throws naming a color it cannot read.
 */
export function rampSpans(ramp: ColorRamp, corners = true): RampSpan[] {
  if (ramp.stops.length === 0) return [flat(0, 1, [0, 0, 0, 0])];
  const { space, hue } = rampBlend(ramp);
  const stops = placeStops(rampStops<Rgba>(ramp.stops, parseColor));
  const first = stops[0]!, last = stops.at(-1)!;
  const out: RampSpan[] = [];
  if (first.at > 0) out.push(flat(0, Math.min(1, first.at), first.value));
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!, b = stops[i]!;
    const [lo, hi] = [Math.max(0, a.at), Math.min(1, b.at)];
    if (!(hi > lo)) continue;
    const blend = rgbaBlender(a.value, b.value, space, hue);
    const ease = b.ease === undefined ? undefined : curve(b.ease);
    const cuts = corners && b.ease !== undefined ? easeCorners(b.ease) : undefined;
    // Halved, since two places can be farther apart than a number holds.
    const along = (t: number): number => (t / 2 - a.at / 2) / (b.at / 2 - a.at / 2);
    const places = [along(lo), ...(cuts ?? []).filter((u) => u > along(lo) && u < along(hi)), along(hi)];
    const color = (u: number): Rgba => {
      const mixed = blend(u);
      for (let c = 0; c < 4; c++) mixed[c] = clamp01(mixed[c]!);
      return mixed;
    };
    for (let k = 1; k < places.length; k++) {
      const [u0, u1] = [places[k - 1]!, places[k]!];
      if (!(u1 > u0)) continue;
      const share = (f: number): number => {
        const u = lerp(u0, u1, cuts ? Math.min(1 - INSIDE, Math.max(INSIDE, f)) : f);
        return ease ? ease(u) : u;
      };
      out.push({
        from: k === 1 ? lo : lerp(a.at, b.at, u0),
        to: k === places.length - 1 ? hi : lerp(a.at, b.at, u1),
        // A share past either color is clamped, which bends it.
        even: (space === 'rgb' && (!ease || (cuts !== undefined && within(share(0)) && within(share(1)))))
          || (cuts !== undefined && share(0) === share(1)),
        at: (f) => color(share(f)),
      });
    }
  }
  if (last.at < 1) out.push(flat(Math.max(0, last.at), 1, last.value));
  const reached = out.at(-1)!.at(1), end = stops.filter(({ at }) => at === 1).at(-1)?.value;
  if (end?.some((v, i) => Math.abs(v - reached[i]!) > 1e-4)) out.push(flat(1, 1, end));
  return out;
}
