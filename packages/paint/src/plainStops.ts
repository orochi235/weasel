/** A ramp as stops a plain blend can draw, as many as it takes to stay within a level or two of the ramp. */
import type { Ease, LinearPoint } from '@msb235/blits';
import { rgbaToHex } from './color';
import type { ColorSpace } from './colorSpaces';
import { rgbaBlender } from './mix';
import { colorSampler, placedStops, type ColorRamp } from './ramp';
import { rampBreaks, rampSamples, spanSteps, type RampSample } from './rampSamples';
import { clamp01, lerp } from './scalar';
import { apart, followSamples, SAME, type StopBlend } from './strays';

type Rgba = readonly [number, number, number, number];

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

/** What a target that blends color and alpha each on its own draws between two colors in `space`, as SVG and PDF do; the
 *  kit and CSS weigh each color by its alpha. Pass a transparent end through {@link lendColor} first where its color is
 *  the kit's, which never shows. */
export function straightBlend(space: ColorSpace): StopBlend {
  return (from, to) => {
    const blend = rgbaBlender([from[0], from[1], from[2], 1], [to[0], to[1], to[2], 1], space, 'shorter');
    return (u) => {
      const [r, g, b] = blend(u);
      return [clamp01(r), clamp01(g), clamp01(b), clamp01(lerp(from[3], to[3], u))];
    };
  };
}

/** `from` and `to` with a fully transparent one wearing the other's color, which is all of it a premultiplied blend
 *  between them shows; black where both are. */
export function lendColor(
  from: readonly [number, number, number, number],
  to: readonly [number, number, number, number],
): [from: readonly [number, number, number, number], to: readonly [number, number, number, number]] {
  if (from[3] === 0 && to[3] === 0) return [[0, 0, 0, 0], [0, 0, 0, 0]];
  if (from[3] === 0) return [[to[0], to[1], to[2], 0], to];
  return to[3] === 0 ? [from, [from[0], from[1], from[2], 0]] : [from, to];
}

/** What {@link straightBlend} draws from `from` to `to`, as samples `t` of the way between them that {@link hexBlend}
 *  draws alike: the first and last are the two colors. */
export function straightSamples(
  from: readonly [number, number, number, number],
  to: readonly [number, number, number, number],
  space: ColorSpace,
): RampSample<readonly [number, number, number, number]>[] {
  const ends = [{ t: 0, before: from, after: from }, { t: 1, before: to, after: to }];
  return followSamples(ends, straightBlend(space)(from, to), hexBlend(space), { span: 1, fixed: true });
}

/** `samples` with their colors in hex. */
export const hexSamples = (samples: readonly RampSample<Rgba>[]): RampSample[] =>
  samples.map(({ t, before, after }) => ({ t, before: rgbaToHex(before), after: rgbaToHex(after) }));

/** The most times an easing may turn back and still be followed, and how far it must go to have turned, a level. */
const MAX_TURNS = 256;
const TURN = 1 / 255;

/** Whether an easing in its plain form turns back and forth more often than stops can follow. */
export function isRestless(ease: Ease | undefined): boolean {
  const points: readonly LinearPoint[] = typeof ease === 'object' ? ease.linear ?? [] : [];
  if (points.length <= MAX_TURNS) return false;
  const values = points.map((point) => (typeof point === 'number' ? point : point[0]));
  // The farthest it has gone the way it is going, so a tremble smaller than a level is no turn.
  let far = values[0]!, way = 0, turns = 0;
  for (const v of values) {
    const back = Math.sign(v - far) !== way;
    if (back && Math.abs(v - far) < TURN) continue;
    if (back) turns++;
    way = Math.sign(v - far) || way;
    far = v;
  }
  return turns > MAX_TURNS;
}

/**
 * `ramp` over `span` as samples a target that only blends plainly between two stops can draw. `blend` is what it draws
 * between them, as {@link hexBlend} is for SVG and CSS. There are `steps` even samples, and one more wherever the blend
 * would stray from the ramp by over an 8-bit level: at each corner the gamut or an overshooting easing makes, along a
 * steep run, and on both sides of a jump. The target then shows the ramp to within about two levels. The way between two
 * stops gets a limited number of samples, so an easing that turns many times, or overshoots far in a polar space, can
 * stray further. One that turns back more than 256 times takes even samples alone.
 */
export function plainSamples(
  ramp: ColorRamp, blend: StopBlend, span: readonly [from: number, to: number] = [0, 1], steps: number = spanSteps(span[1] - span[0]),
): RampSample<readonly [number, number, number, number]>[] {
  return samplesUpTo(Infinity, ramp, blend, span, steps);
}

/** {@link plainSamples}, following the way between two stops only until it has more than `most` samples. */
export function samplesUpTo(most: number, ramp: ColorRamp, blend: StopBlend, span: readonly [from: number, to: number], steps: number): RampSample<Rgba>[] {
  const read = colorSampler(ramp), width = span[1] - span[0];
  const all = rampSamples(read, steps, rampBreaks(ramp.stops), span);
  for (const sample of all) {
    // A break the ramp runs on through was read a hair to either side, so it takes the color of its own place.
    if (sample.before !== sample.after && apart(sample.before, sample.after) <= SAME) sample.before = sample.after = read(sample.t);
  }
  // Each way between two stops is followed by itself, so many stops share no one limit.
  const stops = placedStops(ramp.stops), out = all.slice(0, 1);
  let part = all.slice(0, 1), next = 0;
  const passed = (t: number): boolean => next < stops.length && stops[next]!.offset <= t + SAME * width;
  while (passed(span[0])) next++;
  for (const sample of all.slice(1)) {
    part.push(sample);
    if (sample !== all.at(-1) && !passed(sample.t)) continue;
    const followed = isRestless(stops[next]?.ease) ? part : followSamples(part, read, blend, { span: width, most });
    for (const own of followed.slice(1)) out.push(own);
    part = [sample];
    while (passed(sample.t)) next++;
  }
  return out;
}
