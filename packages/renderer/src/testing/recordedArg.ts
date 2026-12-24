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
