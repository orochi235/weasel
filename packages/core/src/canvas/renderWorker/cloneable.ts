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
 *  all of it crosses. An object reached again, by a cycle or a second path, answers the copy made
 *  the first time, so a cycle crosses as a cycle and a shared object stays shared. */
export function cloneablePart(value: unknown, dropped: string[], path = ''): unknown {
  return partOf(value, dropped, path, new Map());
}

function partOf(value: unknown, dropped: string[], path: string, seen: Map<object, unknown>): unknown {
  if (typeof value === 'object' && value !== null && seen.has(value)) return seen.get(value);
  if (clones(value)) {
    if (typeof value === 'object' && value !== null) seen.set(value, value);
    return value;
  }
  if (typeof value !== 'object' || value === null || !plain(value)) {
    dropped.push(path || '(the message)');
    if (typeof value === 'object' && value !== null) seen.set(value, undefined);
    return undefined;
  }
  if (Array.isArray(value)) {
    const out: unknown[] = new Array(value.length);
    seen.set(value, out);
    for (let i = 0; i < value.length; i++) out[i] = partOf(value[i], dropped, `${path}[${i}]`, seen);
    return out;
  }
  const out: Record<string, unknown> = {};
  seen.set(value, out);
  for (const [k, v] of Object.entries(value)) {
    const kept = partOf(v, dropped, path ? `${path}.${k}` : k, seen);
    if (kept !== undefined || v === undefined) Object.defineProperty(out, k, { value: kept, enumerable: true, writable: true, configurable: true });
  }
  return out;
}
