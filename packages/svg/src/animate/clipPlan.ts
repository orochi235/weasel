import type { Clip, ClipKey, ClipSampledTrack, ClipTrack } from '@weasel-js/animator';
import type { SvgNode } from '../types';
import { smilKind, STACKS } from '../smil/smilValues';
import { transformSplit } from '../binder/transformTarget';
import { keysWithin } from './cutKeys';
import { fineText, numText, stepsPastBudget, stepsPastBudgetWarning } from './easing';
import { lerpFor, scaleValueFor } from './lerpFor';
import type { GroupReach } from './reach';

/** Where a writer reports what it could not write as given. */
export type Warn = (message: string) => void;

/** The formats the writers sharing this plan write. */
export type ClipFormat = 'CSS' | 'SMIL' | 'Lottie';

/** A key of a planned track, with its value as the document writes it. */
export interface Frame { t: number; value: ClipKey['value']; text: string; easing: ClipKey['easing'] }

/** One track a writer writes, on node `id`'s `prop`. */
export interface PlannedTrack {
  id: string;
  prop: string;
  /** The key it holds throughout, where it never moves. */
  still?: Frame;
  /** Its keys, held out to 0 and the duration where they stop short of them; empty where `still`. */
  frames: Frame[];
  /** `'add'` where its values add onto what is beneath it, as SMIL's additive="sum" and CSS's
   *  `animation-composition: add` do; such a track is never `still`, since a static value does not add. */
  composite?: 'add';
}

/** A clip worked out once into the tracks every writer writes, with its timing. */
export interface ClipPlan {
  /** One pass, in ms. */
  duration: number;
  /** How many passes play: `Infinity` for a clip that loops. */
  passes: number;
  tracks: PlannedTrack[];
}

/** Each id in `nodes`, with the kind of node that has it. */
export function nodeKindsIn(nodes: readonly SvgNode[], out = new Map<string, SvgNode['kind']>()): Map<string, SvgNode['kind']> {
  for (const node of nodes) {
    if (node.id !== undefined) out.set(node.id, node.kind);
    if (node.kind === 'group') nodeKindsIn(node.children, out);
  }
  return out;
}

/** The properties SVG lets CSS and SMIL animate on any element. */
const PRESENTATION = new Set([
  'opacity', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-dasharray',
  'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'visibility', 'display', 'color',
  'font-family', 'font-size', 'font-style', 'font-weight', 'letter-spacing', 'word-spacing', 'text-decoration',
]);

/** What each format can animate on a node of each kind, as the writers write that node. */
const CARRIES: Record<ClipFormat, Partial<Record<SvgNode['kind'], ReadonlySet<string>>>> = {
  CSS: { path: new Set([...PRESENTATION, 'd']), group: PRESENTATION, text: PRESENTATION, image: PRESENTATION },
  SMIL: { path: new Set([...PRESENTATION, 'd']), group: PRESENTATION, text: PRESENTATION, image: PRESENTATION },
  Lottie: { path: new Set(['opacity', 'trim.start', 'trim.end']) },
};

/** The element a node of each kind is written as, for warnings. */
export const ELEMENTS: Record<SvgNode['kind'], string> = { path: 'a path', group: 'a group', text: 'text', image: 'an image' };

/**
 * Dash properties, written to 7 decimals: a trim's dash is measured on `pathLength="1"`, where 4
 * decimals would place its edges only to 1e-4 of the path's length.
 */
const FINE = new Set(['stroke-dasharray', 'stroke-dashoffset']);

/** A key's value as `prop` takes it, or null where it has no text form. */
export function valueText(prop: string, value: ClipKey['value']): string | null {
  const text = FINE.has(prop) ? fineText : numText;
  // The inverse of `smilValue`, which reads display as 1 or 0 and a dash of none as the empty list.
  const kind = smilKind(prop);
  if (kind === 'display' && typeof value === 'number') return value === 0 ? 'none' : 'inline';
  if (kind === 'dashes' && Array.isArray(value) && value.length === 0) return 'none';
  if (typeof value === 'number') return text(value);
  if (typeof value === 'string') return value;
  if (!Array.isArray(value) || (kind === 'color' && value.length !== 4) || !value.every((v) => typeof v === 'number')) return null;
  if (kind === 'color') {
    const [r, g, b, a] = value as number[];
    return `rgba(${[r * 255, g * 255, b * 255].map(numText).join(', ')}, ${numText(a)})`;
  }
  return (value as number[]).map(text).join(' ');
}

/** `frames` held out to 0 and `duration` where they stop short of them. */
function heldOut(frames: Frame[], duration: number): Frame[] {
  const first = frames[0];
  const last = frames[frames.length - 1];
  return [
    ...(first.t > 0 ? [{ ...first, t: 0, easing: undefined }] : []),
    ...frames,
    ...(last.t < duration ? [{ ...last, t: duration, easing: undefined }] : []),
  ];
}

/** The key a track shows at 0: its last key there, else its first. */
function frameAtStart(frames: readonly Frame[]): Frame {
  let i = 0;
  while (i + 1 < frames.length && frames[i + 1].t <= 0) i++;
  return frames[i];
}

/** `onWarn`, saying each message once. */
export function createWarnOnce(onWarn: Warn | undefined): Warn {
  const said = new Set<string>();
  return (message) => {
    if (said.has(message)) return;
    said.add(message);
    onWarn?.(message);
  };
}

const TRIM_EDGE = /^(.*)\.(trim\.(?:start|end))$/;

/**
 * A track target split into its node id and property: a trim edge's property is `trim.start` or
 * `trim.end`, as `dashTracksOf` reads it, and any other is the part after the last dot, so an id may
 * hold dots. Null where there is no dot.
 */
export function targetOf(target: string): [id: string, prop: string] | null {
  const edge = TRIM_EDGE.exec(target);
  if (edge) return [edge[1], edge[2]];
  const dot = target.lastIndexOf('.');
  return dot < 0 ? null : [target.slice(0, dot), target.slice(dot + 1)];
}

/** How long a written pass of a clip is and how often it plays. */
export interface ClipTiming { duration: number; passes: number }

/**
 * The timing of `clip` as given: its duration, else its last key. A clip whose duration is null plays for good on
 * one pass, which no second pass follows whatever `loop` says, holding its last value: it is written to its last key,
 * once.
 */
export function clipTimingOf(clip: Clip): ClipTiming {
  let last = 0;
  for (const track of clip.tracks) if (track.kind === 'sampled') for (const k of track.keys) last = Math.max(last, k.t);
  if (clip.duration === null) return { duration: last, passes: 1 };
  const passes = clip.loop === true ? Infinity : typeof clip.loop === 'number' ? Math.max(1, clip.loop) : 1;
  return { duration: clip.duration ?? last, passes };
}

/** The tracks that can contribute at their declared strength in this format. */
export function writableTracks(clip: Clip, duration: number, format: ClipFormat, warn: Warn): Clip {
  const tracks = clip.tracks.flatMap((track): ClipTrack[] => {
    if (track.kind !== 'sampled' || !track.target || !track.keys.length) return [track];
    const { target, weight } = track;
    if (weight === 0) return [];
    const prop = targetOf(target)?.[1];
    if (prop === undefined || transformSplit(target)) return [track];
    const adds = track.composite === 'add';
    if (adds && (format === 'Lottie' || !STACKS.has(smilKind(prop)) || !(duration > 0))) {
      const why = duration > 0 ? `which ${format} cannot add for it` : 'which a clip of no duration cannot carry';
      warn(`${target} adds onto the ${prop} beneath it, ${why}; it is skipped`);
      return [];
    }
    if (weight === undefined || weight === 1) return [track];
    if (adds && typeof weight === 'number' && Number.isFinite(weight)) {
      const values = track.keys.map((key) => scaleValueFor(prop, key.value, weight));
      if (values.every((value) => value !== null)) {
        return [{ ...track, weight: 1, keys: track.keys.map((key, i) => ({ ...key, value: values[i]! })) }];
      }
    }
    const weighting = Array.isArray(weight) ? 'mixes with what is beneath it by a weight that moves' : `has weight ${String(weight)}`;
    warn(`${target} ${weighting}, which ${format} cannot carry; it is skipped`);
    return [];
  });
  return { ...clip, tracks };
}

export const pastEndWarning = (target: string, duration: number): string => `${target} has no key before the clip ends at ${numText(duration)} ms; it is skipped`;

export function keysForPass(track: ClipSampledTrack, prop: string, duration: number): ClipKey[] {
  return track.keys.length ? keysWithin(track.keys, duration, (a, b, k) => lerpFor(prop, a, b, k)) : [];
}

/**
 * The tracks of `clip` a writer in `format` can put on the nodes in `kinds` (see `nodeKindsIn`),
 * warning through `warn` for each it cannot. `reaches` says what can move each node written as a group
 * of elements (see `groupReachesIn`). `timing` is the clip's as given (see `clipTimingOf`), which tracks removed
 * before planning do not shorten.
 */
export function planClip(
  clip: Clip, kinds: ReadonlyMap<string, SvgNode['kind']>, format: ClipFormat, warn: Warn, reaches: ReadonlyMap<string, GroupReach> = new Map(),
  timing: ClipTiming = clipTimingOf(clip),
): ClipPlan {
  return planWritableClip(writableTracks(clip, timing.duration, format, warn), kinds, format, warn, reaches, timing);
}

/** Plan a clip whose tracks have already passed writableTracks before any lowering. */
export function planWritableClip(
  eligible: Clip, kinds: ReadonlyMap<string, SvgNode['kind']>, format: ClipFormat, warn: Warn,
  reaches: ReadonlyMap<string, GroupReach> = new Map(), timing: ClipTiming = clipTimingOf(eligible),
): ClipPlan {
  const { duration, passes } = timing;
  const sampled = eligible.tracks.filter((t): t is ClipSampledTrack => t.kind === 'sampled');
  if (sampled.length < eligible.tracks.length) warn(`the clip has event or nested timeline tracks, which ${format} cannot carry; they are skipped`);
  const tracks: PlannedTrack[] = [];
  for (const track of sampled) {
    const target = track.target;
    if (target === undefined || track.keys.length === 0) continue;
    if (transformSplit(target)) {
      warn(`${target} moves a transform, which this writer does not write yet; it is skipped`);
      continue;
    }
    const split = targetOf(target);
    if (!split) {
      warn(`${target} names no property after its node id; it is skipped`);
      continue;
    }
    const [id, prop] = split;
    const kind = kinds.get(id);
    if (kind === undefined) {
      warn(`the clip moves #${id}, which no node has; its tracks are skipped`);
      continue;
    }
    if (!CARRIES[format][kind]?.has(prop)) {
      warn(`${target} moves ${prop}, which ${format} cannot animate on ${ELEMENTS[kind]}; it is skipped`);
      continue;
    }
    const reach = reaches.get(id);
    if (reach && !reach.through.has(prop)) {
      warn(`${target} moves ${prop}, which ${format} cannot animate on ${reach.as}; it is skipped`);
      continue;
    }
    const adds = track.composite === 'add';
    const keys = keysForPass(track, prop, duration);
    if (keys.length === 0) {
      warn(pastEndWarning(target, duration));
      continue;
    }
    // CSS writes steps as steps(n); the others write them out as points, up to a budget.
    const many = format === 'CSS' ? null : keys.map((k) => stepsPastBudget(k.easing)).find((n) => n !== null);
    if (many) warn(stepsPastBudgetWarning(target, many, format));
    const texts = keys.map((k) => valueText(prop, k.value));
    if (texts.some((v) => v === null)) {
      warn(`${target} holds a value ${format} cannot write; it is skipped`);
      continue;
    }
    const frames = keys.map((k, i): Frame => ({ t: k.t, value: k.value, text: texts[i]!, easing: k.easing }));
    // An adding track that never moves is written as an animation holding its value, as only an animation adds.
    if (adds) tracks.push({ id, prop, frames: heldOut(keys.length === 1 ? [frameAtStart(frames)] : frames, duration), composite: 'add' });
    else if (keys.length === 1 || !(duration > 0)) tracks.push({ id, prop, still: frameAtStart(frames), frames: [] });
    else tracks.push({ id, prop, frames: heldOut(frames, duration) });
  }
  return { duration, passes, tracks };
}

/** A frame inserted at `t`, holding a lerp of two values already written, which always has text. */
export function frameAt(prop: string, t: number, value: ClipKey['value']): Frame {
  return { t, value, text: valueText(prop, value)!, easing: undefined };
}
