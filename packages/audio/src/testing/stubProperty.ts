export function stubProperty(target: object, key: PropertyKey, value: unknown): () => void {
  const saved = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, {
    value, writable: true, configurable: true, enumerable: saved?.enumerable ?? false,
  });
  return () => {
    if (saved) Object.defineProperty(target, key, saved);
    else Reflect.deleteProperty(target, key);
  };
}
