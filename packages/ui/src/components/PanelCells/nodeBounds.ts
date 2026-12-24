import { getOwn, setOwn, isPlainObject } from '@weasel-js/registry';
import {
  isPrefLeaf, prefChildrenOf, prefVariantsOf, prefClampNumber, prefBoundedNumber, prefObjectField, prefObjectOf, prefObjectWithField, prefSectionLeaves, prefVariantOf,
  type PrefLeaf, type PrefList, type PrefMap, type PrefNumber, type PrefObject, type PrefSection, type PrefUnion,
} from '@weasel-js/prefs';
import type { PanelRecord } from './model';

/** `leaf` as it bounds `record`: a number leaf's `minAt` and `maxAt` read against the record's own values. */
export function leafAt(leaf: PrefLeaf, record: PanelRecord): PrefLeaf {
  return leaf.kind === 'number' ? prefBoundedNumber(leaf as PrefNumber, (path) => record.valueAt(path)) : leaf;
}

/** One of several writes made together into a record: the value given at `path`, and what the record held there. */
export interface HeldWrite {
  path: string;
  leaf: PrefLeaf;
  value: unknown;
  held: unknown;
}

/** How one settling of writes reads the record as it stands so far, and how many bounded fields it has met. */
interface Settling {
  read: (path: string) => unknown;
  bounded: number;
  changed: boolean;
}

type Put = (stored: unknown) => void;

/**
 * What each of `writes`, made together into `record`, stores there: each number held to its bounds, read against
 * what the others store. Fields are held one at a time in declared order, each from the value it was given and
 * against what the fields before it now store, and swept again until nothing changes. An object's, a union's, a
 * list's, or a map's field the write left as `held` stays as held.
 */
export function boundWrites(record: PanelRecord, writes: readonly HeldWrite[]): unknown[] {
  const stored = writes.map((w) => w.value);
  const read = (at: string): unknown => {
    for (let i = writes.length - 1; i >= 0; i--) {
      const { path } = writes[i]!;
      if (at === path) return stored[i];
      if (at.startsWith(`${path}.`)) return valueWithin(stored[i], at.slice(path.length + 1));
    }
    return record.valueAt(at);
  };
  const settling: Settling = { read, bounded: 0, changed: false };
  let cap = 0;
  for (let pass = 0; pass === 0 || (settling.changed && pass <= cap); pass++) {
    settling.changed = false;
    settling.bounded = 0;
    writes.forEach((w, i) => holdAt(settling, w.leaf, w.value, w.held, stored[i], (v) => { stored[i] = v; }));
    if (pass === 0) cap = settling.bounded;
  }
  return stored;
}

/** The value at the dotted `path` inside `value`, through the own keys of any object, a list's indices among them. */
function valueWithin(value: unknown, path: string): unknown {
  let cursor = value;
  for (const step of path.split('.')) {
    if (cursor === null || typeof cursor !== 'object' || !Object.hasOwn(cursor, step)) return undefined;
    cursor = getOwn(cursor as Record<string, unknown>, step);
  }
  return cursor;
}

/** Holds `given` at `leaf` to its bounds, passing `put` what it stores wherever that differs from `current`. */
function holdAt(settling: Settling, leaf: PrefLeaf, given: unknown, held: unknown, current: unknown, put: Put): void {
  const store: Put = (v) => {
    settling.changed = true;
    put(v);
  };
  switch (leaf.kind) {
    case 'object':
      return objectAt(settling, leaf as PrefObject, given, held, current, store);
    case 'union': {
      const variant = prefVariantOf(leaf as PrefUnion, given);
      if (variant === undefined) return;
      const same = prefVariantOf(leaf as PrefUnion, held)?.[0] === variant[0];
      return objectAt(settling, variant[1], given, same ? held : undefined, current, store);
    }
    case 'list':
      return listAt(settling, leaf as PrefList, given, held, current, store);
    case 'map':
      return mapAt(settling, leaf as PrefMap, given, held, current, store);
    case 'number':
      return numberAt(settling, leaf as PrefNumber, given, current, store);
    default:
  }
}

function numberAt(settling: Settling, leaf: PrefNumber, given: unknown, current: unknown, put: Put): void {
  if (typeof given !== 'number') return;
  if (leaf.minAt !== undefined || leaf.maxAt !== undefined) settling.bounded++;
  const bound = prefClampNumber(prefBoundedNumber(leaf, settling.read), given);
  if (!Object.is(bound, current)) put(bound);
}

function listAt(settling: Settling, leaf: PrefList, given: unknown, held: unknown, current: unknown, put: Put): void {
  if (!Array.isArray(given) || leaf.item === undefined) return;
  const before = Array.isArray(held) ? held : undefined;
  let out: unknown[] = Array.isArray(current) ? current : given;
  given.forEach((value: unknown, i) => {
    const was = before?.[i];
    if (before !== undefined && i < before.length && value === was) return;
    holdAt(settling, leaf.item, value, was, out[i], (v) => {
      out = [...out];
      out[i] = v;
      put(out);
    });
  });
}

function mapAt(settling: Settling, leaf: PrefMap, given: unknown, held: unknown, current: unknown, put: Put): void {
  if (!isPlainObject(given) || leaf.item === undefined) return;
  const before = isPlainObject(held) ? held : undefined;
  let out: Record<string, unknown> = isPlainObject(current) ? current : given;
  for (const [key, value] of Object.entries(given)) {
    const was = before === undefined ? undefined : getOwn(before, key);
    if (before !== undefined && Object.hasOwn(before, key) && value === was) continue;
    holdAt(settling, leaf.item, value, was, getOwn(out, key), (v) => {
      out = { ...out };
      setOwn(out, key, v);
      put(out);
    });
  }
}

function objectAt(settling: Settling, leaf: PrefObject, given: unknown, held: unknown, current: unknown, put: Put): void {
  if (!isPlainObject(given)) return;
  // A field edit starts from the held scalar as `fromScalar` lifts it, so its fields are compared as lifted.
  const before = prefObjectOf(leaf, held);
  let out: Record<string, unknown> = isPlainObject(current) ? current : given;
  for (const [key, field] of prefSectionLeaves(prefChildrenOf(leaf))) {
    const value = prefObjectField(given, key);
    const was = before === undefined ? undefined : prefObjectField(before, key);
    if (before !== undefined && value === was) continue;
    holdAt(settling, field, value, was, prefObjectField(out, key), (v) => {
      out = prefObjectWithField(leaf, out, key, v);
      put(out);
    });
  }
}

/** `children` with each leaf replaced by what `fn` makes of it, sections kept; the same object when none changed. */
function mapFields(children: PrefObject['children'], fn: (leaf: PrefLeaf) => PrefLeaf): PrefObject['children'] {
  let out: PrefObject['children'] | undefined;
  for (const [key, child] of Object.entries(children)) {
    const next = isPrefLeaf(child) ? fn(child) : mapSection(child, fn);
    if (next === child) continue;
    out ??= { ...children };
    setOwn(out, key, next);
  }
  return out ?? children;
}

function mapSection(section: PrefSection, fn: (leaf: PrefLeaf) => PrefLeaf): PrefSection {
  const members = mapFields(section.members, fn);
  return members === section.members ? section : { ...section, members };
}

/**
 * `leaf` as one control over `records` draws it: each record's own bounds, and
 * across several the loosest of them, so a value one record may take is not
 * refused for another's sake. Each write is then held to its record's own. An
 * object leaf has its fields drawn so.
 */
export function leafAcross(leaf: PrefLeaf, records: readonly PanelRecord[]): PrefLeaf {
  switch (leaf.kind) {
    case 'object': {
      const object = leaf as PrefObject;
      const declared = prefChildrenOf(object);
      const children = mapFields(declared, (field) => leafAcross(field, records));
      return children === declared ? leaf : ({ ...object, children } as PrefLeaf);
    }
    case 'union':
      return unionAcross(leaf as PrefUnion, records);
    case 'list':
    case 'map': {
      const { item } = leaf as PrefList | PrefMap;
      const drawn = item === undefined ? item : leafAcross(item, records);
      return drawn === item ? leaf : ({ ...leaf, item: drawn } as PrefLeaf);
    }
    case 'number':
      return numberAcross(leaf as PrefNumber, records);
    default:
      return leaf;
  }
}

function unionAcross(leaf: PrefUnion, records: readonly PanelRecord[]): PrefLeaf {
  let variants: PrefUnion['variants'] | undefined;
  for (const [key, variant] of Object.entries(prefVariantsOf(leaf))) {
    const drawn = leafAcross(variant, records);
    if (drawn === variant) continue;
    variants ??= { ...leaf.variants };
    setOwn(variants, key, drawn);
  }
  return variants === undefined ? leaf : ({ ...leaf, variants } as PrefLeaf);
}

function numberAcross(leaf: PrefNumber, records: readonly PanelRecord[]): PrefLeaf {
  const { minAt, maxAt } = leaf;
  if ((minAt === undefined && maxAt === undefined) || records.length === 0) return leaf;
  const each = records.map((record) => leafAt(leaf, record) as PrefNumber);
  const loosest = (pick: (n: PrefNumber) => number | undefined, by: (a: number, b: number) => number): number | undefined => {
    let out: number | undefined;
    for (const n of each) {
      const bound = pick(n);
      if (bound === undefined) return undefined;
      out = out === undefined ? bound : by(out, bound);
    }
    return out;
  };
  const { minAt: _min, maxAt: _max, min: _lo, max: _hi, ...rest } = leaf;
  const min = loosest((n) => n.min, Math.min);
  const max = loosest((n) => n.max, Math.max);
  return { ...rest, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) } as PrefLeaf;
}
