/** Numbers as a gantt writes them: plain decimal digits, never an exponent, which neither a duration nor an epoch
 *  date reads. */

/** `v` in decimal digits, never an exponent: the shortest digits that read back as it. */
export function plainDecimal(v: number): string {
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(String(v));
  if (m === null) return String(v);
  const digits = m[2]! + (m[3] ?? '');
  const exp = Number(m[4]);
  return m[1]! + (exp < 0 ? `0.${'0'.repeat(-exp - 1)}${digits}` : digits.padEnd(exp + 1, '0'));
}

/** Decimal `text` (`-12.5`) with its point moved `by` places right, or left for a negative `by`, digit for digit, so
 *  no rounding creeps in as it would multiplying by a power of ten. */
export function shiftedDecimal(text: string, by: number): string {
  const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (m === null) return text;
  let [whole, part] = [m[2]!, m[3] ?? ''];
  if (by >= 0) {
    part = part.padEnd(by, '0');
    [whole, part] = [whole + part.slice(0, by), part.slice(by)];
  } else {
    whole = whole.padStart(1 - by, '0');
    [whole, part] = [whole.slice(0, by), whole.slice(by) + part];
  }
  whole = whole.replace(/^0+(?=\d)/, '');
  part = part.replace(/0+$/, '');
  return `${m[1] === '-' ? '-' : ''}${whole || '0'}${part === '' ? '' : `.${part}`}`;
}
