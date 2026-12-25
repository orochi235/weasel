/** A ramp as stops a plain blend can draw, as many as it takes to stay within a level or two of the ramp. */
import { rgbaToHex } from './color';
import type { ColorSpace } from './colorSpaces';
import { plainEase } from './ease';
import { rgbaBlender } from './mix';
import { colorSampler, type ColorRamp } from './ramp';
import { rampBreaks, rampSamples, spanSteps, type RampSample } from './rampSamples';
import { clamp01, lerp } from './scalar';

type Rgba = readonly [number, number, number, number];

/** What a gradient with no easing draws between two of its stops: a reader of straight RGBA, `u` of the way across. */
export type StopBlend = (
  from: readonly [number, number, number, number],
  to: readonly [number, number, number, number],
) => (u: number) => readonly [number, number, number, number];

/** How far a plain blend may stray before it is given another stop, in premultiplied channels of 0..1. */
const TOLERANCE = 1 / 255;

/** Two colors nearer than this are one, read either side of a place. */
const SAME = 1e-6;

/** Where between two stops the blend is held to the ramp. A color bent by the gamut's edge can stray beside either end
 *  alone, so the places crowd there. */
const PROBES = [0.05, 0.15, 0.25, 0.375, 0.5, 0.625, 0.75, 0.85, 0.95, 1] as const;
/** Two of those whose colors are this far apart have three more places between them. */
const FAR = 8 / 255;

/** The most times one interval is cut, and the narrowest one that is, as a share of the span. */
const MAX_DEPTH = 24;
const NARROWEST = 1e-6;
/** How near a jump is found, as a share of the span. */
const JUMP_WIDTH = 1e-9;
/** How near the edge of the gamut is found, as a share of the interval. */
const EDGE_WIDTH = 1 / 1024;
/** No ramp gets another round of stops once it has this many, or this many times those it began with. */
const ENOUGH = 512;
const ENOUGH_TIMES = 4;
/** An easing with more points than this is not followed: each read of one costs as many steps. */
const MAX_POINTS = 4096;

/** How far apart two colors are, premultiplied, since two with no alpha look alike. */
function apart(a: Rgba, b: Rgba): number {
  let most = Math.abs(a[3] - b[3]);
  for (let i = 0; i < 3; i++) most = Math.max(most, Math.abs(a[i]! * a[3] - b[i]! * b[3]));
  return most;
}

/** What a gradient in `space` draws between two stops written as hex colors, as SVG and CSS stops are. */
export function hexBlend(space: ColorSpace): StopBlend {
  const written = (color: Rgba) => color.map((v) => clamp01(Math.round(v * 255) / 255)) as unknown as Rgba;
  return (from, to) => {
    const blend = rgbaBlender(written(from), written(to), space, 'shorter');
    return (u) => {
      const color = blend(u);
      for (let i = 0; i < 4; i++) color[i] = clamp01(color[i]!);
      return color;
    };
  };
}

/** `samples` with their colors in hex. */
export const hexSamples = (samples: readonly RampSample<Rgba>[]): RampSample[] =>
  samples.map(({ t, before, after }) => ({ t, before: rgbaToHex(before), after: rgbaToHex(after) }));

interface Probe {
  readonly u: number;
  readonly color: Rgba;
}

/** Where `read` jumps between two probes, to within `width`, or `null` where it only runs steep. */
function jumpBetween(read: (u: number) => Rgba, from: Probe, to: Probe, width: number): { u: number; before: Rgba; after: Rgba } | null {
  while (apart(from.color, to.color) > 2 * TOLERANCE) {
    const u = (from.u + to.u) / 2;
    if (to.u - from.u <= width) return { u, before: from.color, after: to.color };
    const half = { u, color: read(u) };
    if (apart(from.color, half.color) > apart(half.color, to.color)) to = half;
    else from = half;
  }
  return null;
}

/** The place `off` is largest between `lo` and `hi`, by golden sections. */
function worstPlace(off: (u: number) => number, lo: number, hi: number): number {
  const golden = (Math.sqrt(5) - 1) / 2;
  let [x, y] = [lerp(hi, lo, golden), lerp(lo, hi, golden)];
  let [atX, atY] = [off(x), off(y)];
  for (let i = 0; i < 8; i++) {
    if (atX > atY) {
      [hi, y, atY] = [y, x, atX];
      atX = off(x = lerp(hi, lo, golden));
    } else {
      [lo, x, atX] = [x, y, atY];
      atY = off(y = lerp(lo, hi, golden));
    }
  }
  return atX > atY ? x : y;
}

/** Which channels of `color` are at an end of their range, as bits. */
function clipped(color: Rgba): number {
  let bits = 0;
  for (let i = 0; i < 3; i++) bits |= (color[i]! <= SAME ? 1 : color[i]! >= 1 - SAME ? 2 : 0) << (2 * i);
  return bits;
}

/** Each place between two of `probes` where `read` meets or leaves the edge of the gamut. The ramp and its blend turn
 *  there, and not together, so they can part between probes that agree. */
function edgesBetween(read: (u: number) => Rgba, probes: readonly Probe[]): number[] {
  return probes.slice(1).flatMap((to, i) => {
    const from = probes[i]!, start = clipped(from.color);
    if (clipped(to.color) === start) return [];
    let [lo, hi] = [from.u, to.u];
    while (hi - lo > EDGE_WIDTH) {
      const u = (lo + hi) / 2;
      if (clipped(read(u)) === start) lo = u;
      else hi = u;
    }
    return [hi];
  });
}

/** What `read` gives at each place the blend is held to it, `u` of the way from `from` to `to`. */
function probe(read: (u: number) => Rgba, from: Rgba, to: Rgba): Probe[] {
  let last: Probe = { u: 0, color: from };
  const out = [last];
  for (const u of PROBES) {
    const next: Probe = { u, color: u === 1 ? to : read(u) };
    if (apart(last.color, next.color) > FAR) {
      for (const f of [0.25, 0.5, 0.75]) {
        const between = lerp(last.u, u, f);
        out.push({ u: between, color: read(between) });
      }
    }
    out.push(last = next);
  }
  return out;
}

/** The stop to add between `from` and `to`, or `null` where they need none. Where the ramp hardly changes between them
 *  and the blend still strays, as at a fold in the gamut, they are given its one color instead. */
function stopBetween(readAt: (t: number) => Rgba, blend: StopBlend, from: RampSample<Rgba>, to: RampSample<Rgba>, span: number): RampSample<Rgba> | null {
  const width = to.t - from.t;
  if (width < NARROWEST * span) return null;
  const read = (u: number): Rgba => readAt(from.t + width * u);
  const stop = (u: number, before: Rgba, after = before): RampSample<Rgba> => ({ t: from.t + width * u, before, after });
  const probes = probe(read, from.after, to.before);
  for (let i = 1; i < probes.length; i++) {
    const jump = jumpBetween(read, probes[i - 1]!, probes[i]!, (JUMP_WIDTH * span) / width);
    if (jump) return stop(jump.u, jump.before, jump.after);
  }
  const drawn = blend(from.after, to.before);
  const drawnProbes = probes.map(({ u }): Probe => ({ u, color: drawn(u) }));
  const strays = probes.map(({ color }, i) => (i === 0 || i === probes.length - 1 ? 0 : apart(drawnProbes[i]!.color, color)));
  const most = Math.max(...strays);
  if (most <= TOLERANCE) {
    const off = (u: number) => apart(drawn(u), read(u));
    const edge = [...edgesBetween(read, probes), ...edgesBetween(drawn, drawnProbes)].find((u) => off(u) > TOLERANCE);
    return edge === undefined ? null : stop(edge, read(edge));
  }
  const middle = read(0.5);
  if (probes.every(({ color }) => apart(color, middle) <= TOLERANCE)) {
    from.after = to.before = middle;
    return null;
  }
  const worst = strays.indexOf(most);
  const u = worstPlace((v) => apart(drawn(v), read(v)), Math.max(1 / 64, probes[worst - 1]!.u), Math.min(63 / 64, probes[worst + 1]!.u));
  return stop(u, read(u));
}

/**
 * {@link rampSamples} of any reader of colors, with a stop added wherever `blend` would stray from it by more than one
 * 8-bit level, until every place it is held to agrees.
 */
export function followSamples(
  read: (t: number) => Rgba, blend: StopBlend, breaks: readonly number[], span: readonly [from: number, to: number], steps: number,
): RampSample<Rgba>[] {
  let all = rampSamples(read, steps, breaks, span);
  for (const sample of all) {
    // A break the ramp runs on through was read a hair to either side, so it takes the color of its own place.
    if (sample.before !== sample.after && apart(sample.before, sample.after) <= SAME) sample.before = sample.after = read(sample.t);
  }
  const settled = new Set<RampSample<Rgba>>();
  const enough = Math.max(ENOUGH, ENOUGH_TIMES * all.length);
  for (let depth = 0; depth < MAX_DEPTH && all.length < enough; depth++) {
    const next = [all[0]!];
    for (const to of all.slice(1)) {
      const from = next.at(-1)!;
      const added = settled.has(from) ? null : stopBetween(read, blend, from, to, span[1] - span[0]);
      if (added) next.push(added);
      else settled.add(from);
      next.push(to);
    }
    if (next.length === all.length) break;
    all = next;
  }
  return all;
}

const endless = (ease: unknown): boolean => {
  const plain = plainEase(ease);
  return typeof plain === 'object' && 'linear' in plain && (plain.linear?.length ?? 0) > MAX_POINTS;
};

/**
 * `ramp` over `span` as samples a target that only blends plainly between two stops can draw. `blend` is what it draws
 * between them, as {@link hexBlend} is for SVG and CSS. There are `steps` even samples, and one more wherever the blend
 * would stray from the ramp by over an 8-bit level: at each corner the gamut or an overshooting easing makes, along a
 * steep run, and on both sides of a jump. The target then shows the ramp to within about two levels, short of an easing
 * that turns more often than can be seen.
 */
export function plainSamples(
  ramp: ColorRamp, blend: StopBlend, span: readonly [from: number, to: number] = [0, 1], steps: number = spanSteps(span[1] - span[0]),
): RampSample<readonly [number, number, number, number]>[] {
  const [read, breaks] = [colorSampler(ramp), rampBreaks(ramp.stops)];
  if (ramp.stops.some((stop) => typeof stop !== 'string' && endless(stop.ease))) return rampSamples(read, steps, breaks, span);
  return followSamples(read, blend, breaks, span, steps);
}
