import { niceStep } from '@weasel-js/geom';
import { lengthInRoot, magnificationOf, type UnitScope } from './scope';
import { entryScale, unitScale, type Unit, type UnitSystem, type UnitValue } from './units';
import { decimal } from './kinds/plain';
import { present } from './present';
import { decimalPlaces } from './places';

/** Options for {@link scaleBar}. */
export interface ScaleBarOptions {
  /** Screen pixels one world unit (a root base unit) covers at the view's zoom. */
  pxPerUnit: number;
  /** The unit scopes of the frame the bar measures, outermost first: what
   *  `sceneSharedUnitScopes` returns for the nodes it is read beside. */
  scopes: readonly UnitScope[];
  /** The longest the bar should be, in screen pixels. Default 140. When none of the lengths fits, the shortest is
   *  drawn and runs past it. */
  maxPx?: number;
  /** The lengths it chooses among, in the innermost scope's units; at least one, or it throws a `RangeError`.
   *  Default: 1, 2, and 5 of every decade of the scope's forward units with no offset.
   *  These units also work for labeling ruler steps from zero. */
  lengths?: readonly UnitValue[];
  /** BCP 47 locale the label's number is written in. Default `defaultLocale()`: the browser's, else `en-US`. */
  locale?: string;
}

/** The most decimal places a label takes: three, `0.125in`; for a length the caller gives, as many as it is
 *  written with, `0.0625in`. */
const labelPlaces = (count: number, given: boolean): number =>
  given ? Math.max(3, decimalPlaces(Number(count.toPrecision(12)))) : 3;

/** A scale bar's length and label. */
export interface ScaleBar {
  /** In the innermost scope's base units. */
  length: number;
  /** Its length on screen. */
  px: number;
  /** The length in the largest of the scope's units it is a whole number of. */
  label: string;
  /** The unit `label` is written in: what a reading counted in steps of
   *  `length` is written in too, as a ruler's tick labels are. */
  unit: Unit;
  /** The most decimal places `label` is written with, no grouping: three, or
   *  for one of the caller's `lengths`, as many as it is written with. A
   *  reading counted in steps of `length` takes as many, so a step reads apart
   *  from the next. */
  places: number;
  /** How large the frame is drawn in the world: every `drawnAt` of the scopes. */
  magnification: number;
}

/** The shortest and longest default length, in a unit: a thousandth of the smallest, fifty thousand of any. */
const SHORTEST = 1e-3;
const LONGEST = 5e4;
const plain = (unit: Unit, entry: ReturnType<typeof entryScale>) => ({ unit, factor: entry.factor, offset: entry.offset });

/**
 * The longest round length that fits in `maxPx` in the frame `scopes` names,
 * or the shortest when none does. It measures the frame's own lengths: inside
 * a scope drawn at 0.4×, a bar labeled 10″ spans 4″ of the world around it.
 */
export function scaleBar(opts: ScaleBarOptions): ScaleBar {
  const inner = opts.scopes[opts.scopes.length - 1];
  if (inner === undefined) throw new Error('scaleBar: scopes is empty; pass at least the root scope');
  const { system } = inner;
  const maxPx = opts.maxPx ?? 140;
  const magnification = magnificationOf(opts.scopes);
  // A magnitude: a mirrored frame (`drawnAt` or `scale` below zero) measures as long as an upright one.
  const pxPerBase = Math.abs(opts.pxPerUnit * lengthInRoot(opts.scopes) * magnification);
  const units = Object.entries(system.units)
    .map(([unit, entry]) => plain(unit, entryScale(entry)))
    .filter((u) => u.offset === 0 && u.factor > 0)
    .sort((a, b) => a.factor - b.factor);
  // Measured on screen, as the bar is drawn: 2000mm at 0.07px is 140px, where 140 / 0.07 rounds below 2000.
  const fits = (length: number): boolean => length * pxPerBase <= maxPx;
  const given = opts.lengths?.map((v) => writtenOf(v, system));
  const length = given
    ? longestFitting(given.map((g) => g.factor * g.value), fits)
    : longestNice(units.map((u) => u.factor), maxPx / pxPerBase, fits);
  const fills = [...units].reverse().filter((u) => length / u.factor >= 1 - 1e-9);
  // Relative, as the length was written to twelve significant digits: 500cm of 72/25.4 pt misses by 1.5e-9.
  const whole = fills.find((u) => Math.abs(length / u.factor - Math.round(length / u.factor)) < 1e-9 * Math.max(1, length / u.factor));
  // A length the caller gave that is a whole number of no unit keeps the unit it was written in: 14.5in, not 1.2083ft.
  const written = given?.find((g) => g.factor * g.value === length);
  const chosen = whole ?? written ?? fills[0] ?? units[0];
  const unit = chosen?.unit ?? system.base;
  const count = length / (chosen?.factor ?? 1);
  const places = labelPlaces(count, opts.lengths !== undefined);
  const label = `${present(count, decimal({ maxPlaces: places, grouping: false }), { locale: opts.locale }).text}${unit}`;
  return { length, px: length * pxPerBase, label, unit, places, magnification };
}

/** `v` as written, its unit's factor alone counting toward its span in base units, so ten degrees Celsius is ten
 *  kelvins wherever zero sits. A bare number is written in the base unit. */
function writtenOf(v: UnitValue, system: UnitSystem): { value: number; unit: Unit; factor: number } {
  if (typeof v === 'number') return { value: v, unit: system.base, factor: 1 };
  try {
    return { value: v.value, unit: v.unit, factor: Math.abs(unitScale(system, v.unit).factor) };
  } catch (e) {
    throw new Error(`scaleBar: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** The longest of `lengths` that `fits`, or the shortest when none does. */
function longestFitting(lengths: readonly number[], fits: (length: number) => boolean): number {
  if (lengths.length === 0) throw new RangeError('a scale bar chooses among at least one length; leave `lengths` out for the default');
  const sorted = [...lengths].sort((a, b) => a - b);
  let length = sorted[0]!;
  for (const l of sorted) if (fits(l)) length = l;
  return length;
}

/** The longest 1-2-5 length of any unit that `fits`, or a thousandth of the smallest unit when none does. `fit` is
 *  roughly the longest that does, to search from. Below one of a unit only the smallest unit counts: a tenth of a
 *  foot is 1.2″. */
function longestNice(factors: readonly number[], fit: number, fits: (length: number) => boolean): number {
  let length = SHORTEST * (factors[0] ?? 1);
  factors.forEach((factor, i) => {
    const rough = fit / factor;
    for (const direction of ['up', 'down'] as const) {
      const n = Math.min(niceStep(rough, direction), LONGEST);
      if (n < (i === 0 ? SHORTEST : 1)) continue;
      const exact = n * factor;
      const rounded = Number(exact.toPrecision(12));
      const candidate = fits(rounded) ? rounded : exact;
      if (fits(candidate) && candidate > length) length = candidate;
    }
  });
  return length;
}
