import { lerp } from '@weasel-js/geom';
import { fixedPx } from '../properties/fontSize';
import { isLengthUnit } from '../properties/lengthUnits';
import { dimension } from '../properties/propertyLengths';

type LengthTerm = { n: number; unit: string };

/** A length or the flat CSS sum emitted by the animation writer. */
export function lengthTerms(raw: string): LengthTerm[] | null {
  const text = raw.trim();
  const calc = /^calc\((.*)\)$/i.exec(text);
  const parts = calc ? calc[1].trim().split(/\s+([+-])\s+/) : [text];
  const terms: LengthTerm[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const d = dimension(parts[i]);
    if (!d || (d.unit !== '%' && !isLengthUnit(d.unit) && (d.unit !== '' || calc))) return null;
    terms.push({ n: parts[i - 1] === '-' ? -d.n : d.n, unit: d.unit || 'px' });
  }
  return terms;
}

function byUnit(terms: readonly LengthTerm[]): Map<string, number> {
  const amounts = new Map<string, number>();
  for (const { n, unit } of terms) {
    const scale = unit === 'rem' ? undefined : fixedPx(unit);
    const into = scale === undefined ? unit : 'px';
    amounts.set(into, (amounts.get(into) ?? 0) + n * (scale ?? 1));
  }
  return amounts;
}

/** A blend of lengths in their own units, so it also follows changes in their reference sizes. */
export function blendLengths(
  a: number | readonly LengthTerm[], b: number | readonly LengthTerm[], k: number,
): string {
  const terms = (v: number | readonly LengthTerm[]) => typeof v === 'number' ? [{ n: v, unit: 'px' }] : v;
  const [from, to] = [byUnit(terms(a)), byUnit(terms(b))];
  const units = new Set([...from.keys(), ...to.keys()]);
  const blended = [...units].map((unit) => ({ unit, n: lerp(from.get(unit) ?? 0, to.get(unit) ?? 0, k) }));
  const nonzero = blended.filter(({ n }) => n !== 0);
  const written = nonzero.length === 0 ? [blended[0]] : nonzero;
  const text = written.map(({ n, unit }, i) => {
    const sign = i === 0 ? '' : n < 0 ? ' - ' : ' + ';
    return `${sign}${Number((i === 0 ? n : Math.abs(n)).toPrecision(15))}${unit}`;
  }).join('');
  return written.length === 1 ? text : `calc(${text})`;
}

export function resolveLengthSum(raw: string, resolve: (term: LengthTerm) => number | undefined): number | undefined {
  const terms = lengthTerms(raw);
  if (!terms) return undefined;
  let total = 0;
  for (const term of terms) {
    const n = resolve(term);
    if (n === undefined) return undefined;
    total += n;
  }
  return total;
}
