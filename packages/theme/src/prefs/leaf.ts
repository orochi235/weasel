// A token as a pref leaf: which kind edits it, and its CSS text to the leaf's value and back.

import { rgbaToHex, tryParseColor } from '@weasel-js/paint';
import type { PrefLeaf, PrefLinearUnit, PrefNumber } from '@weasel-js/prefs';
import { readCssNumber } from '../values/cssNumber.ts';
import { hookUnsetCss, type TokenRow } from './tokens.ts';

const NUMERIC_TYPES: ReadonlySet<string> = new Set(['dimension', 'number', 'duration', 'fontWeight']);
const DEFAULT_UNIT: ReadonlyMap<string, string> = new Map([['dimension', 'px'], ['duration', 'ms']]);

/** Forms paint gamut-maps or clamps into sRGB as it parses them, so their hex may be a different color. */
const MAPPED_FORM = /^\s*(?:okl(?:ab|ch)|color)\(/i;

/**
 * `css` as the hex a color leaf holds, or `undefined` where that hex would be
 * another color: an unparsable value, a form mapped into sRGB, or channels
 * finer than 8 bits. Alpha may round to its nearest byte, as `rgba(…, 0.18)` does.
 */
function hexOf(css: string): string | undefined {
  const rgba = MAPPED_FORM.test(css) ? null : tryParseColor(css);
  if (!rgba) return undefined;
  const hex = rgbaToHex(rgba);
  const back = tryParseColor(hex)!;
  return [0, 1, 2].every((i) => Math.abs(back[i]! - rgba[i]!) < 1e-9) ? hex : undefined;
}

/** What of a token's leaf its kind decides. */
export type TokenLeafKind = Pick<PrefNumber, 'kind' | 'unit'> | { kind: 'color'; alpha: true } | { kind: 'string' };

/**
 * The leaf that edits `row`, less its default: a `color` where every value it
 * resolves to is a color its hex holds, a `number` in the unit they share
 * where every one is a number, and otherwise a `string` holding the CSS text,
 * which is what a `var()`, a `calc()`, a font stack, or a shadow is edited as.
 */
export function tokenLeafKind(row: TokenRow): TokenLeafKind {
  const values = valuesOfKind(row);
  if (values.length === 0) return { kind: 'string' };
  if (row.type === 'color' && values.every((css) => hexOf(css) !== undefined)) return { kind: 'color', alpha: true };
  if (NUMERIC_TYPES.has(row.type)) {
    const read = values.map(readCssNumber);
    // A bare 0 takes the unit of the rest, or the type's own where there is none.
    const unit = read.find((r) => r && !isBareZero(r))?.unit || (DEFAULT_UNIT.get(row.type) ?? '');
    if (read.every((r) => r !== undefined && (r.unit === unit || (unit !== '' && isBareZero(r))))) {
      return unit ? { kind: 'number', unit: { scale: 1, suffix: unit } } : { kind: 'number' };
    }
  }
  return { kind: 'string' };
}

/**
 * The CSS that decides `row`'s kind. A hook shown empty where unset leaves its empty text out, and one that `varies`
 * adds its listed fallback, so a numeric one stays a number in its unit; a `noPinDefault` fallback is no value it holds.
 */
function valuesOfKind(row: TokenRow): string[] {
  const values = Object.values(row.css);
  if (!row.hook || hookUnsetCss(row.hook) !== '') return values;
  const set = values.filter((css) => css !== '');
  return row.hook.noPinDefault ? set : [...set, row.hook.value];
}

/**
 * `own`, the leaf kind of a token that follows others, or a `string` where the leaf of one it follows is of another
 * kind or unit: that one can be set to what `own` could not hold, and the alias then resolves to it.
 */
export function aliasLeafKind(own: TokenLeafKind, targets: Iterable<TokenLeafKind>): TokenLeafKind {
  const said = JSON.stringify(own);
  for (const target of targets) if (JSON.stringify(target) !== said) return { kind: 'string' };
  return own;
}

const isBareZero = (read: { value: number; unit: string }): boolean => read.value === 0 && read.unit === '';

const suffixOf = (leaf: PrefLeaf): string => ((leaf as PrefNumber).unit as PrefLinearUnit | undefined)?.suffix ?? '';

/** What `css` reads as on `leaf`, or `undefined` for text its kind cannot hold. */
export function prefOfCss(leaf: PrefLeaf, css: string | undefined): unknown {
  if (css === undefined) return undefined;
  if (leaf.kind === 'color') return hexOf(css);
  if (leaf.kind !== 'number') return css;
  const read = readCssNumber(css);
  return read && (read.unit === suffixOf(leaf) || isBareZero(read)) ? read.value : undefined;
}

/** The CSS text of a value `leaf` holds: empty for none, as an empty pin holds. */
export function cssOfPref(leaf: PrefLeaf, value: unknown): string {
  if (value === undefined || value === null) return '';
  return leaf.kind === 'number' ? `${value as number}${suffixOf(leaf)}` : String(value);
}
