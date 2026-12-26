/**
 * The change between a dash pattern and `none`, which have nothing between them: each shows until the animation is
 * halfway there, as CSS and SMIL switch values that do not interpolate.
 */
import { isBlitsEasing, sampleTrack, type ClipKey } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { breakpointsOf } from '../animate/easing';
import type { SmilValue } from './smilValues';

const STEP: ClipKey['easing'] = { steps: 1 };
/** How finely an easing is searched for where it crosses halfway. */
const SAMPLES = 256;
/** How close before a point an easing bends or jumps at, or its end, it is searched too. */
const JUST_BEFORE = 1e-9;

const isNone = (v: SmilValue): boolean => Array.isArray(v) && v.length === 0;

/** Of the segments out of each of `values`, a dash animation's as read, those between `none` and a pattern. */
export function dashSwitches(values: readonly SmilValue[]): ReadonlySet<number> {
  return new Set(values.slice(1).flatMap((v, i) => (isNone(v) !== isNone(values[i]) ? [i] : [])));
}

/** `keys` with each segment out of a key `switches` names showing its first value, then its second, turning over
 *  wherever its easing crosses halfway. */
export function switchedHalfway(keys: readonly ClipKey[], switches: ReadonlySet<number>): ClipKey[] {
  if (switches.size === 0) return [...keys];
  return keys.flatMap((key, i) => (switches.has(i - 1) ? turnedOver(keys[i - 1], key) : [key]));
}

/** The keys after `from` up to `to`, holding one's value or the other's as the easing into `to` passes halfway. */
function turnedOver(from: ClipKey, to: ClipKey): ClipKey[] {
  const { easing, ...end } = to;
  const past = pastHalfway(easing);
  const out: ClipKey[] = [];
  let shown = false;
  const turn = (u: number): void => {
    shown = !shown;
    out.push({ t: lerp(from.t, to.t, u), value: shown ? to.value : from.value, easing: STEP });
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

/** Whether `easing` is at least halfway there at a time from 0 to 1. */
function pastHalfway(easing: ClipKey['easing']): (u: number) => boolean {
  const keys: ClipKey[] = [{ t: 0, value: 0 }, { t: 1, value: 1, ...(easing ? { easing } : {}) }];
  return (u) => (sampleTrack({ kind: 'sampled', keys } as never, u) as number) >= 0.5;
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
