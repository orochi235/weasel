/** `value`'s class by its tag, which holds in every realm where `instanceof` does not. */
export const tagOf = (value: unknown): string => Object.prototype.toString.call(value);

/**
 * A recorded call's argument as it stood at the call: the bytes or list copied, since a caller may refill the
 * one it passed for its next call, and anything else by identity, so a test still matches a handle with `toBe`.
 */
export function recordedArg(value: unknown): unknown {
  if (Array.isArray(value)) return value.slice();
  if (ArrayBuffer.isView(value)) {
    if (tagOf(value) !== '[object DataView]') return (value as unknown as { slice(): unknown }).slice();
    return new DataView(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
  }
  // By tag, not `instanceof`: a buffer from another realm is still a buffer.
  const tag = tagOf(value);
  return tag === '[object ArrayBuffer]' || tag === '[object SharedArrayBuffer]' ? (value as ArrayBufferLike).slice(0) : value;
}

/**
 * The WebGPU dictionary members that hold a GPU object, kept by identity even when it is a plain object, as a
 * fake's handles and a test's hand-built ones are.
 */
const HANDLE_KEYS: ReadonlySet<string> = new Set([
  'device', 'view', 'resolveTarget', 'querySet', 'texture', 'buffer', 'sampler', 'layout', 'module', 'resource',
]);

const isPlain = (value: object): boolean => {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * A WebGPU descriptor as it stood at the call that took it: its nested dictionaries and lists copied (an extent or
 * a color as an object or an iterable, `viewFormats`, a pass's attachments), since a caller may change and reuse
 * the one it passed, and every GPU object in it by identity.
 */
export function recordedDescriptor<T>(desc: T): T {
  return copied(desc, false) as T;
}

function copied(value: unknown, handle: boolean): unknown {
  if (value === null || typeof value !== 'object' || handle) return value;
  if (ArrayBuffer.isView(value) || tagOf(value) === '[object ArrayBuffer]') return recordedArg(value);
  // A list a caller passed as any iterable, as WebGPU takes `sequence<>`.
  if (Symbol.iterator in value) return Array.from(value as Iterable<unknown>, (v) => copied(v, false));
  // A GPU object of a real device.
  if (!isPlain(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) out[key] = copied(v, HANDLE_KEYS.has(key));
  return out;
}
