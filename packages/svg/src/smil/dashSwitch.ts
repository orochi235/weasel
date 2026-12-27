/**
 * The change between two values with nothing between them, a dash pattern and `none`, a color and another paint, or paths of different commands:
 * each shows until the animation is halfway there, as CSS and SMIL switch values that do not interpolate.
 */
import { isBlitsEasing, resolveKeyEasing, type ClipKey } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { breakpointsOf } from '../animate/easing';
import { pathPartsOf, sameCommands } from './smilPathData';
import type { SmilKind, SmilValue } from './smilValues';

const STEP: ClipKey['easing'] = { steps: 1 };
/** How finely an easing is searched for where it crosses halfway. */
const SAMPLES = 256;
/** How close before a point an easing bends or jumps at, or its end, it is searched too. */
const JUST_BEFORE = 1e-9;
/** The least time, in ms, from a key to a turn after it: enough that a day into a clip still tells them apart. */
export const JUST_AFTER_MS = 1e-6;

const isEmpty = (v: SmilValue): boolean => Array.isArray(v) && v.length === 0;

/** Of the segments out of each of `values`, dashes or colors as read, those between a value and the empty list, a dash's
 *  `none` or a paint that is no color. */
function emptySwitches(values: readonly SmilValue[]): ReadonlySet<number> {
  return new Set(values.slice(1).flatMap((v, i) => (isEmpty(v) !== isEmpty(values[i]) ? [i] : [])));
}

/** Of the segments out of each of `values`, read as `kind`, those with nothing between their two values. */
export function switchesOf(kind: SmilKind, values: readonly SmilValue[]): ReadonlySet<number> {
  if (kind === 'dashes' || kind === 'color') return emptySwitches(values);
  if (kind !== 'path') return new Set();
  const parts = values.map((v) => pathPartsOf(v as string));
  return new Set(parts.slice(1).flatMap((p, i) => (sameCommands(parts[i], p) ? [] : [i])));
}

/** `keys` with each segment out of a key `switches` names showing its first value, then its second, turning over
 *  wherever its easing crosses halfway. */
export function switchedHalfway(keys: readonly ClipKey[], switches: ReadonlySet<number>): ClipKey[] {
  if (switches.size === 0) return [...keys];
  return keys.flatMap((key, i) => (switches.has(i - 1) ? turnedOver(keys[i - 1], key, (p) => p >= 0.5) : [key]));
}

/** The keys after `from` up to `to`, holding `to`'s value while the progress its easing makes is one `turned` takes,
 *  and `from`'s while it is not. */
export function turnedOver(from: ClipKey, to: ClipKey, turned: (progress: number) => boolean): ClipKey[] {
  const { easing, ...end } = to;
  const past = pastBy(easing, turned);
  const out: ClipKey[] = [];
  let shown = false;
  const turn = (u: number): void => {
    shown = !shown;
    // One that turns as soon as it starts still shows the first value where it starts, unless it starts past the turn.
    const t = u > 0 ? Math.min(to.t, Math.max(lerp(from.t, to.t, u), from.t + JUST_AFTER_MS)) : from.t;
    out.push({ t, value: shown ? to.value : from.value, easing: STEP });
  };
  if (past(0)) turn(0);
  let before = 0;
  for (const u of searchedAt(easing)) {
    if (past(u) !== shown) turn(crossing(past, before, u));
    before = u;
  }
  return [...out, shown ? end : { ...end, easing: STEP }];
}

/** The times inside 0 to 1, in order, that `easing` is searched at: even steps, and each side of every point it is
 *  written with, between which it is straight. The end itself is left out, being the next key. */
function searchedAt(easing: ClipKey['easing']): number[] {
  const points = isBlitsEasing(easing) && 'linear' in easing && easing.linear !== undefined ? breakpointsOf(easing.linear).map((p) => p.t) : [];
  const steps = Array.from({ length: SAMPLES - 1 }, (_, i) => (i + 1) / SAMPLES);
  return [...steps, ...points, ...[...points, 1].map((t) => t - JUST_BEFORE)].filter((u) => u > 0 && u < 1).sort((a, b) => a - b);
}

/** Whether `turned` takes the progress `easing` makes by a time from 0 to 1. */
function pastBy(easing: ClipKey['easing'], turned: (progress: number) => boolean): (u: number) => boolean {
  const ease = resolveKeyEasing(easing);
  return (u) => turned(ease(u));
}

/** The first time after `lo` at which `past` answers as it does at `hi`, to a float's precision. */
function crossing(past: (u: number) => boolean, lo: number, hi: number): number {
  const at = past(hi);
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (past(mid) === at) hi = mid;
    else lo = mid;
  }
  return hi;
}
