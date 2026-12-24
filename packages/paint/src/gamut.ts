import { oklabToLinearSrgb } from './oklab';
import { clamp01 } from './scalar';

type Rgb = [number, number, number];

/** How far past 0..1 a linear channel may sit and still be clamped rather than chroma-reduced: CSS rounds pure red
 *  to `oklch(62.796% 0.25768 29.2339deg)`, which lands 5e-6 past the edge, and a 3% chroma cut there is visible. */
const CLAMP_SLACK = 1e-4;

/** How close to the gamut boundary {@link clipToGamut} lands, in OKLCh chroma: far under one sRGB byte. */
const CLIP_TOLERANCE = 1e-6;

/** More OKLCh chroma than any sRGB color has; magenta has the most, 0.3225. */
const CHROMA_PAST_SRGB = 0.4;

const near = (c: number): boolean => c >= -CLAMP_SLACK && c <= 1 + CLAMP_SLACK;
const nearGamut = (rgb: Rgb): boolean => near(rgb[0]) && near(rgb[1]) && near(rgb[2]);
const clamped = ([r, g, b]: Rgb): Rgb => [clamp01(r), clamp01(g), clamp01(b)];

/**
 * OKLab as linear sRGB, its chroma brought down to the most the gamut holds at that lightness and hue where it asks
 * for more. A ray of rising chroma can leave the gamut and come back, as it does at sRGB blue, so every place a
 * channel meets 0 or 1 is tried, not the first.
 */
export function clipToGamut(L: number, A: number, B: number): Rgb {
  const asked = oklabToLinearSrgb(L, A, B);
  if (nearGamut(asked)) return clamped(asked);
  const chroma = Math.hypot(A, B);
  if (chroma === 0) return clamped(asked);
  // The ray in thirds of its searched length, so the four samples that fix each channel's cubic are at 0, 1, 2, and 3.
  const third = Math.min(chroma, CHROMA_PAST_SRGB) / 3;
  const at = (x: number): Rgb => oklabToLinearSrgb(L, (A / chroma) * third * x, (B / chroma) * third * x);
  const y0 = at(0), y1 = at(1), y2 = at(2), y3 = at(3);
  let most = 0;
  const offer = (x: number): void => {
    if (x > most && nearGamut(at(x))) most = x;
  };
  for (const channel of [0, 1, 2] as const) {
    const cubic = cubicThrough(y0[channel], y1[channel], y2[channel], y3[channel]);
    // Where a channel turns, it can touch an edge without crossing it.
    const turns = turnsOf(cubic);
    turns.forEach(offer);
    const ends = [0, ...turns, 3];
    for (let i = ends.length - 1; i > 0 && ends[i]! > most; i--) {
      for (const edge of [0, 1]) offer(crossing(cubic, edge, ends[i - 1]!, ends[i]!, CLIP_TOLERANCE / third));
    }
  }
  return clamped(at(most));
}

/** Coefficients of a cubic, constant term first. */
type Cubic = readonly [number, number, number, number];

/** The cubic taking 0, 1, 2, and 3 to `y0` through `y3`. */
function cubicThrough(y0: number, y1: number, y2: number, y3: number): Cubic {
  const d1 = y1 - y0, d2 = y2 - 2 * y1 + y0, d3 = y3 - 3 * y2 + 3 * y1 - y0;
  return [y0, d1 - d2 / 2 + d3 / 3, (d2 - d3) / 2, d3 / 6];
}

/** Where between 0 and 3 `cubic` turns, in order. The roots are taken in the form that keeps its digits as the
 *  leading coefficient nears 0. */
function turnsOf([, c1, c2, c3]: Cubic): number[] {
  const disc = c2 * c2 - 3 * c3 * c1;
  if (!(disc >= 0)) return [];
  const q = -(c2 + (c2 < 0 ? -1 : 1) * Math.sqrt(disc));
  return [q / (3 * c3), c1 / q].filter((x) => x > 0 && x < 3).sort((a, b) => a - b);
}

/** Where `cubic` crosses `value` between `lo` and `hi`, which it does not turn between, to within `tolerance`, or 0
 *  where it does not. */
function crossing([c0, c1, c2, c3]: Cubic, value: number, lo: number, hi: number, tolerance: number): number {
  const f = (x: number): number => ((c3 * x + c2) * x + c1) * x + c0 - value;
  const rising = f(hi) > 0;
  if (f(lo) > 0 === rising) return 0;
  // Newton's steps, halving the bracket wherever one would leave it.
  let x = (lo + hi) / 2;
  for (let step = Infinity; Math.abs(step) > tolerance;) {
    const y = f(x);
    if (y > 0 === rising) hi = x; else lo = x;
    const next = x - y / ((3 * c3 * x + 2 * c2) * x + c1);
    const to = next >= lo && next <= hi ? next : (lo + hi) / 2;
    step = to - x;
    x = to;
  }
  return x;
}
