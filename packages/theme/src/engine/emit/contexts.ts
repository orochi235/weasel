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
 * Declarations giving `name` the value of the first of `contexts` whose stamps are all on, and the last one's
 * wherever none is. Each gated value is a helper property, which the stamps leave invalid where they are off.
 */
export function chainDecls(name: string, contexts: readonly Context[]): string[] {
  const last = contexts.at(-1)!.value;
  if (contexts.every((c) => c.value === last)) return [`  --wzl-${name}: ${last};`];
  const gated = contexts.slice(0, -1);
  const helper = (i: number) => `--wzl\\.${name}\\.${i}`;
  const helpers = gated.map((c, i) => `  ${helper(i)}: ${c.when.map((s) => `var(${toggleOf(s)})`).join('')}${c.value};`);
  const chain = gated.reduceRight((rest, _, i) => `var(${helper(i)}, ${rest})`, last);
  return [...helpers, `  --wzl-${name}: ${chain};`];
}
