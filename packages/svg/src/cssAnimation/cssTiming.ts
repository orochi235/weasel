/**
 * CSS animation timing: times, easing functions and iteration counts, and the `animation` shorthand
 * as the longhands it sets, so the cascade orders it against them as CSS does.
 */
import type { ClipKey } from '@weasel-js/animator';
import { getOwn } from '@weasel-js/registry';
import { breakpointsOf } from '../animate/easing';
import { cssCalls } from '../stylesheets/cssCalls';
import { cssQuantity, cssValueWithin } from '../stylesheets/cssNumeric';
import { nameOf, splitSpaces, splitTopLevel } from '../stylesheets/cssScan';

type Bezier = [number, number, number, number];
/** What eases into a key: a bezier or steps, as a clip writes it; undefined is linear. */
export type CssEasing = Exclude<ClipKey['easing'], string>;
type LinearPoint = Extract<CssEasing, { linear: unknown }>['linear'][number];

export type CssDirection = 'normal' | 'reverse' | 'alternate' | 'alternate-reverse';
export type CssFillMode = 'none' | 'forwards' | 'backwards' | 'both';

/** One animation of one element. Times are ms. */
export interface CssAnimation {
  name: string;
  duration: number;
  delay: number;
  easing: CssEasing | undefined;
  iterations: number;
  direction: CssDirection;
  fill: CssFillMode;
  /** How it composites onto the value beneath it. */
  composition: CssComposition;
  /** Whether it stands at its time 0 for good, its `animation-play-state` being `paused`. */
  paused: boolean;
}

export type CssComposition = 'replace' | 'add' | 'accumulate';

const NAMED: Readonly<Record<string, Bezier | 'linear'>> = {
  linear: 'linear', ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1],
};
const JUMPS: Readonly<Record<string, 'start' | 'end' | 'both' | 'none'>> = {
  start: 'start', 'jump-start': 'start', end: 'end', 'jump-end': 'end', 'jump-both': 'both', 'jump-none': 'none',
};
export const DIRECTIONS = new Set<string>(['normal', 'reverse', 'alternate', 'alternate-reverse']);
export const FILLS = new Set<string>(['none', 'forwards', 'backwards', 'both']);

export const PLAY_STATES: ReadonlySet<string> = new Set(['running', 'paused']);

/** A CSS `<time>` in ms, or null for none. */
export const cssTime = (raw: string): number | null => cssValueWithin(raw.trim(), 'time');
/** One `animation-duration` in ms, or null for none: `auto` is 0 on the document's timeline, the one the import plays. */
export const cssDuration = (raw: string): number | null => (raw.trim().toLowerCase() === 'auto' ? 0 : cssValueWithin(raw.trim(), 'time', 0));

/** A CSS `<easing-function>` as a clip key's easing: null where it is none, undefined for linear. */
export function cssEasing(raw: string): CssEasing | undefined | null {
  const s = raw.trim().toLowerCase();
  if (Object.hasOwn(NAMED, s)) {
    const named = NAMED[s];
    return named === 'linear' ? undefined : { bezier: named };
  }
  if (s === 'step-start') return { steps: 1, jump: 'start' };
  if (s === 'step-end') return { steps: 1, jump: 'end' };
  const [fn, ...more] = cssCalls(s) ?? [];
  if (!fn || more.length > 0) return null;
  const { name, args } = fn;
  if (name === 'cubic-bezier') {
    const b = args.map((a, i) => (i % 2 === 0 ? cssValueWithin(a, 'number', 0, 1) : cssValueWithin(a, 'number')));
    return b.length === 4 && b.every((v) => v !== null) ? { bezier: b as Bezier } : null;
  }
  if (name === 'steps') return stepsOf(args);
  if (name === 'linear') {
    const points = args.map(linearPoint);
    return points.length >= 2 && points.every((p) => p !== null) ? { linear: points as LinearPoint[] } : null;
  }
  return null;
}

/** What `steps()` of `args` jumps by; null where they are not its. */
function stepsOf([count, at = 'end', ...more]: readonly string[]): CssEasing | null {
  const jump = getOwn(JUMPS, at);
  if (!jump || more.length > 0) return null;
  const least = jump === 'none' ? 2 : 1;
  const literal = /^\+?\d+$/.test(count) ? Number(count) : null;
  if (literal !== null) return literal >= least ? { steps: literal, jump } : null;
  const calculated = count.includes('(') ? cssValueWithin(count, 'number') : null;
  return calculated === null ? null : { steps: Math.max(least, Math.floor(calculated + 0.5)), jump };
}

/** One `linear()` stop: an output, then up to two percentages in either order around it. */
function linearPoint(raw: string): LinearPoint | null {
  let out: number | undefined;
  const at: number[] = [];
  for (const part of splitSpaces(raw)) {
    const q = cssQuantity(part);
    if (q?.type === 'percentage') at.push(q.v / 100);
    else if (out === undefined && q?.type === 'number') out = q.v;
    else return null;
  }
  if (out === undefined || at.length > 2) return null;
  return at.length === 0 ? out : at.length === 1 ? [out, at[0]] : [out, at[0], at[1]];
}

const LONGHANDS = ['name', 'duration', 'timing-function', 'delay', 'iteration-count', 'direction', 'fill-mode', 'play-state'] as const;
type Longhand = (typeof LONGHANDS)[number];
/** What the shorthand sets a longhand it leaves out to. */
const INITIAL: Readonly<Record<Longhand, string>> = {
  name: 'none', duration: '0s', 'timing-function': 'ease', delay: '0s', 'iteration-count': '1', direction: 'normal', 'fill-mode': 'none', 'play-state': 'running',
};
const WIDE: ReadonlySet<string> = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer']);

/** A name an animation can have, `none` included; null for anything else, a bare CSS-wide keyword among it. */
function animationName(raw: string): ReturnType<typeof nameOf> {
  const name = nameOf(raw);
  return name && !name.quoted && WIDE.has(name.value.toLowerCase()) ? null : name;
}

/** The longhands `token` can stand for in the shorthand, in the order CSS tries them. */
function slotsFor(token: string): Longhand[] {
  const word = token.toLowerCase();
  if (cssTime(token) !== null) return ['duration', 'delay'];
  return [
    ...(cssEasing(token) !== null ? ['timing-function' as const] : []),
    ...(iterationCount(word) !== null ? ['iteration-count' as const] : []),
    ...(DIRECTIONS.has(word) ? ['direction' as const] : []),
    ...(FILLS.has(word) ? ['fill-mode' as const] : []),
    ...(PLAY_STATES.has(word) ? ['play-state' as const] : []),
    ...(animationName(token) ? ['name' as const] : []),
  ];
}

/** A shorthand item's parts as written, in whatever order they come, each token taking the first longhand it can stand
 *  for that none has taken; null where one is left over, or there is none. */
function shorthandParts(item: string): Partial<Record<Longhand, string>> | null {
  const out: Partial<Record<Longhand, string>> = {};
  const tokens = splitSpaces(item);
  for (const token of tokens) {
    const slot = slotsFor(token).find((l) => out[l] === undefined);
    if (!slot) return null;
    out[slot] = token;
  }
  return tokens.length > 0 ? out : null;
}

/**
 * The `animation` shorthand as the longhands it sets, each a comma list, every one it leaves out at
 * its initial value, as the cascade expands a shorthand; null where an item is not an animation.
 * `animation-composition` is not among them.
 */
export function animationLonghands(value: string): [string, string][] | null {
  const word = value.trim().toLowerCase();
  if (WIDE.has(word)) return LONGHANDS.map((l) => [`animation-${l}`, word]);
  const items = splitTopLevel(value, ',').map(shorthandParts);
  if (!items.every((i) => i !== null)) return null;
  return LONGHANDS.map((l) => [`animation-${l}`, items.map((i) => i[l] ?? INITIAL[l]).join(', ')]);
}

const COMPOSITIONS: ReadonlySet<string> = new Set(['replace', 'add', 'accumulate'] satisfies CssComposition[]);

/** One `animation-composition`, or null for none. */
export function readComposition(raw: string): CssComposition | null {
  const word = raw.trim().toLowerCase();
  return COMPOSITIONS.has(word) ? word as CssComposition : null;
}

/** How each longhand reads one item of its list; null where the item is not one. */
const READERS: Readonly<Record<string, (raw: string) => unknown>> = {
  'animation-name': animationName,
  'animation-duration': cssDuration,
  'animation-timing-function': cssEasing,
  'animation-delay': cssTime,
  'animation-iteration-count': iterationCount,
  'animation-direction': (v) => (DIRECTIONS.has(v.toLowerCase()) ? v : null),
  'animation-fill-mode': (v) => (FILLS.has(v.toLowerCase()) ? v : null),
  'animation-play-state': (v) => (PLAY_STATES.has(v.toLowerCase()) ? v : null),
  'animation-composition': readComposition,
};

/** Every longhand of an animation, `animation-composition` among them, which the shorthand leaves alone. */
export const animationLonghandNames = (): readonly string[] => Object.keys(READERS);

/** Whether CSS drops `prop: value` for an animation longhand whose list has an item it cannot read. */
export function isAnimationLonghandInvalid(prop: string, value: string): boolean {
  const read = Object.hasOwn(READERS, prop) ? READERS[prop] : undefined;
  if (!read || WIDE.has(value.trim().toLowerCase())) return false;
  return splitTopLevel(value, ',').some((i) => read(i.trim()) === null);
}

/** Whether `prop: value` is an animation longhand the import reads as asked. */
export function isAnimationLonghandRead(prop: string, value: string): boolean {
  return Object.hasOwn(READERS, prop) && !isAnimationLonghandInvalid(prop, value);
}

/** Item `i` of a longhand's declared list, cycling as CSS repeats a short list; undefined where none is declared. */
export function longhandOf(declared: string | null, i: number): string | undefined {
  if (declared === null) return undefined;
  const list = splitList(declared);
  return list.length === 0 ? undefined : list[i % list.length];
}

export function iterationCount(raw: string): number | null {
  if (raw.toLowerCase() === 'infinite') return Infinity;
  return cssValueWithin(raw, 'number', 0);
}

export const NAMED_EASE: CssEasing = { bezier: [0.25, 0.1, 0.25, 1] };

/** The items of a comma list, less empty ones. */
export function splitList(raw: string): string[] {
  return splitTopLevel(raw, ',').map((item) => item.trim()).filter(Boolean);
}

/** `e` run backward, for an alternate pass: the segment it shapes is traveled the other way. */
export function reversedEasing(e: CssEasing | undefined): CssEasing | undefined {
  if (!e) return e;
  if ('bezier' in e && e.bezier !== undefined) {
    const [x1, y1, x2, y2] = e.bezier;
    return { bezier: [1 - x2, 1 - y2, 1 - x1, 1 - y1] };
  }
  if ('steps' in e && e.steps !== undefined) {
    const jump = e.jump ?? 'end';
    return { steps: e.steps, jump: jump === 'start' ? 'end' : jump === 'end' ? 'start' : jump };
  }
  if ('linear' in e && e.linear !== undefined) return { linear: breakpointsOf(e.linear).reverse().map(({ t, v }): LinearPoint => [1 - v, 1 - t]) };
  return e;
}
