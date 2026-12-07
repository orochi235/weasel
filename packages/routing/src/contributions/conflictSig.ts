import { identityKeyOf } from '@weasel-js/registry';

function isPlain(v: object): boolean {
  if (Array.isArray(v)) return true;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/** `v` as a string equal for equal declarations: plain objects and arrays by content, and anything else that is not
 *  a primitive (a function, a class instance, a bigint, a plain object reached again inside itself) by identity, so
 *  a predicate swapped for another reads as a change and an opaque or cyclic value never throws. */
export function conflictSigOf(v: unknown, path: Set<object> = new Set()): string {
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number' || typeof v === 'boolean' || v === undefined || v === null) return String(v);
  if (typeof v !== 'object' || path.has(v) || !isPlain(v)) return identityKeyOf(v);
  path.add(v);
  try {
    if (Array.isArray(v)) return `[${v.map((x) => conflictSigOf(x, path)).join(',')}]`;
    const fields = Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, x]) => `${JSON.stringify(k)}:${conflictSigOf(x, path)}`);
    return `{${fields.join(',')}}`;
  } finally {
    path.delete(v);
  }
}
