/**
 * `adapter` with `overrides` laid over it. Every other member reads through to the adapter,
 * prototype methods included, and a method runs on the adapter, so a class keeps its own state
 * and private fields.
 */
export function overlayAdapter<A extends object>(adapter: A, overrides: object): A {
  const out = {} as A;
  const bound = new Map<PropertyKey, { fn: (...args: unknown[]) => unknown; to: unknown }>();
  const read = (key: PropertyKey): unknown => {
    const value: unknown = Reflect.get(adapter, key);
    if (typeof value !== 'function') return value;
    let held = bound.get(key);
    if (held?.fn !== value) bound.set(key, (held = { fn: value as never, to: value.bind(adapter) }));
    return held.to;
  };
  for (let o: object | null = adapter; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
    for (const key of Reflect.ownKeys(o)) {
      if (key === 'constructor' || Object.hasOwn(out, key)) continue;
      Object.defineProperty(out, key, {
        get: () => read(key),
        set: (value: unknown) => { Reflect.set(adapter, key, value); },
        enumerable: true,
        configurable: true,
      });
    }
  }
  for (const key of Reflect.ownKeys(overrides)) {
    Object.defineProperty(out, key, { ...Reflect.getOwnPropertyDescriptor(overrides, key), enumerable: true });
  }
  return new Proxy(out, {
    get: (target, key, receiver) => Reflect.has(target, key) ? Reflect.get(target, key, receiver) : read(key),
    has: (target, key) => Reflect.has(target, key) || Reflect.has(adapter, key),
    set: (target, key, value, receiver) => Reflect.has(target, key)
      ? Reflect.set(target, key, value, receiver) : Reflect.set(adapter, key, value),
  });
}
