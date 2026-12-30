import type { Tones } from './tones';
import type { Unit } from './units';

/**
 * How a number shows, speaks and reads back, as plain data: `{ kind: 'fraction',
 * maxDenominator: 64 }`. Data rather than a function so a tagged value keeps its
 * presentation through JSON, history snapshots and `structuredClone`. The
 * behavior lives on the registered {@link DisplayKind} of the same `kind`.
 */
export interface Display {
  readonly kind: string;
  /** What ±Infinity reads as under this display — `'never'` on a timeout.
   *  Default `∞`, spoken `infinity`. Honored by every kind. */
  readonly infinity?: InfinityText;
  /** Colors the value by the band it falls in. Honored by every kind. */
  readonly tones?: Tones;
  readonly [option: string]: unknown;
}

/** A word for infinity. A string is both shown and spoken. `negative` is the
 *  word for −Infinity, default `−∞`. */
export type InfinityText =
  | string
  | { readonly text: string; readonly spoken?: string; readonly negative?: string | { readonly text: string; readonly spoken?: string } };

/** `display` with `text` as its word for infinity: `withInfinity(unit('ms'), 'never')`. */
export function withInfinity<D extends Display>(display: D, text: InfinityText): WithInfinity<D> {
  return { ...display, infinity: text } as unknown as WithInfinity<D>;
}

/**
 * What {@link withInfinity} hands back for a `D`: `D` itself where its `infinity` can hold any word or it declares
 * none, and otherwise `D` with `infinity` widened to {@link InfinityText}, since the new word need not be the old
 * one's literal. Mapped key by key rather than through `Omit`, which would lose `kind` to `Display`'s index signature.
 */
export type WithInfinity<D extends Display> = 'infinity' extends keyof D
  ? InfinityText extends NonNullable<D['infinity']>
    ? D
    : { [K in keyof D]: K extends 'infinity' ? InfinityText : D[K] }
  : D;

/** A number that carries its unit, its display, or both. */
export interface Tagged {
  value: number;
  /** The unit `value` is measured in. Absent is the base unit. */
  unit?: Unit;
  display?: Display;
}

/**
 * A number anywhere the engine takes one: bare, which costs nothing, or
 * {@link Tagged}, which keeps its unit and display as it moves. Every reader
 * goes through {@link amount}, and every writer through {@link retag}, so a
 * value leaves in the shape it arrived in.
 */
export type Quantity = number | Tagged;

/** The number a quantity holds. */
export function amount(q: Quantity): number {
  return typeof q === 'number' ? q : q.value;
}

/**
 * `next` in the shape of `q`: a bare number stays bare, and a tagged one keeps
 * its unit and display. What an editor calls when it changes a value it was
 * handed, so the presentation survives the edit.
 */
export function retag<Q extends Quantity>(q: Q, next: number): Retagged<Q> {
  if (typeof q === 'number') return next as Retagged<Q>;
  const tagged: Tagged = { ...(q as Tagged), value: next };
  const unit = Object.hasOwn(tagged, 'unit') ? tagged.unit : q.unit;
  const display = Object.hasOwn(tagged, 'display') ? tagged.display : q.display;
  if (unit !== undefined) tagged.unit = unit;
  if (display !== undefined) tagged.display = display;
  return tagged as Retagged<Q>;
}

/**
 * What {@link retag} hands back for a `Q`: `number` for a number, and for a tagged one the plain data a spread copies with the unit and display read from the tag,
 * its value widened to `number` (`{ value: 1 }` need not stay 1). Function-valued and private members are left out, so
 * a class instance's result is not typed as the class: the spread copies no prototype, and a {@link Tagged} is plain
 * data that survives JSON and `structuredClone`. A plain shape such as `Tagged` comes out as it went in.
 */
export type Retagged<Q extends Quantity> = Q extends number
  ? number
  : { [K in keyof Q as Q[K] extends (...args: never[]) => unknown ? never : K]: K extends 'value' ? number : Q[K] } & Tagged;

/** A tagged quantity. `display` and `unit` are left off when absent, so the
 *  JSON carries only what was set. */
export function tag(value: number, display?: Display, unit?: Unit): Tagged {
  const t: Tagged = { value };
  if (unit !== undefined) t.unit = unit;
  if (display !== undefined) t.display = display;
  return t;
}

/** The display `q` carries, else `fallback`. A value's own tag wins over the
 *  default of whatever shows it. */
export function displayOf(q: Quantity, fallback?: Display): Display | undefined {
  return (typeof q === 'number' ? undefined : q.display) ?? fallback;
}

/** The unit `q` is measured in, when it says. */
export function unitOf(q: Quantity): Unit | undefined {
  return typeof q === 'number' ? undefined : q.unit;
}
