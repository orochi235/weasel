import { setOwn } from '@weasel-js/registry';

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

/** The descriptors a fake device records, each a WebGPU dictionary. */
type RecordedDescriptor =
  | GPUBufferDescriptor | GPUTextureDescriptor | GPUTextureViewDescriptor | GPURenderPassDescriptor | GPUCanvasConfiguration;

/** Every member of a `RecordedDescriptor`, or of a dictionary in one, that holds a GPU object. */
const HANDLE_KEYS: ReadonlySet<string> = new Set(['device', 'view', 'resolveTarget', 'querySet', 'occlusionQuerySet']);

/**
 * A WebGPU descriptor as it stood at the call that took it: its nested dictionaries and lists copied (an extent or
 * a color as an object or an iterable, `viewFormats`, a pass's attachments), since a caller may change and reuse
 * the one it passed, and every GPU object in it by identity. What a value is follows from the member holding it, not
 * from its class: a caller's own class may be a dictionary, and a fake's plain object a GPU object.
 */
export function recordedDescriptor(desc: GPUBufferDescriptor): GPUBufferDescriptor;
export function recordedDescriptor(desc: GPUTextureDescriptor): GPUTextureDescriptor;
export function recordedDescriptor(desc: GPURenderPassDescriptor): GPURenderPassDescriptor;
export function recordedDescriptor(desc: GPUCanvasConfiguration): GPUCanvasConfiguration;
export function recordedDescriptor(desc: GPUTextureViewDescriptor): GPUTextureViewDescriptor;
export function recordedDescriptor(desc: RecordedDescriptor): RecordedDescriptor {
  return copied(desc, new Map()) as RecordedDescriptor;
}

/** `value` copied, `seen` holding the copy of each dictionary met so far, since a class may refer back to itself. */
function copied(value: unknown, seen: Map<object, unknown>): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (ArrayBuffer.isView(value) || tagOf(value) === '[object ArrayBuffer]') return recordedArg(value);
  if (seen.has(value)) return seen.get(value);
  // A list a caller passed as any iterable, as WebGPU takes `sequence<>`.
  if (Symbol.iterator in value) return Array.from(value as Iterable<unknown>, (v) => copied(v, seen));
  const out: Record<string, unknown> = {};
  seen.set(value, out);
  for (const key of memberNames(value)) {
    const member: unknown = Reflect.get(value, key);
    if (typeof member !== 'function') setOwn(out, key, HANDLE_KEYS.has(key) ? member : copied(member, seen));
  }
  return out;
}

/** The names WebGPU can read a dictionary's members by: its own, and those of its prototypes short of
 *  `Object.prototype`, where a class keeps its accessors. */
function memberNames(value: object): Set<string> {
  const names = new Set<string>();
  // By what it owns, not `===`: another realm has an `Object.prototype` of its own.
  for (let at: object | null = value; at && !Object.hasOwn(at, 'isPrototypeOf'); at = Object.getPrototypeOf(at) as object | null) {
    for (const name of Object.getOwnPropertyNames(at)) names.add(name);
  }
  return names;
}
