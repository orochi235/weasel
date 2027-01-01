import { codePointFloor, getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { prefClampNumber } from './bounds';
import { sectionLeavesUnchecked } from './helpers';
import { prefKnownKind } from './kinds';
import { prefIsClearable, prefStoredDefault, prefValueAbsent } from './leafValue';
import { prefLiftScalar, prefObjectField, prefObjectWithField } from './object';
import { prefChildrenOf, prefLackedField } from './lacks';
import { prefListHeld, type PrefList } from './list';
import type { PrefMap } from './map';
import { endlessAllows } from './numbers';
import { prefTaggedAs, prefVariantOf, type PrefUnion } from './union';
import type { PrefBoolean, PrefEnum, PrefLeaf, PrefNumber, PrefObject, PrefString } from './schema';

/** Decides what a stored value reads as for one kind of leaf: the value to
 *  read, or `undefined` for "invalid, read the default". */
export type PrefValidator = (stored: unknown, leaf: PrefLeaf) => unknown;

const unwrappedNumbers = new WeakSet<object>();

function storedNumber(stored: unknown): unknown {
  if (!isPlainObject(stored) || !Object.hasOwn(stored, '$infinity') || unwrappedNumbers.has(stored)) return stored;
  const keys = Object.keys(stored).length;
  if (keys === 1 && stored.$infinity === 1) return Infinity;
  if (keys === 1 && stored.$infinity === -1) return -Infinity;
  if (keys === 2 && stored.$infinity === 0 && isPlainObject(stored.value)) {
    // An unwrapped value may itself look like a marker, including on a second repair.
    unwrappedNumbers.add(stored.value);
    return stored.value;
  }
  return stored;
}

/** What `stored` reads as for `leaf`. Never writes anything back: a schema
 *  rolled back finds the original still in storage. A clearable leaf holding
 *  nothing, `null` included, reads as cleared: `undefined`. One with an `encoding` is read in its stored form, holding
 *  nothing where a validator refuses what is stored. A registered kind reads what its `check` answers. A `list` or `map` with no `item`, which an app's own
 *  renderer draws, reads as stored, as an app-defined kind does, and so does a leaf that lacks a field its kind
 *  needs ({@link prefLeafLacks}). */
export function repairPrefValue(
  leaf: PrefLeaf,
  stored: unknown,
  validators?: Readonly<Record<string, PrefValidator>>,
): unknown {
  if (leaf.kind === 'number') {
    if ((leaf as PrefNumber).encoding) stored = storedNumber(stored);
    else if (stored === 'Infinity') stored = Infinity;
    else if (stored === '-Infinity') stored = -Infinity;
  }
  if (prefIsClearable(leaf) && prefValueAbsent(leaf, stored)) return undefined;
  const validate = validators && getOwn(validators, leaf.kind);
  if (validate) {
    try {
      const out = validate(stored, leaf);
      return out === undefined ? prefStoredDefault(leaf) : out;
    } catch {
      return prefStoredDefault(leaf);
    }
  }
  const kind = prefKnownKind(leaf.kind);
  if (kind && prefLackedField(leaf, kind) !== undefined) return stored;
  switch (leaf.kind) {
    case 'number': {
      const number = leaf as PrefNumber;
      return number.encoding ? stored : repairNumber(number, stored);
    }
    case 'boolean':
      return (leaf as PrefBoolean).encoding || typeof stored === 'boolean' ? stored : leaf.default;
    case 'string': {
      return typeof stored === 'string' ? prefStringHeld(leaf as PrefString, stored) : leaf.default;
    }
    case 'field':
      return typeof stored === 'string' ? stored : leaf.default;
    case 'enum': {
      const e = leaf as PrefEnum;
      if (e.encoding) return stored;
      return e.options.some((o) => o.value === stored) ? stored : leaf.default;
    }
    case 'object':
      if (isPlainObject(stored)) return repairFields(leaf as PrefObject, stored as Record<string, unknown>, validators);
      return repairScalar(leaf as PrefObject, stored, validators);
    case 'map':
      return (leaf as Partial<PrefMap>).item === undefined ? stored : repairMap(leaf as PrefMap, stored, validators);
    case 'union':
      return repairUnion(leaf as PrefUnion, stored, validators);
    case 'list':
      return (leaf as Partial<PrefList>).item === undefined ? stored : repairList(leaf as PrefList, stored, validators);
    default: {
      const check = kind?.def?.check;
      if (check === undefined) return stored;
      const read = check(stored, leaf);
      return read === undefined ? leaf.default : read;
    }
  }
}

type Validators = Readonly<Record<string, PrefValidator>> | undefined;

/**
 * Each field the object holds reads as its own leaf would. A field it omits
 * stays omitted: absent is a state of its own (no dash, no shadow), and not
 * the field at its default. Fields no leaf describes pass through.
 */
function repairFields(leaf: PrefObject, stored: Record<string, unknown>, validators: Validators): unknown {
  let out = stored;
  for (const [key, field] of sectionLeavesUnchecked(prefChildrenOf(leaf))) {
    const held = prefObjectField(stored, key);
    if (held === undefined) continue;
    const read = repairPrefValue(field, held, validators);
    if (!Object.is(read, held)) out = prefObjectWithField(leaf, out, key, read);
  }
  return out;
}

/** The fields as the tagged variant's leaves read them, under the tag they were stored with: the tag picks the
 *  variant, so no field of it rewrites the tag. */
function repairUnion(leaf: PrefUnion, stored: unknown, validators: Validators): unknown {
  const variant = prefVariantOf(leaf, stored);
  if (!variant) return leaf.default;
  const read = repairFields(variant[1], stored as Record<string, unknown>, validators) as Record<string, unknown>;
  return prefObjectField(read, leaf.tag) === variant[0] ? read : prefTaggedAs(leaf, read, variant[0]);
}

/**
 * A scalar an object leaf lifts with `fromScalar` stays as it was stored while the object it lifts to reads as it is,
 * and reads as that object repaired where it does not. One that lifts to no object reads as the default.
 */
function repairScalar(leaf: PrefObject, stored: unknown, validators: Validators): unknown {
  if (!leaf.fromScalar) return leaf.default;
  const lifted = prefLiftScalar(leaf, stored);
  if (!isPlainObject(lifted)) return leaf.default;
  const read = repairFields(leaf, lifted as Record<string, unknown>, validators);
  return read === lifted ? stored : read;
}

/** Each value reads as `item` would on its own, under the key it was stored at. */
function repairMap(leaf: PrefMap, stored: unknown, validators: Validators): unknown {
  if (!isPlainObject(stored)) return leaf.default;
  const held = stored as Record<string, unknown>;
  let out: Record<string, unknown> | undefined;
  for (const [key, value] of Object.entries(held)) {
    const read = repairPrefValue(leaf.item, value, validators);
    if (Object.is(read, value)) continue;
    out ??= { ...held };
    setOwn(out, key, read);
  }
  return out ?? stored;
}

/** Each entry reads as `item` would on its own, so one bad entry costs that entry and not the list. A hole reads as
 *  an entry holding `undefined` does. */
function repairList(
  leaf: PrefList,
  stored: unknown,
  validators?: Readonly<Record<string, PrefValidator>>,
): unknown {
  if (!Array.isArray(stored)) return leaf.default;
  const kept = prefListHeld(leaf, stored);
  if (kept === leaf.default) return leaf.default;
  const read = Array.from(kept, (entry) => repairPrefValue(leaf.item, entry, validators));
  const same = kept === stored && read.every((entry, i) => Object.hasOwn(stored, i) && Object.is(entry, stored[i]));
  return same ? stored : read;
}

function repairNumber(leaf: PrefNumber, stored: unknown): unknown {
  if (typeof stored !== 'number' || Number.isNaN(stored)) return leaf.default;
  if (endlessAllows(leaf.endless, stored)) return stored;
  const v = prefClampNumber(leaf, stored);
  return Number.isFinite(v) ? v : leaf.default;
}

/** What the string leaf `leaf` reads `text` as: cut to its `maxLength`, or one shorter where that would split a
 *  surrogate pair. */
export function prefStringHeld(leaf: PrefString, text: string): string {
  const { maxLength } = leaf;
  return maxLength !== undefined && text.length > maxLength ? text.slice(0, codePointFloor(text, maxLength)) : text;
}
