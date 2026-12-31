import { isMap, isPlainObject, isSet, unboxPrimitive } from '@weasel-js/registry';

const dropped = (v: unknown): boolean => v === undefined || typeof v === 'function' || typeof v === 'symbol';

/**
 * JSON with object keys sorted, so two values produce one string only when they are equal. What JSON cannot write and
 * would throw on or write as `null` is written with the tags `@weasel-js/devtools`' serialization uses: a bigint as
 * `{"$type":"bigint","value":"10"}`, a `NaN` or infinite number as `{"$type":"number","value":"NaN"}`, an ancestor reference as `{"$type":"cycle","up":1}`. The cycle tag adds the ancestor distance to the devtools tag (zero for a self-reference). An object of
 * its own with a `$type` key is written as `{"$type":"object","value":…}`, so it never reads as a tag. A value JSON
 * writes nothing for (`undefined`, a function, a symbol) is the bare word `undefined`, which no JSON text equals, left
 * out as an object member, and `{"$type":"undefined"}` in an array, where JSON writes `null`, as is an array's hole. A `Map` or `Set`, which
 * JSON writes as `{}`, is `{"$type":"Map","size":1,"entries":[["a",1]]}` or the same with `"Set"` and its members, in
 * the order of their written text, so insertion order never matters.
 */
export function stableStringify(value: unknown): string {
  const open = new Map<object, number>();
  // As `JSON.stringify` reads a member: its `toJSON` once, called with its key, and a boxed primitive unwrapped.
  const sorted = (v: unknown, key: string): unknown => {
    if (v !== null && (typeof v === 'object' || typeof v === 'bigint')) {
      const json = (v as { toJSON?: unknown }).toJSON;
      if (typeof json === 'function') v = (json as (key: string) => unknown).call(v, key);
    }
    const special = v !== null && typeof v === 'object' && !Array.isArray(v) && !isPlainObject(v);
    const map = special && isMap(v as object);
    const set = special && !map && isSet(v as object);
    if (special && !map && !set) v = unboxPrimitive(v as object) ?? v;
    if (typeof v === 'bigint') return { $type: 'bigint', value: v.toString() };
    if (typeof v === 'number' && !Number.isFinite(v)) return { $type: 'number', value: String(v) };
    if (v === null || typeof v !== 'object') return v;
    const depth = open.get(v);
    if (depth !== undefined) return { $type: 'cycle', up: open.size - depth - 1 };
    open.set(v, open.size);
    try {
      if (Array.isArray(v)) {
        return Array.from(v, (member, i) => {
          const out = sorted(member, String(i));
          return dropped(out) ? { $type: 'undefined' } : out;
        });
      }
      if (map || set) {
        const collection = v as Map<unknown, unknown> | Set<unknown>;
        const members = map ? Map.prototype.entries.call(collection) : Set.prototype.values.call(collection);
        const entries = [...members].map((e, i) => sorted(e, String(i)))
          .map((e) => (dropped(e) ? { $type: 'undefined' } : e));
        const byText = entries.map((e) => [JSON.stringify(e), e] as const).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
        return { $type: map ? 'Map' : 'Set', size: entries.length, entries: byText.map(([, e]) => e) };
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
