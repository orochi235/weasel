/**
 * fast-check arbitraries shared by paint's property tests. Test-only: nothing in the package imports it.
 */
import { penner, type Ease, type PennerName } from '@msb235/blits';
import * as fc from 'fast-check';
import { COLOR_SPACES, isPolar } from './colorSpaces';
import type { GradStop } from './paint';

/** `{ numRuns: n }`, or the count in `WEASEL_PBT_RUNS` when it is a whole number above `n`: a deep run on the fleet
 *  raises every property's at once, from a fresh seed. A lower count is ignored, since each property's coverage floors were set for its own. */
export function runs(n: number): { numRuns: number; seed?: number } {
  const deep = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
  return Number.isSafeInteger(deep) && deep > n ? { numRuns: deep, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: n };
}

/** A test timeout for a property costing about `msPerRun` a run, at the count {@link runs} settles on. */
export function timeoutFor(n: number, msPerRun: number): number {
  return Math.max(5_000, runs(n).numRuns * msPerRun);
}

/** A channel in 0..1, ends included. */
export const unit = fc.oneof(
  fc.double({ min: 0, max: 1, noNaN: true }),
  fc.constantFrom(0, 1),
);

/** An sRGB triple, 0..1. */
export const rgb = fc.tuple(unit, unit, unit);

/** An sRGBA quadruple, 0..1. */
export const rgba = fc.tuple(unit, unit, unit, unit);

/** An 8-bit channel. */
export const byte = fc.integer({ min: 0, max: 255 });

/** `#rrggbb` or `#rrggbbaa`, mixed case, with its bytes. */
export const hexColor: fc.Arbitrary<{ text: string; bytes: [number, number, number, number] }> = fc
  .tuple(byte, byte, byte, fc.option(byte, { nil: undefined }), fc.boolean())
  .map(([r, g, b, a, upper]) => {
    const h = (v: number): string => v.toString(16).padStart(2, '0');
    const text = `#${h(r)}${h(g)}${h(b)}${a === undefined ? '' : h(a)}`;
    return { text: upper ? text.toUpperCase() : text, bytes: [r, g, b, a ?? 255] };
  });

/** A lowercase `#rrggbb`. */
export const hex6 = fc.tuple(byte, byte, byte).map(([r, g, b]) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`);

/** A hue in degrees, wide of one turn. */
export const hueDeg = fc.double({ min: -1440, max: 1440, noNaN: true });

/** The largest entry of `a - b`. */
export function maxDiff(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let most = 0;
  for (let i = 0; i < a.length; i++) most = Math.max(most, Math.abs(a[i]! - b[i]!));
  return most;
}

/** How far apart two readers of a ramp are, at the most, along `count` even places and between every two of `at`:
 *  premultiplied, in 8-bit levels. Places a jump's rounding error apart are left out. */
export function worstApart(
  got: (t: number) => readonly number[], want: (t: number) => readonly number[], at: readonly number[] = [], count = 400,
): number {
  const seen = ([r, g, bl, alpha]: readonly number[]) => [r! * alpha!, g! * alpha!, bl! * alpha!, alpha!];
  const between = at.slice(1).flatMap((to, i) => (to - at[i]! < 2e-6 ? [] : [0.03, 0.31, 0.52, 0.79, 0.96].map((f) => at[i]! + (to - at[i]!) * f)));
  const even = Array.from({ length: count }, (_, i) => (i + 0.37) / count);
  return 255 * Math.max(...[...even, ...between].map((t) => maxDiff(seen(got(t)), seen(want(t)))));
}

/** Easings that leave 0..1, turn sharply, jump, or run straight up. */
export const ROUGH_EASES: readonly Ease[] = [
  { bezier: [0.4, -0.5, 0.2, 1.6] }, { bezier: [0.3, 3, 0.7, -2] }, { bezier: [0, 1, 0, 1] }, { bezier: [1, 0, 1, 0] },
  { linear: [0, [1.4, 0.3], [-0.4, 0.6], 1] }, { linear: [0.5, 1] }, { steps: 5 }, { steps: 3, jump: 'both' },
];

/** The easings that have names. */
export const NAMED_EASES = [...Object.keys(penner) as PennerName[], 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'] as const;

/** `count` bright stops at even places, always the same ones for one `seed`. Each channel is as likely as `pure` to be
 *  none or all, and any level otherwise. */
export function brightStops(count: number, seed = 1, pure = 0.6): GradStop[] {
  let state = seed;
  const next = (): number => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const channel = (): string => (next() < pure ? (next() < 0.5 ? 0 : 255) : Math.floor(next() * 256)).toString(16).padStart(2, '0');
  return Array.from({ length: count }, (_, i) => ({ offset: i / (count - 1), color: `#${channel()}${channel()}${channel()}` }));
}

/** Pairs of places the two ends of a ramp can be untyped or unusual data's: far past 0..1, and at the ends of what a number holds. */
export const FAR_PLACES = [[0, 1e4], [-1e4, 1e4], [-1e308, 1e308], [0, 1e308], [-1e308, 0.5]] as const;

/** Easings whose numbers are the largest there are. */
export const HUGE_EASES: readonly Ease[] = [{ bezier: [0.5, 1e308, 0.5, 1] }, { bezier: [0.5, -1e308, 0.5, 1e308] }, { linear: [0, 1e308, -1e308, 1] }, { linear: [0, [0.5, -1e308], [0.7, 1e308], 1] }];

/** Every space and hue direction a ramp can blend in. */
export const BLENDS = COLOR_SPACES.flatMap((interpolate) => (isPolar(interpolate) ? ['shorter', 'longer'] as const : ['shorter'] as const).map((hue) => ({ interpolate, hue })));

/** The pure hues, and 31 darker shades of each: one hue, though most come through OKLCH a rounding error apart. */
export const SHADES = [[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1], [1, 0, 1]].flatMap((hue) => {
  const shade = (level: number): string => `#${hue.map((v) => (v * level).toString(16).padStart(2, '0')).join('')}`;
  return Array.from({ length: 31 }, (_, i) => [shade(255), shade(8 * (i + 1))] as const);
});

/** Pairs of colors whose blend leaves the gamut, fades, or runs almost gray. */
export const HARD_PAIRS = [['#ff0000', '#0000ff'], ['#ff200010', '#20c040'], ['#102030', '#e0e0e0'], ['#ff2000', '#3050ff80'], ['#808080', '#818380']] as const;

/** A hex color the kit writes, for gradient stops and solid paints. */
export const stopColor = hexColor.map((h) => h.text.toLowerCase());

/** A stop list of up to `max` stops, offsets in 0..1 and unsorted. */
export function stops(min = 1, max = 5): fc.Arbitrary<GradStop[]> {
  return fc.array(
    fc.record({ offset: fc.oneof(unit, fc.constantFrom(0, 0.25, 0.5, 1)), color: stopColor }),
    { minLength: min, maxLength: max },
  );
}

/** How often each path ran, so a property that exercised nothing fails rather than passes. */
export function tally(): { count(what: string): void; atLeast(what: string, n: number): void } {
  const seen = new Map<string, number>();
  return {
    count(what) { seen.set(what, (seen.get(what) ?? 0) + 1); },
    atLeast(what, n) {
      if ((seen.get(what) ?? 0) < n) throw new Error(`${what} ran ${seen.get(what) ?? 0} times, wanted ${n}: ${JSON.stringify([...seen])}`);
    },
  };
}
