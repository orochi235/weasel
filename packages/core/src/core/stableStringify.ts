const dropped = (v: unknown): boolean => v === undefined || typeof v === 'function' || typeof v === 'symbol';

/**
 * JSON with object keys sorted, so two values produce one string only when they are equal. What JSON cannot write and
 * would throw on or write as `null` is written with the tags `@weasel-js/devtools`' serialization uses: a bigint as
 * `{"$type":"bigint","value":"10"}`, a `NaN` or infinite number as `{"$type":"number","value":"NaN"}`, a reference to an object that contains it as `{"$type":"cycle"}`. An object of
 * its own with a `$type` key is written as `{"$type":"object","value":…}`, so it never reads as a tag. A value JSON
 * writes nothing for (`undefined`, a function, a symbol) is the bare word `undefined`, which no JSON text equals, left
 * out as an object member, and `{"$type":"undefined"}` in an array, where JSON writes `null`, as is an array's hole. A `Map` or `Set`, which
 * JSON writes as `{}`, is `{"$type":"Map","size":1,"entries":[["a",1]]}` or the same with `"Set"` and its members, in
 * the order of their written text, so insertion order never matters.
 */
export function stableStringify(value: unknown): string {
  const open = new Set<object>();
  // As `JSON.stringify` reads a member: its `toJSON` once, called with its key, and a boxed primitive unwrapped.
  const sorted = (v: unknown, key: string): unknown => {
    if (v !== null && (typeof v === 'object' || typeof v === 'bigint')) {
      const json = (v as { toJSON?: unknown }).toJSON;
      if (typeof json === 'function') v = (json as (key: string) => unknown).call(v, key);
    }
    if (v instanceof Number || v instanceof String || v instanceof Boolean || v instanceof BigInt) v = v.valueOf();
    if (typeof v === 'bigint') return { $type: 'bigint', value: v.toString() };
    if (typeof v === 'number' && !Number.isFinite(v)) return { $type: 'number', value: String(v) };
    if (v === null || typeof v !== 'object') return v;
    if (open.has(v)) return { $type: 'cycle' };
    open.add(v);
    try {
      if (Array.isArray(v)) {
        return Array.from(v, (member, i) => {
          const out = sorted(member, String(i));
          return dropped(out) ? { $type: 'undefined' } : out;
        });
      }
      if (v instanceof Map || v instanceof Set) {
        const entries = [...v instanceof Map ? v.entries() : v.values()].map((e, i) => sorted(e, String(i)))
          .map((e) => (dropped(e) ? { $type: 'undefined' } : e));
        const byText = entries.map((e) => [JSON.stringify(e), e] as const).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
        return { $type: v instanceof Map ? 'Map' : 'Set', size: v.size, entries: byText.map(([, e]) => e) };
      }
      // Members JSON leaves out are left out here, so none (a `toJSON` among them) reaches the final write.
      const members = Object.fromEntries(
        Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, member]) => [k, sorted(member, k)])
          .filter(([, member]) => !dropped(member)),
      );
      return Object.hasOwn(members, '$type') ? { $type: 'object', value: members } : members;
    } finally {
      open.delete(v);
    }
  };
  return JSON.stringify(sorted(value, '')) ?? 'undefined';
}
