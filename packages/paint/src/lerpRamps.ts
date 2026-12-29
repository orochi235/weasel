/** Two ramps that blend differently, as one list of stops that runs from the first to the second. */
import { rgbaToHex, tryParseColor } from './color';
import { mixStop } from './mixStop';
import type { GradientPaint, GradStop } from './paint';
import { hexBlend, isRestless, samplesUpTo } from './plainStops';
import { colorRampKey, colorSampler, placedStops, type ColorRamp } from './ramp';
import { BREAK_SIDE, spanSteps, type RampSample } from './rampSamples';
import { recentlyRead } from './recent';
import { clamp01, lerp } from './scalar';
import { apart, followSamples, LEVEL } from './strays';

type Rgba = readonly [number, number, number, number];

/** A stop's place and color in each of the two ramps. */
interface Paired {
  readonly places: readonly [number, number];
  readonly colors: readonly [Rgba, Rgba];
}

/** How many numbers {@link packed} writes a stop as: its two places, and its two colors' channels. */
const FIELDS = 10;

/** The room there is for pairs already sampled, in stops: 80 bytes each, so about 10 MB. A pair of two-stop ramps takes
 *  some 30, and a key the stops that would fill as many bytes. */
const MOST_STOPS = 2 ** 17;

/** Each pair of ramps already sampled, by the content of both, so that a tween of many steps samples them once. */
const pairOf = recentlyRead<Float64Array | null>(MOST_STOPS, (key, stops) => ((stops?.length ?? 0) + key.length / 8) / FIELDS);

const packed = (stops: readonly Paired[]): Float64Array =>
  Float64Array.from(stops.flatMap(({ places, colors: [a, b] }) => [...places, ...a, ...b]));

/** The most places a pair is given stops at, but for its own stops and breaks, which it always has. A canvas bakes a ramp
 *  into 256 texels, read at even places from 0 to 1, so this is four steps from each to the next. */
const MOST_PLACES = 1020;

/** `t` of the way between two ramps of as many stops that blend differently, as stops to blend in sRGB. There are as many
 *  at any `t`, each moving evenly. `null` where a color cannot be read. */
export function lerpRamps(a: GradientPaint, b: GradientPaint, t: number): GradStop[] | null {
  const opacity = [a.opacity ?? 1, b.opacity ?? 1] as const;
  const stops = pairOf(`${opacity.join(',')}\n${colorRampKey(a)}\n${colorRampKey(b)}`, () => {
    const paired = pairedStops(a, b, opacity);
    return paired && packed(paired);
  });
  return stops && Array.from({ length: stops.length / FIELDS }, (_, i) => {
    const [placeA, placeB, r0, g0, b0, a0, r1, g1, b1, a1] = stops.subarray(i * FIELDS, (i + 1) * FIELDS);
    return { offset: lerp(placeA!, placeB!, t), color: rgbaToHex(mixStop([r0!, g0!, b0!, a0!], [r1!, g1!, b1!, a1!], t, ...opacity)) };
  });
}

type Opacities = readonly [number, number];

function pairedStops(a: ColorRamp, b: ColorRamp, opacity: Opacities): Paired[] | null {
  const from = placedStops(a.stops), to = placedStops(b.stops);
  const read = (stops: readonly GradStop[]) => stops.map(({ color }) => tryParseColor(color));
  const [colorsA, colorsB] = [read(from), read(to)];
  if ([...colorsA, ...colorsB].includes(null)) return null;
  const ways = from.slice(1).map((_, i): Ways => [[a, from[i]!, from[i + 1]!], [b, to[i]!, to[i + 1]!]]);
  const across = sampledAcross(ways.map(withSpanBlend), MOST_PLACES, opacity);
  return from.flatMap((stop, i) => [
    ...(i > 0 ? pairedAcross(ways[i - 1]!, across[i - 1]!) : []),
    { places: [stop.offset, to[i]!.offset], colors: [colorsA[i]!, colorsB[i]!] } satisfies Paired,
  ]);
}

/** One way between two stops: the ramp it is in, and the two. */
type Way = readonly [ramp: ColorRamp, from: GradStop, to: GradStop];
/** The way between the same two stops in each ramp. */
type Ways = readonly [Way, Way];

const widthOf = ([, from, to]: Way): number => to.offset - from.offset;

/** A collapsed span draws no blend of its own, so it borrows the visible span's blend as it opens. */
function withSpanBlend([a, b]: Ways): Ways {
  const borrow = ([, from, to]: Way, [ramp, , otherTo]: Way): Way => [ramp, from, { ...to, ease: otherTo.ease }];
  if (widthOf(a) === 0 && widthOf(b) > 0) return [borrow(a, b), b];
  if (widthOf(b) === 0 && widthOf(a) > 0) return [a, borrow(b, a)];
  return [a, b];
}

/** How much of 0..1 the way between two stops may cover, wherever between its two ramps it is. */
const seenOf = ([[, a0, a1], [, b0, b1]]: Ways): number =>
  Math.max(0, clamp01(Math.max(a1.offset, b1.offset)) - clamp01(Math.min(a0.offset, b0.offset)));

/** Every one of `ways` sampled, at `most` places in all but for their breaks. Each has a share by how much of it is seen,
 *  and what some leave over goes to those that need more. One that needs more still takes even places instead, since places
 *  that follow its colors would crowd into turns too thin to be drawn. */
function sampledAcross(ways: readonly Ways[], most: number, opacity: Opacities): RampSample<Both>[][] {
  const broken = ways.map((way) => (way.some((one) => widthOf(one) > 0) ? brokenWay(way) : null));
  // Its own stops and breaks may be too many already.
  if (broken.reduce((sum, way) => sum + (way ? way.kept.length - 1 : 0), 0) >= most) return broken.map((way) => (way ? ownWay(way) : []));
  const out: RampSample<Both>[][] = ways.map(() => []);
  let open = ways.map((_, i) => i).filter((i) => broken[i] !== null), left = most;
  while (open.length > 0) {
    const seen = open.reduce((sum, i) => sum + seenOf(ways[i]!), 0);
    const over: number[] = [];
    let used = 0;
    for (const i of open) {
      const samples = sampledWay(ways[i]!, Math.max(1, Math.floor((left * seenOf(ways[i]!)) / (seen || 1))), opacity);
      if (samples === null) over.push(i);
      else used += (out[i] = samples).length - 1;
    }
    if (over.length === open.length) {
      for (const i of open) out[i] = evenWay(broken[i]!);
      break;
    }
    left -= used;
    open = over;
  }
  return out;
}

/** Every place either way needs, or their mix does, in both ramps' colors, or `null` for over `most` steps of them. */
function sampledWay([a, b]: Ways, most: number, opacity: Opacities): RampSample<Both>[] | null {
  const steps = spanSteps(Math.max(widthOf(a), widthOf(b)));
  const [x, y] = [readWay(a, steps, most + 1), readWay(b, steps, most + 1)];
  return x.samples.length > most + 1 || y.samples.length > most + 1 ? null : withMixed(x, y, most + 1, opacity);
}

/** Whether either ramp's color jumps at a sample. Sides less than a level apart are no jump: a steep run has those too. */
const isHard = ({ before, after }: RampSample<Both>): boolean => before.some((side, i) => apart(side, after[i]!) > LEVEL);

/** Two ways not followed any closer than their easings' own breaks. */
interface BrokenWay {
  /** Their ends, and each break where either jumps. */
  readonly kept: readonly RampSample<Both>[];
  /** Every other break: a corner, or a step too small to see by itself. */
  readonly rest: readonly RampSample<Both>[];
  /** The places inside that a canvas reads a ramp at, and even steps from each to the next. */
  readonly even: readonly number[];
  readonly at: (t: number) => Both;
}

function brokenWay([a, b]: Ways): BrokenWay {
  const [x, y] = [readWay(a, 1, 0), readWay(b, 1, 0)];
  const all = together(x, y), last = all.length - 1;
  // The last sample is an end wherever it is: a break a hair before 1 has taken 1's place.
  const isEnd = (i: number): boolean => i === 0 || i === last;
  const kept = all.flatMap((sample, i) => (isHard(sample) ? [sample] : isEnd(i) ? [{ ...sample, after: sample.before }] : []));
  const [from, to] = [lerp(a[1].offset, b[1].offset, 0.5), lerp(a[2].offset, b[2].offset, 0.5)];
  const even: number[] = [];
  for (let k = Math.ceil(clamp01(from) * MOST_PLACES); k <= clamp01(to) * MOST_PLACES; k++) {
    const t = (k / MOST_PLACES - from) / (to - from);
    if (t > 0 && t < 1 && !kept.some((sample) => Math.abs(sample.t - t) <= NEAR)) even.push(t);
  }
  return { kept, rest: all.filter((sample, i) => !isEnd(i) && !isHard(sample)), even, at: (t) => [x.at(t), y.at(t)] };
}

const inOrder = (a: readonly RampSample<Both>[], b: readonly RampSample<Both>[]): RampSample<Both>[] => [...a, ...b].sort((p, q) => p.t - q.t);

/** A way at what it has to keep and at every even place. */
function evenWay({ kept, even, at }: BrokenWay): RampSample<Both>[] {
  return inOrder(kept, even.map((t) => {
    const colors = at(t);
    return { t, before: colors, after: colors };
  }));
}

/** A way at all of its breaks, or at even places where those take fewer stops than its lesser breaks would. */
function ownWay(way: BrokenWay): RampSample<Both>[] {
  const stops = way.rest.reduce((sum, { before, after }) => sum + (before === after ? 1 : 2), 0);
  return stops > way.even.length ? evenWay(way) : inOrder(way.kept, way.rest);
}

/** `samples` of the way between two stops in each ramp as stops inside it. */
function pairedAcross([a, b]: Ways, samples: readonly RampSample<Both>[]): Paired[] {
  const pair = (at: number, colors: Both): Paired => ({ places: [lerp(a[1].offset, a[2].offset, at), lerp(b[1].offset, b[2].offset, at)], colors });
  return samples.flatMap(({ t, before, after }, i) => {
    const last = i === samples.length - 1, hard = before !== after;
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

function readWay([{ interpolate, hue }, from, to]: Way, steps: number, most: number): ReadWay {
  const ramp: ColorRamp = { stops: [{ offset: 0, color: from.color }, { ...to, offset: 1 }], interpolate, hue };
  return { at: colorSampler(ramp), samples: samplesUpTo(most, ramp, BLEND, [0, 1], steps), restless: isRestless(to.ease) };
}

const BLEND = hexBlend('rgb');

/** How far from the first ramp to the second their mix is followed at. Mixed through OKLab, two colors that each run
 *  straight do not, and most of all beside either end. */
const SHARES = [0.5, 0.1, 0.9];

type Both = Paired['colors'];

/** The places two ways are sampled at together, with both colors to either side of each, and those their mix needs besides,
 *  or `null` for more than `most` of them. */
function withMixed(a: ReadWay, b: ReadWay, most: number, opacity: Opacities): RampSample<Both>[] | null {
  const both = (t: number): Both => [a.at(t), b.at(t)];
  let all = together(a, b);
  if (all.length > most) return null;
  if (a.restless || b.restless) return all;
  for (const share of SHARES) {
    const mix = ([x, y]: Both): Rgba => mixStop(x, y, share, ...opacity);
    const known = new Map(all.map((sample) => {
      const before = mix(sample.before);
      return [{ t: sample.t, before, after: sample.after === sample.before ? before : mix(sample.after) }, sample];
    }));
    // Colors that hold still at this share may move at another, so no sample is given one color for its neighbor's.
    all = followSamples([...known.keys()], (t) => mix(both(t)), BLEND, { span: 1, most, fixed: true }).map((sample) => {
      const own = known.get(sample);
      if (own) return own;
      const { t } = sample, before = both(t);
      return sample.before === sample.after ? { t, before, after: before } : { t, before: both(t - 2 * BREAK_SIDE), after: both(t + 2 * BREAK_SIDE) };
    });
    if (all.length > most) return null;
  }
  return all;
}

/** Two places nearer than this are one: a break is read this far to either side. */
const NEAR = 3 * BREAK_SIDE;

/** Every place either way is sampled at. Between its own samples a way runs on, so it has one color there. */
function together(a: ReadWay, b: ReadWay): RampSample<Both>[] {
  const places: number[] = [];
  for (const t of [...a.samples.map((s) => s.t), ...b.samples.map((s) => s.t)].sort((x, y) => x - y)) {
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
