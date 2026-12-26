/** CSS's `<number>`, and one with a unit after it, as every value read out of a stylesheet spells them. */

/** Signed, with an exponent, and never ending on its dot. */
const DIMENSION = /^([+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?)([a-z]*|%)$/i;

/** `raw` as a CSS number and the unit after it, lowercase, `%` for a percentage and empty for none; null for anything
 *  else, and for a number too large to hold. */
export function cssDimension(raw: string): { n: number; unit: string } | null {
  const m = DIMENSION.exec(raw);
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) ? { n, unit: m![2].toLowerCase() } : null;
}

/** `raw` as a CSS number in `unit`, empty for none; null for anything else. */
export function cssNumber(raw: string, unit = ''): number | null {
  const d = cssDimension(raw);
  return d?.unit === unit ? d.n : null;
}
