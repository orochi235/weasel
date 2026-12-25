import { wzlValue } from '../../model/axes.ts';

/** `[axis, value]`; the axis `theme` names a theme. */
export type Stamp = readonly [string, string];

const escape = (s: string) =>
  wzlValue(s).replace(/[^A-Za-z0-9_\-\u0080-￿]/g, (c) => (/[\s\x00-\x1f\x7f]/.test(c) ? `\\${c.charCodeAt(0).toString(16)} ` : `\\${c}`));

/**
 * The custom property that is empty under an element whose nearest `data-wzl-<axis>` is `value`, and invalid under
 * any other, so `var()` of it gates a value on what an ancestor stamped. An axis cannot be named `theme`, and a token
 * name holds no `.`, so these never meet a token's property.
 */
export const toggleOf = ([axis, value]: Stamp): string => `--wzl\\.${axis}\\=${escape(value)}`;

/** Declarations turning each of `stamps` on when `on` says so and off otherwise. */
export const toggleDecls = (stamps: readonly Stamp[], on: (s: Stamp) => boolean): string[] =>
  stamps.map((s) => `  ${toggleOf(s)}:${on(s) ? ' ' : ' initial'};`);

/** A value a token takes where every one of `when` is on. */
export interface Context {
  readonly when: readonly Stamp[];
  readonly value: string;
}

/**
 * Declarations giving `property` the value of the first of `contexts` whose stamps are all on, and `fallback` wherever
 * none is. Each gated value is a helper property named by `helper`, which the stamps leave invalid where they are off.
 * With no `fallback` the property is invalid there, so an inherited property inherits.
 */
export function gatedDecls(property: string, helper: (i: number) => string, contexts: readonly Context[], fallback: string | undefined): string[] {
  if (fallback !== undefined && contexts.every((c) => c.value === fallback)) return [`  ${property}: ${fallback};`];
  if (contexts.length === 0) return [];
  const helpers = contexts.map((c, i) => `  ${helper(i)}: ${c.when.map((s) => `var(${toggleOf(s)})`).join('')}${c.value};`);
  const chain = contexts.reduceRight<string | undefined>((rest, _, i) => (rest === undefined ? `var(${helper(i)})` : `var(${helper(i)}, ${rest})`), fallback);
  return [...helpers, `  ${property}: ${chain};`];
}

/**
 * Declarations giving `name` the value of the first of `contexts` whose stamps are all on, and the last one's
 * wherever none is.
 */
export function chainDecls(name: string, contexts: readonly Context[]): string[] {
  return gatedDecls(`--wzl-${name}`, (i) => `--wzl\\.${name}\\.${i}`, contexts.slice(0, -1), contexts.at(-1)!.value);
}

/** Helper properties for a gated `color-scheme`; the empty name segment keeps them off every token's helpers. */
export const schemeHelper = (i: number): string => `--wzl\\.\\.scheme\\.${i}`;
