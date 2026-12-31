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
 *  entry reads `undefined`) and the other properties it holds; anything else that cannot cross is dropped whole. `value` itself when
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
  // As the clone has it: an array keeps its holes and every other enumerable property it holds beside its indices.
  const array = Array.isArray(value);
  const out: Record<string, unknown> = array ? new Array(value.length) as unknown as Record<string, unknown> : {};
  seen.set(value, out);
  for (const [k, v] of Object.entries(value)) {
    const index = array && isIndex(k);
    const kept = partOf(v, dropped, index ? `${path}[${k}]` : path ? `${path}.${k}` : k, seen);
    if (kept !== undefined || v === undefined || index) Object.defineProperty(out, k, { value: kept, enumerable: true, writable: true, configurable: true });
  }
  return out;
}

const isIndex = (key: string): boolean => /^(?:0|[1-9]\d*)$/.test(key) && Number(key) < 2 ** 32 - 1;
