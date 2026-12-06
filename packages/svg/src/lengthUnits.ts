/** CSS's length units, lowercase: what tells a unit this package does not convert from a typo. */

const VIEWPORT = ['vw', 'vh', 'vi', 'vb', 'vmin', 'vmax'];

const LENGTH_UNITS: ReadonlySet<string> = new Set([
  'px', 'cm', 'mm', 'q', 'in', 'pt', 'pc',
  'em', 'rem', 'ex', 'rex', 'cap', 'rcap', 'ch', 'rch', 'ic', 'ric', 'lh', 'rlh',
  ...VIEWPORT.flatMap((u) => [u, `s${u}`, `l${u}`, `d${u}`]),
  'cqw', 'cqh', 'cqi', 'cqb', 'cqmin', 'cqmax',
]);

/** Whether `unit` is a CSS length unit, in any case. */
export const isLengthUnit = (unit: string): boolean => LENGTH_UNITS.has(unit.toLowerCase());
