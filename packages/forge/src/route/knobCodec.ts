import { isPlainObject } from '@weasel-js/core';
import { setOwn } from '@weasel-js/registry';
import {
  type PrefLeaf, type PrefList, type PrefMap, type PrefNumber, type PrefObject, type PrefUnion, prefChildrenOf, prefClampNumber,
  prefIsClearable, prefIsEncoded, prefLeafLacks, prefListHeld, prefObjectField, prefObjectOf, prefObjectWithField, prefSectionLeaves, prefVariantOf,
} from '@weasel-js/prefs-schema';
import { decodeJson, encodeJson, isArrayIndex, isMarkedJson } from './knobJson';
import { encodeKnob } from './encodeKnob';
import { isOmissionMark, markOf } from '../csf/unsentMark';

/** What a knob's value is decoded against: its schema leaf's declared kind, its default, and below its kind an
 *  enum's choices and the leaves a list, a map, an object or a union holds. */
export interface KnobLeaf {
  kind: string | null;
  default: unknown;
  annotations?: Pick<PrefNumber, 'min' | 'max' | 'endless'> & {
    options?: readonly { value: string }[];
    item?: PrefLeaf;
    /** The fewest and the most entries a list may hold: a param with fewer or more is refused. */
    minItems?: number;
    maxItems?: number;
    children?: PrefObject['children'];
    /** Lifts scalar storage into an object. A frame description carries a null marker for the function. */
    fromScalar?: PrefObject['fromScalar'] | null;
    tag?: string;
    variants?: Readonly<Record<string, PrefObject>>;
    /** The leaf may be unset; an empty param carries it so. */
    clearable?: boolean;
    /** Set on a leaf that stores something other than its kind's own value, `null` where what reads it back is out of
     *  reach. Its param carries the stored value as JSON. */
    encoding?: unknown;
  };
}

type Codec = 'number' | 'boolean' | 'string' | 'enum' | 'json';

/** `leaf` as the leaf of a settings schema, which is what says what a value of it is. */
const prefOf = (leaf: KnobLeaf): PrefLeaf => ({ ...leaf.annotations, kind: leaf.kind, default: leaf.default }) as unknown as PrefLeaf;

/** What a config holds for `leaf` at its default: nothing for one with an `encoding`, whose `default` is what its
 *  control shows. */
export const knobDefault = (leaf: KnobLeaf): unknown => (prefIsEncoded(prefOf(leaf)) ? undefined : leaf.default);

/** How a leaf's value travels: by its declared kind first, then by the type of its default. */
export function codecOf(leaf: KnobLeaf): Codec | null {
  if (prefIsEncoded(prefOf(leaf))) return 'json';
  switch (leaf.kind) {
    case 'number':
    case 'boolean':
    case 'string':
    case 'enum':
      return leaf.kind;
    case 'color':
      return 'string';
    case 'list':
    case 'map':
    case 'object':
    case 'union':
    case 'json':
      return 'json';
  }
  const d = leaf.default;
  if (typeof d === 'number' || typeof d === 'boolean' || typeof d === 'string') return typeof d as Codec;
  return Array.isArray(d) || isPlainObject(d) ? 'json' : null;
}

/** Whether `value` is something `leaf` could hold. A leaf with an `encoding` holds whatever that writes, and one of a
 *  kind not known here holds anything; an object's or a union's field left out is at its default. */
function holds(leaf: PrefLeaf, value: unknown): boolean {
  if (prefIsEncoded(leaf) || (value === undefined && prefIsClearable(leaf))) return true;
  switch (leaf.kind) {
    case 'number':
    case 'boolean':
      return typeof value === leaf.kind;
    case 'string':
    case 'color':
      return typeof value === 'string';
    case 'enum': {
      const { options } = leaf as { options?: readonly { value: string }[] };
      return typeof value === 'string' && (!options || options.some((o) => o.value === value));
    }
    case 'list': {
      if (!Array.isArray(value) || prefListHeld(leaf as PrefList, value) !== value) return false;
      const { item } = leaf as Partial<PrefList>;
      // A list given no item holds strings, as `f.list` makes one; an entry kept in the frame stands in any list.
      return value.every((entry) =>
        isOmissionMark(entry) ||
        (item ? holds(item, entry) : typeof entry === 'string') ||
        (isPlainObject(entry) && Object.keys(entry).length === 1 && markOf(entry) !== undefined),
      );
    }
    case 'map': {
      const { item } = leaf as Partial<PrefMap>;
      return isPlainObject(value) && (!item || Object.values(value).every((entry) => holds(item, entry)));
    }
    case 'object': {
      const object = leaf as PrefObject;
      if (object.fromScalar === null && (value === null || ['string', 'number', 'boolean'].includes(typeof value))) return true;
      const held = prefObjectOf(object, value);
      return held !== undefined && fieldsHold(object, held);
    }
    case 'union': {
      if (!isPlainObject(value)) return false;
      if (prefLeafLacks(leaf) !== undefined) return true;
      if (markOf(value) && prefObjectField(value, (leaf as PrefUnion).tag) === undefined) return true;
      const variant = prefVariantOf(leaf as PrefUnion, value);
      return variant !== undefined && fieldsHold(variant[1], value, (leaf as PrefUnion).tag);
    }
    default:
      return true;
  }
}

/** Whether each field `leaf` describes holds what `value` has there, but for the one at `tag`, which named the variant. */
function fieldsHold(leaf: PrefObject, value: Record<string, unknown>, tag?: string): boolean {
  return prefSectionLeaves(prefChildrenOf(leaf)).every(([key, child]) => {
    const held = prefObjectField(value, key);
    if (key === tag || held === undefined) return true;
    if (tag?.startsWith(`${key}.`) && child.kind === 'object') {
      return isPlainObject(held) && fieldsHold(child as PrefObject, held, tag.slice(key.length + 1));
    }
    return holds(child, held);
  });
}

/** Whether `value` is something a JSON `leaf` could hold, so a well-formed param of the wrong type is refused. */
function fits(value: unknown, leaf: KnobLeaf): boolean {
  switch (leaf.kind) {
    case 'boolean':
    case 'enum':
    case 'list':
    case 'map':
    case 'object':
    case 'union':
      return holds(prefOf(leaf), value);
    case 'json':
      return true;
  }
  const d = leaf.default;
  if (Array.isArray(d)) return Array.isArray(value);
  if (isPlainObject(d)) return isPlainObject(value);
  return true;
}

/**
 * One param read as `leaf`'s type: `{ value }`, or undefined for a param that does not parse as one — a number that
 * is not a number, an option the enum does not list, malformed JSON. A bare boolean param (`?dark`) reads as true.
 * A number is held to its leaf's range, nested ones included, as a stored trial's is. An enum's param is one of its
 * options, or a value marked with `~` and JSON. String and color knobs also accept marked strings. A JSON knob
 * accepts a bare literal string when it neither parses as JSON nor starts like a JSON object, array, string, or mark.
 */
export function decodeKnob(raw: string, leaf: KnobLeaf): { value: unknown } | undefined {
  const decoded = parsedKnob(raw, leaf);
  return decoded && { value: clamped(prefOf(leaf), decoded.value) };
}

/** `value`, which `leaf` {@link holds}, with each number in it held to its own leaf's range. */
function clamped(leaf: PrefLeaf, value: unknown): unknown {
  if (prefIsEncoded(leaf)) return value;
  switch (leaf.kind) {
    case 'number':
      return typeof value === 'number' ? prefClampNumber(leaf as PrefNumber, value) : value;
    case 'list': {
      const { item } = leaf as Partial<PrefList>;
      if (!Array.isArray(value) || !item) return value;
      let changed = false;
      const read = value.map((entry) => {
        const next = clamped(item, entry);
        changed ||= !Object.is(next, entry);
        return next;
      });
      if (!changed) return value;
      for (const [key, member] of Object.entries(value)) {
        if (!isArrayIndex(key)) setOwn(read as unknown as Record<string, unknown>, key, member);
      }
      return read;
    }
    case 'map': {
      const { item } = leaf as Partial<PrefMap>;
      if (!isPlainObject(value) || !item) return value;
      let out: Record<string, unknown> | undefined;
      for (const [key, entry] of Object.entries(value)) {
        const next = clamped(item, entry);
        if (Object.is(next, entry)) continue;
        out ??= { ...value };
        setOwn(out, key, next);
      }
      return out ?? value;
    }
    case 'object': {
      const object = leaf as PrefObject;
      const held = prefObjectOf(object, value);
      if (held === undefined) return value;
      const read = clampedFields(object, held);
      return read === held ? value : read;
    }
    case 'union': {
      const variant = prefVariantOf(leaf as PrefUnion, value);
      return variant ? clampedFields(variant[1], value as Record<string, unknown>) : value;
    }
    default:
      return value;
  }
}

function clampedFields(leaf: PrefObject, value: Record<string, unknown>): Record<string, unknown> {
  let out = value;
  for (const [key, child] of prefSectionLeaves(prefChildrenOf(leaf))) {
    const held = prefObjectField(value, key);
    if (held === undefined) continue;
    const read = clamped(child, held);
    if (!Object.is(read, held)) out = prefObjectWithField(leaf, out, key, read);
  }
  return out;
}

/** Whether `raw` is one of the options `leaf` lists; true of any where it lists none. */
export const isListedOption = (leaf: KnobLeaf, raw: unknown): boolean =>
  !leaf.annotations?.options || leaf.annotations.options.some((o) => o.value === raw);

const offersEmptyOption = (leaf: KnobLeaf): boolean =>
  leaf.kind === 'enum' && (leaf.annotations?.options?.some(({ value }) => value === '') ?? false);

/** The param carrying a cleared value, disambiguated from an offered empty-string option. */
export function encodeClearedLeaf(leaf: KnobLeaf): string | undefined {
  return offersEmptyOption(leaf) ? encodeLeafValue(leaf, undefined) : '';
}

/** The param carrying `value` of `leaf`, which {@link decodeKnob} reads back; undefined for a value none can carry. */
export function encodeLeafValue(leaf: KnobLeaf, value: unknown): string | undefined {
  const codec = codecOf(leaf);
  if (codec === 'json') return encodeJson(value);
  if (typeof value === 'string' &&
      (codec === 'string' || codec === 'enum') && isMarkedJson(value) && parsedJson(value)) return encodeJson(value, true);
  if (codec === 'enum' && !isListedOption(leaf, value)) return encodeJson(value, true);
  return encodeKnob(value);
}

/** A literal string safe to share with a reader that might expect JSON. */
function isBareString(raw: string): boolean {
  const content = raw.trimStart();
  return content !== '' && !/^[{\["~]/.test(content) && parsedJson(raw) === undefined;
}

export function encodeLinkValue(value: unknown): string | undefined {
  return typeof value === 'string' && !isBareString(value) ? encodeJson(value, true) : encodeKnob(value);
}

function parsedKnob(raw: string, leaf: KnobLeaf): { value: unknown } | undefined {
  const codec = codecOf(leaf);
  if (raw === '' && leaf.annotations?.clearable && (codec === 'number' || (codec === 'enum' && !offersEmptyOption(leaf)))) {
    return { value: undefined };
  }
  switch (codec) {
    case 'number': {
      const n = raw.trim() === '' ? Number.NaN : Number(raw);
      return Number.isNaN(n) ? undefined : { value: n };
    }
    case 'boolean':
      if (raw === '' || raw === 'true' || raw === '1') return { value: true };
      if (raw === 'false' || raw === '0') return { value: false };
      return undefined;
    case 'string': {
      const marked = isMarkedJson(raw) ? parsedJson(raw) : undefined;
      return typeof marked?.value === 'string' ? marked : { value: raw };
    }
    case 'enum':
      return (isMarkedJson(raw) ? parsedJson(raw) : undefined) ?? (isListedOption(leaf, raw) ? { value: raw } : undefined);
    case 'json': {
      const parsed = parsedJson(raw) ?? (isBareString(raw) ? { value: raw } : undefined);
      return parsed && fits(parsed.value, leaf) ? parsed : undefined;
    }
    default:
      return undefined;
  }
}

function parsedJson(raw: string): { value: unknown } | undefined {
  try {
    return { value: decodeJson(raw) };
  } catch {
    return undefined;
  }
}
