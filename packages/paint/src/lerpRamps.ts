/** Two ramps that blend differently, as one list of stops that runs from the first to the second. */
import { rgbaToHex, tryParseColor } from './color';
import { mixColor } from './mix';
import type { GradStop } from './paint';
import { hexBlend, isRestless, plainSamples } from './plainStops';
import { colorRampKey, colorSampler, placedStops, type ColorRamp } from './ramp';
import { BREAK_SIDE, spanSteps, type RampSample } from './rampSamples';
import { lerp } from './scalar';
import { followSamples } from './strays';

type Rgba = readonly [number, number, number, number];

/** A stop's place and color in each of the two ramps. */
interface Paired {
  readonly places: readonly [number, number];
  readonly colors: readonly [Rgba, Rgba];
}

/** Two ramps' stops by the content of both, so that a tween of many steps finds them once. Dropped whole when full. */
let known = new Map<string, readonly Paired[] | null>();
const MOST_KNOWN = 32;

/** `t` of the way between two ramps of as many stops that blend differently, as stops to blend in sRGB. There are as many
 *  at any `t`, each moving evenly. `null` where a color cannot be read. */
export function lerpRamps(a: ColorRamp, b: ColorRamp, t: number): GradStop[] | null {
  const key = `${colorRampKey(a)}\n${colorRampKey(b)}`;
  let stops = known.get(key);
  if (stops === undefined) {
    if (known.size >= MOST_KNOWN) known = new Map();
    known.set(key, stops = pairedStops(a, b));
  }
  return stops && stops.map(({ places, colors }) => ({ offset: lerp(places[0], places[1], t), color: rgbaToHex(mixColor(colors[0], colors[1], t)) }));
}

function pairedStops(a: ColorRamp, b: ColorRamp): Paired[] | null {
  const from = placedStops(a.stops), to = placedStops(b.stops);
  const read = (stops: readonly GradStop[]) => stops.map(({ color }) => tryParseColor(color));
  const [colorsA, colorsB] = [read(from), read(to)];
  const out: Paired[] = [];
  for (let i = 0; i < from.length; i++) {
    const colors = [colorsA[i], colorsB[i]] as const;
    if (!colors[0] || !colors[1]) return null;
    if (i > 0) out.push(...pairedAcross([a, from[i - 1]!, from[i]!], [b, to[i - 1]!, to[i]!]));
    out.push({ places: [from[i]!.offset, to[i]!.offset], colors: [colors[0], colors[1]] });
  }
  return out;
}

/** One way between two stops: the ramp it is in, and the two. */
type Way = readonly [ramp: ColorRamp, from: GradStop, to: GradStop];

/** The stops inside one way in each ramp: every place that either needs, or their mix does, in both ramps' colors. */
function pairedAcross(a: Way, b: Way): Paired[] {
  const width = ([, from, to]: Way) => to.offset - from.offset;
  if (width(a) === 0 && width(b) === 0) return [];
  const steps = spanSteps(Math.max(width(a), width(b)));
  const pair = (at: number, colors: Paired['colors']): Paired =>
    ({ places: [lerp(a[1].offset, a[2].offset, at), lerp(b[1].offset, b[2].offset, at)], colors });
  return withMixed(readWay(a, steps), readWay(b, steps)).flatMap(({ t, before, after }, i, all) => {
    const last = i === all.length - 1, hard = before !== after;
    return [
      ...(i > 0 && (!last || hard) ? [pair(t, before)] : []),
      // Past the first stop rather than at it, where the last color wins and the stop's own has to.
      ...(!last && hard ? [pair(i === 0 ? BREAK_SIDE : t, after)] : []),
    ];
  });
}

/** One way as a ramp of its own over 0..1: a reader of it, and the samples a blend in sRGB draws it by. */
interface ReadWay {
  readonly at: (t: number) => Rgba;
  readonly samples: readonly RampSample<Rgba>[];
  readonly restless: boolean;
}

function readWay([{ interpolate, hue }, from, to]: Way, steps: number): ReadWay {
  const ramp: ColorRamp = { stops: [{ offset: 0, color: from.color }, { ...to, offset: 1 }], interpolate, hue };
  return { at: colorSampler(ramp), samples: plainSamples(ramp, BLEND, [0, 1], steps), restless: isRestless(to.ease) };
}

const BLEND = hexBlend('rgb');

/** How far from the first ramp to the second their mix is followed at. Mixed through OKLab, two colors that each run
 *  straight do not, and most of all beside either end. */
const SHARES = [0.5, 0.1, 0.9];

type Both = Paired['colors'];

/** The places two ways are sampled at together, with both colors to either side of each, and those their mix needs besides. */
function withMixed(a: ReadWay, b: ReadWay): RampSample<Both>[] {
  const both = (t: number): Both => [a.at(t), b.at(t)];
  let all = together(a, b);
  if (a.restless || b.restless) return all;
  for (const share of SHARES) {
    const mix = ([x, y]: Both): Rgba => mixColor(x, y, share);
    const known = new Map(all.map((sample) => {
      const before = mix(sample.before);
      return [{ t: sample.t, before, after: sample.after === sample.before ? before : mix(sample.after) }, sample];
    }));
    all = followSamples([...known.keys()], (t) => mix(both(t)), BLEND, 1).map((sample) => {
      const own = known.get(sample);
      if (own) return own;
      const { t } = sample, before = both(t);
      return sample.before === sample.after ? { t, before, after: before } : { t, before: both(t - 2 * BREAK_SIDE), after: both(t + 2 * BREAK_SIDE) };
    });
  }
  return all;
}

/** Two places nearer than this are one: a break is read this far to either side. */
const NEAR = 3 * BREAK_SIDE;

/** Every place either way is sampled at. Between its own samples a way runs on, so it has one color there. */
function together(a: ReadWay, b: ReadWay): RampSample<Both>[] {
  const places: number[] = [];
  for (const { t } of [...a.samples, ...b.samples].sort((x, y) => x.t - y.t)) {
    if (places.length === 0 || t - places.at(-1)! > NEAR) places.push(t);
  }
  const [ofA, ofB] = [sidesAt(a, places), sidesAt(b, places)];
  return places.map((t, i) => {
    const [x, y] = [ofA[i]!, ofB[i]!], before: Both = [x.before, y.before];
    return { t, before, after: x.before === x.after && y.before === y.after ? before : [x.after, y.after] };
  });
}

/** The color to either side of each of `places`. */
function sidesAt({ at, samples }: ReadWay, places: readonly number[]): Pick<RampSample<Rgba>, 'before' | 'after'>[] {
  let i = 0;
  return places.map((place) => {
    while (i < samples.length && samples[i]!.t < place - NEAR) i++;
    const own = samples[i];
    if (own && own.t <= place + NEAR) return own;
    const color = at(place);
    return { before: color, after: color };
  });
}
