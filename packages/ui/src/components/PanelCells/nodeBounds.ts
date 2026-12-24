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

/** `record` as a bound read reads it once `value` is written at `path`: a field bounded by its neighbor in the same
 *  write is held to what that write stores there. */
export function recordAfter(record: PanelRecord, path: string, value: unknown): PanelRecord {
  return {
    valueAt: (at) => {
      if (at === path) return value;
      return at.startsWith(`${path}.`) ? prefObjectField(value as Record<string, unknown>, at.slice(path.length + 1)) : record.valueAt(at);
    },
  };
}

/**
 * What a write of `value` stores into `record` at `leaf`: a number held to that
 * record's bounds, and an object with each field the write changed from `held`
 * held to its own, a union's as its variant's, and a list's or a map's entries the
 * write changed each as its item. Bounds read `record`, so it reads as the record will once the
 * write is made: a field bounded by a neighbor the same write changes reads the new one.
 */
export function boundAt(leaf: PrefLeaf, record: PanelRecord, value: unknown, held?: unknown): unknown {
  switch (leaf.kind) {
    case 'object':
      return objectAt(leaf as PrefObject, record, value, held);
    case 'union': {
      const variant = prefVariantOf(leaf as PrefUnion, value);
      if (variant === undefined) return value;
      const same = prefVariantOf(leaf as PrefUnion, held)?.[0] === variant[0];
      return objectAt(variant[1], record, value, same ? held : undefined);
    }
    case 'list':
      return listAt(leaf as PrefList, record, value, held);
    case 'map':
      return mapAt(leaf as PrefMap, record, value, held);
    case 'number':
      return typeof value === 'number' ? prefClampNumber(leafAt(leaf, record) as PrefNumber, value) : value;
    default:
      return value;
  }
}

function listAt(leaf: PrefList, record: PanelRecord, value: unknown, held: unknown): unknown {
  if (!Array.isArray(value) || leaf.item === undefined) return value;
  const before = Array.isArray(held) ? held : undefined;
  let out: unknown[] = value;
  value.forEach((given: unknown, i) => {
    const was = before?.[i];
    if (before !== undefined && i < before.length && given === was) return;
    const bound = boundAt(leaf.item, record, given, was);
    if (bound === given) return;
    if (out === value) out = [...value];
    out[i] = bound;
  });
  return out;
}

function mapAt(leaf: PrefMap, record: PanelRecord, value: unknown, held: unknown): unknown {
  if (!isPlainObject(value) || leaf.item === undefined) return value;
  const before = isPlainObject(held) ? held : undefined;
  let out: Record<string, unknown> = value;
  for (const [key, given] of Object.entries(value)) {
    const was = before === undefined ? undefined : getOwn(before, key);
    if (before !== undefined && Object.hasOwn(before, key) && given === was) continue;
    const bound = boundAt(leaf.item, record, given, was);
    if (bound === given) continue;
    if (out === value) out = { ...value };
    setOwn(out, key, bound);
  }
  return out;
}

function objectAt(leaf: PrefObject, record: PanelRecord, value: unknown, held: unknown): unknown {
  if (!isPlainObject(value)) return value;
  // A field edit starts from the held scalar as `fromScalar` lifts it, so its fields are compared as lifted.
  const before = prefObjectOf(leaf, held);
  let out: Record<string, unknown> = value;
  for (const [key, field] of prefSectionLeaves(prefChildrenOf(leaf))) {
    const given = prefObjectField(value, key);
    const was = before === undefined ? undefined : prefObjectField(before, key);
    if (before !== undefined && given === was) continue;
    const bound = boundAt(field, record, given, was);
    if (bound !== given) out = prefObjectWithField(leaf, out, key, bound);
  }
  return out;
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
