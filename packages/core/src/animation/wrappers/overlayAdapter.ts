/** Every key `adapter` answers to, its prototypes' included, down to `Object.prototype`. */
function memberKeys(adapter: object): Set<string | symbol> {
  const keys = new Set<string | symbol>();
  for (let o: object | null = adapter; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
    for (const key of Reflect.ownKeys(o)) if (key !== 'constructor') keys.add(key);
  }
  return keys;
}

/**
 * `adapter` with `overrides` laid over it. Everything else about it is the adapter's: its members,
 * read and written there, and its prototype, so `instanceof` answers the same. A method runs on the
 * adapter, so a class keeps its own state and private fields. The members a class has on its
 * prototype are listed as own ones, so a spread of the result carries them.
 */
export function overlayAdapter<A extends object>(adapter: A, overrides: object): A {
  const bound = new Map<PropertyKey, { fn: (...args: unknown[]) => unknown; to: unknown }>();
  const read = (key: PropertyKey): unknown => {
    const value: unknown = Reflect.get(adapter, key);
    // A class is itself, not a method, and what every object has asks about the object it is called on.
    if (typeof value !== 'function' || key === 'constructor' || value === Reflect.get(Object.prototype, key)) return value;
    let held = bound.get(key);
    if (held?.fn !== value) bound.set(key, (held = { fn: value as never, to: value.bind(adapter) }));
    return held.to;
  };
  const laid = { ...overrides };
  return new Proxy(laid, {
    get: (own, key) => (Object.hasOwn(own, key) ? Reflect.get(own, key) : read(key)),
    has: (own, key) => Object.hasOwn(own, key) || Reflect.has(adapter, key),
    set: (own, key, value) => Reflect.set(Object.hasOwn(own, key) ? own : adapter, key, value),
    deleteProperty: (own, key) => Reflect.deleteProperty(Object.hasOwn(own, key) ? own : adapter, key),
    getPrototypeOf: () => Reflect.getPrototypeOf(adapter),
    ownKeys: (own) => [...new Set([...memberKeys(adapter), ...Reflect.ownKeys(own)])],
    getOwnPropertyDescriptor(own, key) {
      if (Object.hasOwn(own, key)) return Reflect.getOwnPropertyDescriptor(own, key);
      if (!memberKeys(adapter).has(key)) return undefined;
      return { value: read(key), writable: true, enumerable: true, configurable: true };
    },
  }) as A;
}
