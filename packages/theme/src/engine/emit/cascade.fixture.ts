/**
 * `value` with every `var()` substituted as a browser does: from `get`, or from its fallback where `get` gives the
 * guaranteed-invalid value (null). Null when a reference with no fallback is invalid, which invalidates the whole value.
 */
export function substitute(value: string, get: (name: string) => string | null): string | null {
  let out = '';
  let i = 0;
  for (let at = value.indexOf('var(', i); at >= 0; at = value.indexOf('var(', i)) {
    out += value.slice(i, at);
    let depth = 1;
    let comma = -1;
    let j = at + 4;
    for (; j < value.length && depth > 0; j += 1) {
      if (value[j] === '(') depth += 1;
      else if (value[j] === ')') depth -= 1;
      else if (value[j] === ',' && depth === 1 && comma < 0) comma = j;
    }
    const end = j - 1;
    let v = get(value.slice(at + 4, comma < 0 ? end : comma).trim());
    if (v === null && comma >= 0) v = substitute(value.slice(comma + 1, end).trim(), get);
    if (v === null) return null;
    out += v;
    i = end + 1;
  }
  return (out + value.slice(i)).trim();
}
