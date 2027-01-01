import type { AxisPaths, ExplicitAxisPaths } from './axisNames';
import { createTarget, stateOf, type Target, type TargetAxes, type TargetState } from './target';

/** CSS for one value, by property as `Element.animate` takes a keyframe's: camelCase
 *  (`transform`, `opacity`), or a custom property (`--x`). */
export type ElementStyle = Readonly<Record<string, string | number>>;

/** The part of a Web Animations `Animation` a handed-off run drives. Typed here rather than
 *  from lib.dom so the root entry typechecks without the DOM; a browser's `Animation` is one. */
export interface ElementAnimation {
  playbackRate: number;
  /** In ms. lib.dom also admits a `CSSNumericValue`, which the animator never writes. */
  startTime: number | object | null;
  /** In ms, as `startTime`. */
  currentTime: number | object | null;
  onfinish: ((event: never) => unknown) | null;
  pause(): void;
  cancel(): void;
}

/** An element whose inline style a target writes and whose `animate` it may hand a run to: any
 *  `HTMLElement` or `SVGElement`, typed structurally so the root entry needs no lib.dom. */
export interface StyledElement {
  readonly style: { setProperty(property: string, value: string): void };
  animate(
    keyframes: Record<string, string | number>[],
    options: { duration: number; fill: 'both'; easing: string },
  ): ElementAnimation;
}

/** What every {@link ElementTargetOptions} takes, whichever way it keeps its value. */
export interface ElementTargetBase<T, N extends string = string> {
  /** The element the value is shown on. */
  element: StyledElement;
  /** The CSS a value shows as. A run whose CSS names only `transform`, `translate`, `rotate`,
   *  `scale`, and `opacity` can run on the browser's compositor. A property one value's CSS
   *  names and a later value's leaves out is taken off the element. */
  style(value: T): ElementStyle;
  /** How `T` maps to numbers, as `createTarget` takes it. */
  axes?: TargetAxes<T, N>;
  /** Keyframes a second a run handed to the compositor is sampled into: positive and finite. Default 60. */
  sampleRate?: number;
}

/** An element target that holds its value itself. */
export interface ElementTargetHeld<T, N extends string = string> extends ElementTargetBase<T, N> {
  /** The value it starts at, which the target then holds. The element shows it once the target is made. */
  value: T;
  get?: undefined;
  set?: undefined;
}

/** An element target whose value the caller keeps. */
export interface ElementTargetKept<T, N extends string = string> extends ElementTargetBase<T, N> {
  value?: undefined;
  /** The committed value, where the caller keeps it. The element shows it once the target is made. */
  get(): T;
  /** Commits a value, where the caller keeps it. */
  set(value: T): void;
}

/** What {@link createElementTarget} takes: a `value` for the target to hold, or `get` and `set`
 *  to keep the value yourself, never both. */
export type ElementTargetOptions<T, N extends string = string> = ElementTargetHeld<T, N> | ElementTargetKept<T, N>;

/** The properties a browser animates off its main thread. */
export const COMPOSITOR_PROPERTIES: ReadonlySet<string> = new Set(['transform', 'translate', 'rotate', 'scale', 'opacity']);

/** What the animator knows of an element target beyond its value. */
export interface ElementBinding {
  readonly element: StyledElement;
  /** The target's `style`, its answer flattened by {@link flattenStyle}. */
  readonly style: (value: unknown) => ElementStyle;
  readonly sampleRate: number;
  /** Writes a value's CSS inline. */
  write(value: unknown): void;
}

/** `css` as a plain record of its own: every key `for...in` reaches, an enumerable inherited one
 *  too, but never `__proto__`. The inline write, the compositor's eligibility and its keyframes
 *  all read a style through this, so they agree on what it names. */
function flattenStyle(css: ElementStyle): ElementStyle {
  const out: Record<string, string | number> = {};
  for (const key in css) if (key !== '__proto__') out[key] = css[key]!;
  return out;
}

const bindings = new WeakMap<TargetState, ElementBinding>();

/** The element behind `s`, where {@link createElementTarget} made it. */
export const bindingOf = (s: TargetState): ElementBinding | undefined => bindings.get(s);

/** `key`, an {@link ElementStyle} name, as CSS names it: `backgroundColor` as `background-color`,
 *  `cssFloat` as `float`, `webkitTransform` as `-webkit-transform`. A custom property is as given. */
function cssPropertyName(key: string): string {
  if (key.startsWith('--')) return key;
  if (key === 'cssFloat') return 'float';
  const name = key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  return /^(webkit|moz|ms)-/.test(name) ? `-${name}` : name;
}

/** Writes one inline property through the element's `setProperty`; an empty `v` removes it. */
function writeProperty(el: StyledElement, key: string, v: string): void {
  el.style.setProperty(cssPropertyName(key), v);
}

/** Writes `css` inline, and removes each property in `written` that it no longer names; `written`
 *  becomes the properties `css` names. */
function writeStyle(el: StyledElement, css: ElementStyle, written: Set<string>): void {
  for (const key of written) if (!Object.hasOwn(css, key)) writeProperty(el, key, '');
  written.clear();
  for (const key of Object.keys(css)) {
    writeProperty(el, key, String(css[key]));
    written.add(key);
  }
}

/**
 * A {@link Target} shown as an element's inline style, written as it is made. Every animation on it works as on any
 * target. One given `compositor: 'auto'` or `'require'` that runs alone on it, with no `onTick`,
 * and whose CSS is all compositor properties, is handed to `Element.animate` and runs off the
 * main thread. Given `axes` with `names`, the target answers to those names, as `createTarget`'s does.
 */
export function createElementTarget<
  T, const N extends string = string, const P extends readonly (readonly string[])[] = readonly (readonly string[])[],
>(opts: ElementTargetOptions<T, N> & { axes: TargetAxes<T, N> & { paths: P } }): Target<T, ExplicitAxisPaths<N, P>>;
export function createElementTarget<T, const N extends string = string>(
  opts: ElementTargetOptions<T, N> & { axes: TargetAxes<T, N> },
): Target<T, AxisPaths<N>>;
export function createElementTarget<T>(opts: ElementTargetOptions<T>): Target<T>;
export function createElementTarget<T>(opts: ElementTargetOptions<T>): Target<T> {
  const { element } = opts;
  let held = opts.value as T;
  if (!opts.get !== !opts.set) {
    throw new Error(`createElementTarget: give \`get\` and \`set\` together, not \`${opts.get ? 'get' : 'set'}\` alone`);
  }
  // Held, `value` may itself be undefined, where `T` admits it: only its absence is refused.
  if (!opts.get && !('value' in opts)) {
    throw new Error('createElementTarget: give `value`, or `get` and `set`');
  }
  if (opts.get && opts.value !== undefined) {
    throw new Error('createElementTarget: give `value`, or `get` and `set`, not both');
  }
  const sampleRate = opts.sampleRate ?? 60;
  if (!(sampleRate > 0 && sampleRate < Infinity)) {
    throw new RangeError(`createElementTarget: sampleRate is a positive number of keyframes a second, not ${sampleRate}`);
  }
  const get = opts.get ? () => opts.get!() : () => held;
  const set = opts.set ? (v: T) => opts.set!(v) : (v: T) => { held = v; };
  /** The properties it last wrote: a value whose CSS leaves one out takes it off the element. */
  const written = new Set<string>();
  const css = (v: unknown): ElementStyle => flattenStyle(opts.style(v as T));
  const write = (v: unknown): void => writeStyle(element, css(v), written);
  const target = createTarget<T>({ get, set, axes: opts.axes, show: write });
  bindings.set(stateOf(target) as unknown as TargetState, {
    element,
    style: css,
    sampleRate,
    write,
  });
  write(get());
  return target;
}
