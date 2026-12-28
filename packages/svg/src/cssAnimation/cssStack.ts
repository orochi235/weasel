/**
 * The clip tracks of the CSS animations of one property of one element. An animation shows from its delay to its end,
 * and past either where it fills there. One alone is keyed with the element's own value around that. Of several, the
 * last in the list that is showing covers those before it, or adds onto them, and what it covers shows again once it
 * lets go; one that starts or ends at what is beneath it is weighed over it (`cssMix`). A hold lies over those that joined its target before it, whatever their order in the clip, so time is cut
 * wherever what shows changes: each stretch is a nested timeline holding just what shows there, from the bottom up.
 */
import type { ClipKey, ClipSampledTrack, ClipTimelineTrack, ClipTrack } from '@weasel-js/animator';
import type { CssAnimation, CssComposition } from './cssTiming';
import { endValue, firstValue, fromLastPeriod, keysOf, periodKeys, periodOf, repeatsOf, valueAtZero, type Blend, type Stop } from './cssKeys';
import { leftBy, mixable, mixLayers, type Mix } from './cssMix';
import { commonTransformType, recastTransform } from './cssTransformTrack';
import { FOREVER } from '../smil/smilLayout';
import { weighed } from '../smil/weighed';
import { addValues, dashesAlike, sameShape, type SmilValue } from '../smil/smilValues';

/** Where a looping track starts, how long one period of it is, and whether it shows its first value before it starts,
 *  as one filling backwards does. */
export interface CssLoop { begin: number; period: number; backwards: boolean }

type Composites = Exclude<CssComposition, 'replace'>;

/** How each of `stops` composites onto the element's own value as `a` runs them; one that is that value replaces. */
export const compositionsOf = (stops: readonly Stop[], a: CssAnimation): CssComposition[] =>
  stops.map((s) => (s.under ? 'replace' : s.composition ?? a.composition));

/** The first of `by` that composites. */
export const firstCompositing = (by: readonly CssComposition[]): Composites | undefined => by.find((c): c is Composites => c !== 'replace');

/** What a property's stops come to: the values at each, the stops themselves, and the value shown where the animation is
 *  not, for a transform the empty list where SMIL's shows there, and for a `fill` or a `stroke` where the element's own is
 *  no color. */
export interface Moved extends Blend {
  target: string; values: SmilValue[]; stops: Stop[]; rest: SmilValue | null;
  /** Whether it adds onto another animation of its property. */
  adds?: boolean;
  /** How its first keyframe that composites does; undefined where each replaces. */
  composites?: Composites;
  /** Whether its values are dash patterns as read, whose lengths may differ until {@link onOneShape} brings them to one. */
  dashes?: boolean;
  /** For a transform, the type its values are of. */
  type?: string;
  /** For a transform, whether its values take up the element's own. */
  joins?: boolean;
  /** Where its keyframes give no value at 0% or 100%, what it shows over another animation of the property; null where
   *  that is nothing a weight can give. `values` start or end at the element's own there. */
  mix?: Mix | null;
}

/** One animation of a property, and when it shows. */
export interface Layer { a: CssAnimation; moved: Moved; from: number; to: number }

/** The tracks of one property, with the loop of each that runs forever by itself, and whether any goes on for good. */
export interface PropertyTracks { tracks: ClipTrack[]; loops: Map<ClipTrack, CssLoop>; endless: boolean }

const STEP: ClipKey['easing'] = { steps: 1 };

const fillsBackwards = (a: CssAnimation): boolean => a.fill === 'backwards' || a.fill === 'both';
const fillsForwards = (a: CssAnimation): boolean => a.fill === 'forwards' || a.fill === 'both';
const runsForever = (a: CssAnimation): boolean => !a.paused && a.duration > 0 && !Number.isFinite(a.iterations);

/** When `a` shows, in ms from the start; null where it never does. */
export function showingOf(a: CssAnimation): { from: number; to: number } | null {
  const active = a.duration > 0 ? a.duration * a.iterations : 0;
  const waits = a.delay > 0;
  if (a.paused) return (waits ? fillsBackwards(a) : -a.delay < active || fillsForwards(a)) ? { from: 0, to: Infinity } : null;
  const from = fillsBackwards(a) ? 0 : Math.max(0, a.delay);
  const to = fillsForwards(a) ? Infinity : Math.max(0, a.delay + active);
  return from < to ? { from, to } : null;
}

/** An animation's keys from its delay to its end, and what it shows before them where it fills backwards. A run forever
 *  is one period from 0, or from where a negative delay starts it; a finite run of many periods loops them in `loop`,
 *  a nested timeline, before its keys lay out the last. */
interface Run {
  keys: ClipKey[]; first: SmilValue; end: number; loop?: ClipTimelineTrack;
  /** What holds `first` through the delay of a run that loops, where its loop's first frame shows another value. */
  lead?: ClipTimelineTrack;
}

const labelOf = (id: string, { a }: Layer): string => `#${id} ${a.name}`;

const sampledOf = (id: string, layer: Layer, keys: ClipKey[]): ClipSampledTrack => ({
  kind: 'sampled', label: labelOf(id, layer), target: layer.moved.target, keys,
  ...(layer.moved.interpolate ? { interpolate: layer.moved.interpolate } : {}), ...(layer.moved.adds ? { composite: 'add' as const } : {}),
});

/** The one value a paused animation stands at. */
function pausedValue({ a, moved }: Layer): SmilValue {
  const { values, stops } = moved;
  if (a.delay > 0) return firstValue(values, stops, a, moved);
  const running = a.duration > 0 && -a.delay < a.duration * a.iterations;
  return (running ? valueAtZero : endValue)(values, stops, a, moved);
}

/** What holds `value` on `layer`'s target from 0 until `to`. */
const heldUntil = (id: string, layer: Layer, value: SmilValue, to: number): ClipTimelineTrack =>
  ({ kind: 'timeline', label: labelOf(id, layer), at: 0, window: [0, to], timeline: { tracks: [sampledOf(id, layer, [{ t: 0, value }, { t: to, value }])], duration: to } });

/** What holds the first value of `keys`, a looping run's, through the delay `layer` fills, where they start on another. */
function leadOf(id: string, layer: Layer, keys: readonly ClipKey[]): ClipTimelineTrack | undefined {
  const { from, a: { delay } } = layer;
  if (from > 0 || !(delay > 0) || keys[1]?.t !== keys[0].t) return undefined;
  return heldUntil(id, layer, keys[0].value as SmilValue, delay);
}

function runOf(id: string, layer: Layer): Run {
  const { moved } = layer;
  const a = layer.a.paused || !(layer.a.duration > 0) ? layer.a : fromLastPeriod(layer.a);
  const { values, stops } = moved;
  if (a.paused) {
    const value = pausedValue(layer);
    return { keys: [{ t: 0, value }], first: value, end: 0 };
  }
  if (!(a.duration > 0)) {
    const end = Math.max(0, a.delay);
    return { keys: [{ t: end, value: endValue(values, stops, a, moved) }], first: firstValue(values, stops, a, moved), end };
  }
  if (runsForever(a)) {
    const { keys } = keysOf(values, stops, { ...a, delay: Math.min(0, a.delay) }, moved);
    const lead = leadOf(id, layer, keys);
    return { keys, first: keys[0].value as SmilValue, end: Infinity, ...(lead ? { lead } : {}) };
  }
  const repeats = repeatsOf(a);
  const { keys, end } = keysOf(values, stops, repeats?.tail ?? a, moved);
  if (!repeats) return { keys, first: keys[0].value as SmilValue, end };
  const period = periodKeys(values, stops, a, moved);
  const lead = leadOf(id, layer, period);
  // Through its delay the loop shows its first frame, or lets go where that is not what the animation shows there.
  const loop: ClipTimelineTrack = {
    kind: 'timeline', label: labelOf(id, layer), at: repeats.at, loop: repeats.loops, window: [lead ? a.delay : layer.from, repeats.tail.delay],
    timeline: { tracks: [sampledOf(id, layer, period)], duration: periodOf(a) },
  };
  return { keys, first: keys[0].value as SmilValue, end, loop, ...(lead ? { lead } : {}) };
}

/** `run`'s keys led by the value `before` them, from 0. */
function ledBy(run: Run, before: SmilValue): ClipKey[] {
  const [first, ...others] = run.keys;
  return [{ t: 0, value: before }, before === first.value ? first : { ...first, easing: STEP }, ...others];
}

/** Whether `run` leaves the time before its keys to a value of its own or the element's. */
const waitsFirst = (run: Run): boolean => !run.loop && Number.isFinite(run.end) && run.keys[0].t > 0;

/** What `run` plays before its keys. */
const loopsOf = ({ lead, loop }: Run): ClipTimelineTrack[] => [lead, loop].filter((t) => t !== undefined);

/** One animation alone on its property: its run, with the element's own value wherever it does not show, the time before
 *  it included, since a seek back there finds what the end left. A run forever leaves its delay with no value, which
 *  `covers` gives one, and no end to leave any. */
function aloneTracks(id: string, layer: Layer, covers: boolean): PropertyTracks {
  const { a, moved, from, to } = layer;
  // The element's own value has no form here, so its target is let go to show it.
  if ((moved.rest === null && (Number.isFinite(to) || from > 0)) || (covers && runsForever(a) && from > 0)) return stackedTracks(id, [layer], moved.rest);
  const run = runOf(id, layer);
  if (runsForever(a) && run.lead) return { tracks: layerTracks(id, layer, run, FOREVER), loops: new Map(), endless: true };
  const before = from === 0 ? run.first : moved.rest;
  const keys = waitsFirst(run) && before !== null ? ledBy(run, before) : run.keys;
  if (Number.isFinite(to)) keys.push({ t: run.end, value: moved.rest, easing: STEP });
  const track = sampledOf(id, layer, keys);
  const loops = new Map<ClipTrack, CssLoop>();
  if (runsForever(a)) loops.set(track, { begin: Math.max(0, a.delay), period: periodOf(a), backwards: fillsBackwards(a) });
  const waiting = run.loop && from > 0 && moved.rest !== null ? [heldUntil(id, layer, moved.rest, from)] : [];
  return { tracks: [...waiting, ...loopsOf(run), track], loops, endless: false };
}

/** The tracks of `layer` for the stretches it shows in, held on past its end to `until` where it fills forwards. */
function layerTracks(id: string, layer: Layer, run: Run, until: number): ClipTrack[] {
  const { a, from, to } = layer;
  if (runsForever(a)) {
    const at = Math.max(0, a.delay);
    return [...loopsOf(run), {
      kind: 'timeline', label: labelOf(id, layer), at, loop: true, ...(run.lead ? { window: [at, null] } : {}),
      timeline: { tracks: [sampledOf(id, layer, run.keys)], duration: periodOf(a) },
    }];
  }
  const keys = waitsFirst(run) && from === 0 ? ledBy(run, run.first) : [...run.keys];
  if (to === Infinity && run.end < until) keys.push({ t: until, value: keys.at(-1)!.value, easing: STEP });
  return [...loopsOf(run), sampledOf(id, layer, keys)];
}

/** Those of `layers` that show from `from` to `to`, a stretch none starts or ends within: the last that covers what is
 *  under it, and what adds onto it or mixes with it. */
function shownIn(layers: readonly Layer[], from: number, to: number): Layer[] {
  const on = layers.filter((l) => l.from <= from && l.to >= to);
  return on.slice(Math.max(0, on.map((l) => l.moved.adds !== true && !l.moved.mix).lastIndexOf(true)));
}

/** Those of `layers` the last of them ever shows over. */
function beneathLast(layers: readonly Layer[]): Layer[] {
  const last = layers.at(-1)!;
  const under = stretchesOf(layers.flatMap((l) => [l.from, l.to])).flatMap(({ from, to }) => {
    const shown = shownIn(layers, from, to);
    return shown.at(-1) === last ? shown.slice(0, -1) : [];
  });
  return layers.filter((l) => under.includes(l));
}

/** The stretches `at` and 0 cut time into, the last going on for good. */
function stretchesOf(at: readonly number[]): { from: number; to: number }[] {
  const cuts = [...new Set([0, ...at.filter((t) => Number.isFinite(t) && t > 0)])].sort((x, y) => x - y);
  return cuts.map((from, i) => ({ from, to: cuts[i + 1] ?? Infinity }));
}

/** `layers` of a transform with their values as one type, so they share a target; any others as they are. */
function onOneTarget(id: string, layers: readonly Layer[]): Layer[] {
  const types = layers.flatMap(({ moved }) => [moved.type ?? [], moved.mix?.type ?? []].flat());
  if (types.length === 0) return [...layers];
  const type = commonTransformType(types);
  return layers.map((layer): Layer => {
    const { moved } = layer;
    const recast = (v: SmilValue, from = moved.type!): SmilValue => recastTransform(from, type, v as number[]);
    const mix = moved.mix && { ...moved.mix, type, values: moved.mix.values.map((v) => recast(v, moved.mix!.type)) };
    return { ...layer, moved: { ...moved, type, target: `${id}.transform.${type}`, values: moved.values.map((v) => recast(v)), rest: moved.rest && recast(moved.rest), mix } };
  });
}

/** `layers` of a dash pattern with their values and rest as one length, so they share a target; any others as they are. */
function onOneShape(layers: readonly Layer[]): readonly Layer[] {
  if (!layers.some((l) => l.moved.dashes)) return layers;
  // The rest is the element's own, so every layer has the same.
  const alike = dashesAlike(layers.flatMap(({ moved }) => [...moved.values, ...(moved.mix?.values ?? [])]), layers[0].moved.rest);
  let at = 0;
  return layers.map((layer): Layer => {
    const { mix } = layer.moved;
    const values = alike.values.slice(at, at += layer.moved.values.length);
    const mixes = mix && { ...mix, values: alike.values.slice(at, at += mix.values.length) };
    return { ...layer, moved: { ...layer.moved, values, rest: alike.rest, lerps: sameShape(values), mix: mixes } };
  });
}

/** The tracks `given`, the animations of one property of `#id` in the order its list has them, come to. `covers` where
 *  they hold a value at every time, for a SMIL animation beneath them that the element's own CSS keeps from showing. */
export function propertyTracks(id: string, given: readonly Layer[], warn: (message: string) => void, covers = false): PropertyTracks {
  const layers = mixable(id, given, beneathLast, warn);
  const seen = new Set(stretchesOf(layers.flatMap((l) => [l.from, l.to])).flatMap(({ from, to }) => shownIn(layers, from, to)));
  const kept = onOneShape(layers.filter((l) => seen.has(l)));
  if (kept.length === 1) return aloneTracks(id, kept[0], covers);
  const stacked = onOneTarget(id, kept);
  // An animation that adds has no value of the element's own; the lowest never adds.
  return stackedTracks(id, stacked, (stacked[0].moved.adds ? layers : stacked)[0].moved.rest);
}

/** The runs of a layer that mixes with what is under it: its values', and its weights'. */
interface MixedRun { values: Layer; weights: Layer; run: Run; share: Run }

function mixedRunOf(id: string, layer: Layer): MixedRun {
  const { values, weights } = mixLayers(layer);
  return { values, weights, run: runOf(id, values), share: runOf(id, weights) };
}

function stackedTracks(id: string, layers: readonly Layer[], rest: SmilValue | null): PropertyTracks {
  const runs = new Map(layers.map((l) => [l, runOf(id, l)]));
  const mixes = new Map(layers.filter((l) => l.moved.mix).map((l) => [l, mixedRunOf(id, l)]));
  // A run's loop gives way to its last passes, whose hold would join over what adds onto it.
  const stretches = stretchesOf(layers.flatMap((l) => {
    const { end, loop } = runs.get(l)!;
    return [l.from, l.to, end, loop?.window?.[1] ?? 0];
  }));
  const { from: end } = stretches.at(-1)!;
  const { target } = layers[0].moved;
  // Values that need one to go between them need it to hold too, as a path or a color among the empty list does.
  const interpolate = layers.find((l) => l.moved.interpolate)?.moved.interpolate;
  const own = (t: number[]): ClipTrack[] =>
    (rest === null ? [] : [{ kind: 'sampled', label: `#${id}`, target, keys: t.map((at) => ({ t: at, value: rest })), ...(interpolate ? { interpolate } : {}) }]);
  const last = shownIn(layers, end, Infinity);
  // A value left on the element would show in a stretch nothing covers, so one is held for good instead.
  const held = rest === null && last.length > 0 && stretches.some(({ from, to }) => shownIn(layers, from, to).length === 0);
  const endless = held || last.some((l) => runsForever(l.a));
  const until = endless ? FOREVER : end;
  // The lowest shown has only the element's own value under it, which it starts and ends at by itself.
  const tracksOf = (l: Layer, i: number): ClipTrack[] => {
    const mix = i > 0 ? mixes.get(l) : undefined;
    return mix ? weighed(layerTracks(id, mix.values, mix.run, until), layerTracks(id, mix.weights, mix.share, until)) : layerTracks(id, l, runs.get(l)!, until);
  };
  const tracks = (endless ? stretches : stretches.slice(0, -1)).flatMap(({ from, to }): ClipTimelineTrack[] => {
    const shown = shownIn(layers, from, to);
    if (shown.length === 0 && rest === null) return [];
    const based = shown.length > 0 && !shown[0].moved.adds;
    return [{
      kind: 'timeline', label: `#${id}`, at: 0, window: [from, Number.isFinite(to) ? to : null], ...(rest === null ? { restores: true } : {}),
      timeline: { tracks: [...(based ? [] : own([0, until])), ...shown.flatMap(tracksOf)], ...(Number.isFinite(to) ? { duration: to } : {}) },
    }];
  });
  if (endless) return { tracks, loops: new Map(), endless };
  // What stands once they are over is left on the element.
  const over = last.reduce<SmilValue | null>((under, l, i) => {
    const mix = i > 0 ? mixes.get(l) : undefined;
    if (mix && under !== null) return leftBy(under, mix.run.keys.at(-1)!.value as SmilValue, mix.share.keys.at(-1)!.value as SmilValue);
    const v = runs.get(l)!.keys.at(-1)!.value as SmilValue;
    return l.moved.adds && under !== null ? addValues(under, v) : v;
  }, rest);
  return { tracks: over === null ? tracks : [...tracks, { kind: 'sampled', label: `#${id}`, target, keys: [{ t: end, value: over }] }], loops: new Map(), endless };
}
