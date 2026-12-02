/** What of a message survives the structured clone a `postMessage` makes of it. */

const plain = (value: object): boolean => {
  const proto = Object.getPrototypeOf(value);
  return Array.isArray(value) || proto === Object.prototype || proto === null;
};

const clones = (value: unknown): boolean => {
  try {
    structuredClone(value);
    return true;
  } catch {
    return false;
  }
};

/** `value` with every part a structured clone refuses left out, each one's path pushed to
 *  `dropped`. A plain object or array keeps its other parts, an array its indices (a dropped
 *  entry reads `undefined`); anything else that cannot cross is dropped whole. `value` itself when
 *  all of it crosses. */
export function cloneablePart(value: unknown, dropped: string[], path = ''): unknown {
  if (clones(value)) return value;
  if (typeof value !== 'object' || value === null || !plain(value)) {
    dropped.push(path || '(the message)');
    return undefined;
  }
  if (Array.isArray(value)) return value.map((v, i) => cloneablePart(v, dropped, `${path}[${i}]`));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const kept = cloneablePart(v, dropped, path ? `${path}.${k}` : k);
    if (kept !== undefined || v === undefined) Object.defineProperty(out, k, { value: kept, enumerable: true, writable: true, configurable: true });
  }
  return out;
}
