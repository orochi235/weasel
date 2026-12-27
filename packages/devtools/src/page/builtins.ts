/** What a built-in object holds outside its own keys — in internal slots and prototype accessors — for `serialize`. */

/** What a getter threw, as the value it stands for: an app's `data` may compute a field that is not ready yet. */
export class Threw {
  constructor(readonly error: unknown) {}
}

/** `obj`'s `key`, its own or inherited, or what reading it threw. */
function field(obj: object, key: string): unknown {
  try {
    return Reflect.get(obj, key);
  } catch (error) {
    return new Threw(error);
  }
}

/** The contents of a collection, read only as far as they are walked. */
export class Entries {
  constructor(
    readonly iterator: Iterator<unknown>,
    /** Whether each entry is a key and a value. */
    readonly paired: boolean,
    /** How many there are, or undefined when only reading them all would tell. */
    readonly size: number | undefined,
  ) {}
}

/** The state of a built-in, as fields that show it. */
export interface BuiltinState {
  /** Properties read off the object, which its own keys of the same name repeat. */
  props?: [string, unknown][];
  /** The value a wrapper object boxes, or a collection's entries. */
  held?: [string, unknown];
}

export const tagOf = (value: object): string => Object.prototype.toString.call(value).slice(8, -1);

/** What `read` answers for `obj`, or undefined when it throws, as a built-in's own method does on any other object. */
function slot<T>(read: (this: never) => T, obj: object): T | undefined {
  try {
    return (read as (this: object) => T).call(obj);
  } catch {
    return undefined;
  }
}

const getterOf = <T>(proto: object, key: PropertyKey): ((this: never) => T) =>
  Object.getOwnPropertyDescriptor(proto, key)!.get as (this: never) => T;
const MAP_SIZE = getterOf<number>(Map.prototype, 'size');
const SET_SIZE = getterOf<number>(Set.prototype, 'size');
const REGEXP_FLAG = getterOf<boolean | undefined>(RegExp.prototype, 'global');
const BUFFER_LENGTH = getterOf<number>(ArrayBuffer.prototype, 'byteLength');
const TYPED_ARRAY = Object.getPrototypeOf(Uint8Array.prototype) as object;
const TYPED_KIND = getterOf<string | undefined>(TYPED_ARRAY, Symbol.toStringTag);
const TYPED_LENGTH = getterOf<number>(TYPED_ARRAY, 'length');
const UNBOX: readonly ((this: never) => unknown)[] = [
  Number.prototype.valueOf, String.prototype.valueOf, Boolean.prototype.valueOf, BigInt.prototype.valueOf, Symbol.prototype.valueOf,
];

const claimsTag = (obj: object): boolean => typeof Reflect.get(obj, Symbol.toStringTag) === 'string';

/** Whether `obj` holds no state this module reads, told without the throw each slot costs. Every built-in either has
 *  a tag of its own or takes one from its prototype. */
export function isOrdinary(obj: object): boolean {
  return Array.isArray(obj) || (tagOf(obj) === 'Object' && !claimsTag(obj) && !(obj instanceof Error));
}

/** `obj`'s time if it is a real date, from any realm, whatever its `toStringTag`; otherwise undefined. */
export const timeOf = (obj: object): number | undefined => slot(Date.prototype.getTime, obj);

/** `obj`'s kind and length if it is a real typed array, from any realm, whatever its `toStringTag`; otherwise null. */
export function typedArrayOf(obj: object): { kind: string; length: number } | null {
  const kind = slot(TYPED_KIND, obj);
  return kind === undefined ? null : { kind, length: slot(TYPED_LENGTH, obj) ?? 0 };
}

/** `obj` as a map's or set's contents, from any realm, whatever its `toStringTag`; otherwise null. */
export function collectionOf(obj: object): { kind: 'Map' | 'Set'; entries: Entries & { size: number } } | null {
  const pairs = slot(MAP_SIZE, obj);
  if (pairs !== undefined) {
    const entries = new Entries(Map.prototype.entries.call(obj as Map<unknown, unknown>), true, pairs);
    return { kind: 'Map', entries: entries as Entries & { size: number } };
  }
  const size = slot(SET_SIZE, obj);
  if (size === undefined) return null;
  const entries = new Entries(Set.prototype.values.call(obj as Set<unknown>), false, size);
  return { kind: 'Set', entries: entries as Entries & { size: number } };
}

const XYZW = ['x', 'y', 'z', 'w'];
const RECT = ['x', 'y', 'width', 'height'];
const MATRIX_2D = ['a', 'b', 'c', 'd', 'e', 'f'];
const MATRIX_3D = [1, 2, 3, 4].flatMap((column) => [1, 2, 3, 4].map((row) => `m${column}${row}`));
const matrixProps = (m: object): readonly string[] => (Reflect.get(m, 'is2D') === true ? MATRIX_2D : MATRIX_3D);

/** A platform class, read through its prototype's `brand` accessor, which throws on anything not made by the class. */
interface PlatformKind {
  name: string;
  brand: string;
  props: (obj: object) => readonly string[];
}

const kind = (name: string, brand: string, props: readonly string[]): PlatformKind => ({ name, brand, props: () => props });
const MATRIX: PlatformKind = { name: 'DOMMatrixReadOnly', brand: 'm11', props: matrixProps };
const POINT = kind('DOMPointReadOnly', 'x', XYZW);
const RECTANGLE = kind('DOMRectReadOnly', 'x', RECT);

/** The platform classes with state in accessors, by `toStringTag`. */
const PLATFORM: ReadonlyMap<string, PlatformKind> = new Map([
  ['SharedArrayBuffer', kind('SharedArrayBuffer', 'byteLength', ['byteLength'])],
  ['URL', kind('URL', 'href', ['href'])],
  ['Blob', kind('Blob', 'size', ['size', 'type'])],
  ['File', kind('File', 'name', ['name', 'size', 'type'])],
  ['DOMRect', RECTANGLE],
  ['DOMRectReadOnly', RECTANGLE],
  ['DOMPoint', POINT],
  ['DOMPointReadOnly', POINT],
  ['DOMQuad', kind('DOMQuad', 'p1', ['p1', 'p2', 'p3', 'p4'])],
  ['DOMMatrix', MATRIX],
  ['DOMMatrixReadOnly', MATRIX],
]);
const PLATFORM_COLLECTIONS: ReadonlySet<string> = new Set(['URLSearchParams', 'Headers', 'FormData']);

/** The prototype of the platform class `name`, or null where the platform lacks it. */
function platformProto(name: string): object | null {
  const found = Reflect.get(globalThis, name) as { prototype?: object } | undefined;
  return found?.prototype ?? null;
}

function platformState(obj: object, tag: string): BuiltinState {
  if (PLATFORM_COLLECTIONS.has(tag)) {
    const read = Reflect.get(platformProto(tag) ?? {}, 'entries') as ((this: never) => Iterator<unknown>) | undefined;
    const iterator = read && slot(read, obj);
    if (!iterator) return {};
    const size = field(obj, 'size');
    return { held: ['entries', new Entries(iterator, true, typeof size === 'number' ? size : undefined)] };
  }
  const found = PLATFORM.get(tag);
  const proto = found && platformProto(found.name);
  if (!found || !proto) return {};
  try {
    Reflect.get(proto, found.brand, obj);
  } catch {
    return {};
  }
  return { props: found.props(obj).map((key) => [key, field(obj, key)]) };
}

/** What `obj` holds outside its own keys, which is what tells one built-in from another of its kind; nothing for an
 *  object that is not one, or only claims to be by its `toStringTag`. */
export function builtinState(obj: object, tag: string): BuiltinState {
  const props = (...keys: string[]): BuiltinState => ({ props: keys.map((key) => [key, field(obj, key)]) });
  if (obj instanceof Error || (tag === 'Error' && !claimsTag(obj))) return props('name', 'message');
  for (const unbox of UNBOX) {
    const value = slot(unbox, obj);
    if (value !== undefined) return { held: ['value', value] };
  }
  if (slot(REGEXP_FLAG, obj) !== undefined) return props('source', 'flags');
  if (slot(BUFFER_LENGTH, obj) !== undefined || ArrayBuffer.isView(obj)) return props('byteLength');
  return platformState(obj, tag);
}
