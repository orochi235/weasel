/** The length and number readers {@link PROPERTIES} reads presentation properties through. */

import { clamp01 } from '@weasel-js/geom';
import { emsPer, fixedPx, fontSizeKeyword, fontSizeOf, lengthScale } from './fontSize';
import { isLengthUnit } from './lengthUnits';

export type Warn = (message: string) => void;

const DIMENSION = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)$/i;

export function dimension(v: string): { n: number; unit: string } | undefined {
  const m = DIMENSION.exec(v);
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) ? { n, unit: m![2].toLowerCase() } : undefined;
}

/** A scale supplied by the element drawing a length. */
export type UnitScale = (unit: string) => number | undefined;

/**
 * A bare number, or a length in the `native` unit. An absolute or font-relative
 * CSS unit converts to px, and `ex` converts to em; any other CSS unit, or a
 * percentage, is read as its number and flagged. A unit CSS does not have is no length.
 */
const length = (native: 'px' | 'em', coercedAs: string) =>
  (v: string, warn: Warn, prop: string, fontSize: number, scaleOf?: UnitScale): number | undefined => {
    const d = dimension(v);
    if (!d) return undefined;
    const scale = native === 'px' ? (scaleOf?.(d.unit) ?? lengthScale(d.unit, fontSize)) : emsPer(d.unit);
    if (scale != null) return Number.isFinite(d.n * scale) ? d.n * scale : undefined;
    if (d.unit) {
      if (d.unit !== '%' && !isLengthUnit(d.unit)) return undefined;
      warn(`${prop} "${v}" uses unit "${d.unit}", which is not converted; treated as ${d.n} ${coercedAs}`);
    }
    return d.n;
  };

export const worldLength = length('px', 'world units');

/** A dimension below zero, which CSS rejects for a property that takes none. */
export const isNegative = (v: string): boolean => (dimension(v)?.n ?? 0) < 0;

export function readStrokeWidth(v: string, warn: Warn, prop: string, fontSize: number, scaleOf?: UnitScale): number | undefined {
  return isNegative(v) ? undefined : worldLength(v, warn, prop, fontSize, scaleOf);
}

/** `0..1` from a number or a percentage, clamped. */
export function readRatio(v: string): number | undefined {
  const d = dimension(v);
  if (!d || (d.unit !== '' && d.unit !== '%')) return undefined;
  return clamp01(d.unit === '%' ? d.n / 100 : d.n);
}

/** `null` is `none`; an odd-length list is repeated to make the pattern even, as SVG says. */
export function readDashArray(v: string, warn: Warn, prop: string, fontSize: number, scaleOf?: UnitScale): number[] | null | undefined {
  if (v.toLowerCase() === 'none') return null;
  const nums: number[] = [];
  // Commas separate entries, and CSS has no empty one: `8,,3` and a trailing comma are invalid.
  const entries = v.split(',').map((e) => e.trim());
  for (const t of entries.some((e) => e === '') ? [''] : entries.flatMap((e) => e.split(/\s+/))) {
    const n = isNegative(t) ? undefined : worldLength(t, warn, prop, fontSize, scaleOf);
    if (n === undefined) {
      warn(`unrecognized stroke-dasharray: ${v}`);
      return undefined;
    }
    nums.push(n);
  }
  return nums.length % 2 === 1 ? [...nums, ...nums] : nums;
}

export function readMiterLimit(v: string, warn: Warn): number | undefined {
  const d = dimension(v);
  if (d && d.unit === '' && d.n >= 1) return d.n;
  warn(`unrecognized stroke-miterlimit: ${v}`);
  return undefined;
}

/** A percentage, `em`, `ex`, `larger`, or `smaller` is relative to the parent's size (`fontScale`); anything else is an absolute `fontSize`. */
export function readFontSize(
  v: string, warn: Warn, prop: string, fontSize: number, scaleOf?: UnitScale,
): { fontSize?: number; fontScale?: number } | undefined {
  const word = fontSizeKeyword(v);
  if (word) return 'size' in word ? { fontSize: word.size } : { fontScale: word.scale };
  if (isNegative(v)) return undefined;
  const d = dimension(v);
  if (d?.unit === '%') return { fontScale: d.n / 100 };
  const ems = d && emsPer(d.unit);
  if (d && ems != null) return { fontScale: d.n * ems };
  const n = worldLength(v, warn, prop, fontSize, scaleOf);
  return n == null ? undefined : { fontSize: n };
}

/** Whether CSS drops a `line-height`, which nothing here reads: it takes `normal`, or a number, length, or percentage not
 *  below 0. A function may be one that comes to those. */
export function isLineHeightInvalid(v: string): boolean {
  if (v.includes('(') || v.toLowerCase() === 'normal') return false;
  const d = dimension(v);
  return d === undefined || d.n < 0 || (d.unit !== '' && d.unit !== '%' && !isLengthUnit(d.unit));
}

/** The specified line height after the cascade has computed relative lengths. */
export function lineHeightOf(style: { readonly 'line-height'?: string; readonly 'font-size'?: string }): number | undefined {
  const raw = style['line-height'];
  if (raw === undefined || raw.toLowerCase() === 'normal') return undefined;
  const d = dimension(raw);
  return d?.unit === '' ? d.n * fontSizeOf(style) : d?.unit === 'px' ? d.n : undefined;
}

/** `null` is `normal`. */
export function readLetterSpacing(v: string, warn: Warn, prop: string, fontSize: number): number | null | undefined {
  return v.toLowerCase() === 'normal' ? null : worldLength(v, warn, prop, fontSize);
}

/**
 * Scripts use their preset names, percentages are fractions of line height, and bare numbers are ems.
 * Lengths are returned in px for the text reader to convert to run units;
 * `baseline` or zero is no shift.
 */
export function readBaselineShift(
  v: string, warn: Warn, prop: string, fontSize: number,
): { script?: 'super' | 'sub'; baselineShift?: number; fraction?: number; px?: number } | undefined {
  const k = v.toLowerCase();
  if (k === 'super' || k === 'sub') return { script: k };
  if (k === 'baseline') return {};
  const d = dimension(v);
  if (d?.unit === '%') return d.n === 0 ? {} : { fraction: d.n / 100 };
  if (d?.unit === '') return d.n === 0 ? {} : { baselineShift: d.n };
  const px = worldLength(v, warn, prop, fontSize);
  if (px == null || !Number.isFinite(px)) return undefined;
  return px === 0 ? {} : { px };
}
