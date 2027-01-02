import { deepEqual, isPlainObject } from '@weasel-js/registry';
import {
  prefDecodedValue, prefStoredReset, repairPrefValue, prefChildrenOf, prefLeafLacks, prefQuantityShown, prefQuantityWith,
  prefObjectField, prefObjectWithField, prefVariantDefault, prefVariantOf,
  type PrefBoolean, type PrefEnum, type PrefGroup, type PrefLeaf, type PrefList, type PrefMap, type PrefNumber, type PrefObject, type PrefQuantity,
  type PrefSection, type PrefUnion,
} from '../index';
import { sectionLeavesUnchecked } from '@weasel-js/prefs-schema/internal';
import { BUILTIN_KINDS, leafOf, type CustomKinds } from './kindSchemas';
import { NO_TYPES, typeChoice, type KindChoice, type PrefTypes } from './types';

/** The key the sample leaf sits under on every surface a kind bench draws. */
export const SAMPLE_KEY = 'sample';

/** Each surface a kind bench draws its sample on, as the schema that surface takes. */
export interface BenchSchemas {
  /** A preferences form's rows. */
  form: PrefGroup;
  /** A bar's cells. */
  bar: PrefGroup;
  /** A bar whose one button opens the sample in a popover. */
  popover: PrefGroup;
  /** A group drawn as a menu. */
  menu: PrefGroup;
  /** A node's properties: the sample stored in the node's `data`. */
  panel: PrefSection;
}

/** Where each surface reads and writes the sample: its value path under that surface's schema. */
export const BENCH_PATHS = {
  form: SAMPLE_KEY,
  bar: SAMPLE_KEY,
  popover: `open.${SAMPLE_KEY}`,
  menu: SAMPLE_KEY,
  panel: `data.${SAMPLE_KEY}`,
} as const satisfies Record<keyof BenchSchemas, string>;

/** The schema each surface draws `leaf` from. */
export function benchSchemas(leaf: PrefLeaf): BenchSchemas {
  const children = { [SAMPLE_KEY]: leaf };
  return {
    form: { name: '', children },
    bar: { name: 'Bar', as: 'bar', children },
    popover: { name: 'Bar', as: 'bar', children: { open: { name: leaf.name || 'Open', as: 'panel', icon: leaf.icon, children } } },
    menu: { name: leaf.name || 'Menu', as: 'menu', children },
    panel: { name: '', members: { [BENCH_PATHS.panel]: leaf } },
  };
}

/**
 * The kinds a bench offers, in three runs: the built-in kinds, the host's own, and its types. `union` is left out,
 * since only a type declares its variants, and so is `alias`, which draws another leaf rather than one of its own.
 */
export function benchKinds(custom: CustomKinds = {}, types: PrefTypes = NO_TYPES): { builtin: KindChoice[]; custom: KindChoice[]; types: KindChoice[] } {
  const own = Object.keys(custom).filter((k) => !(BUILTIN_KINDS as readonly string[]).includes(k));
  return {
    builtin: BUILTIN_KINDS.filter((k) => k !== 'union' && k !== 'alias').map((k) => ({ value: k, label: k })),
    custom: own.map((k) => ({ value: k, label: k })),
    types: types.filter((t) => t.type !== undefined).map((t) => ({ value: typeChoice(t.type!), label: t.type! })),
  };
}

/** A new sample of what `choice` names, a kind or a type, under a name that says what it is. */
export function sampleLeafOf(choice: string, types: PrefTypes = NO_TYPES, custom: CustomKinds = {}): PrefLeaf {
  const leaf = leafOf(choice, types, custom);
  // A separator draws no words, and a type keeps the name it was declared with.
  if (leaf.kind === 'separator' || leaf.type !== undefined) return leaf;
  const article = /^[aeiou]/.test(leaf.kind) ? 'An' : 'A';
  return { ...leaf, name: `Sample ${leaf.kind}`, description: `${article} ${leaf.kind} leaf, drawn on every surface at once.` } as PrefLeaf;
}

/**
 * A value `leaf` can hold that is not `value`, for a second target that disagrees with the first; `undefined` where
 * the kind has no plain one to offer.
 */
export function differingValue(leaf: PrefLeaf, value: unknown): unknown {
  if (prefLeafLacks(leaf) !== undefined) return undefined;
  const shown = prefDecodedValue(leaf, value);
  for (const candidate of alternates(leaf, value, shown)) {
    if (candidate !== undefined && deepEqual(candidate, repairPrefValue(leaf, candidate))
      && !deepEqual(shown, prefDecodedValue(leaf, candidate))) return candidate;
  }
  return undefined;
}

function* alternates(leaf: PrefLeaf, value: unknown, shown: unknown): Generator<unknown> {
  switch (leaf.kind) {
    case 'number': {
      const { step = 1, min, max } = leaf as PrefNumber;
      const n = typeof value === 'number' ? value : 0;
      for (const next of [n + step, n - step, min, max]) if (Number.isFinite(next)) yield next;
      return;
    }
    case 'quantity': {
      const quantity = leaf as PrefQuantity;
      const { value: n = 0, unit } = prefQuantityShown(quantity, value);
      const { step = 1 } = quantity;
      yield prefQuantityWith(quantity, value, n + step, unit);
      yield prefQuantityWith(quantity, value, n - step, unit);
      return;
    }
    case 'boolean': {
      const { encoding } = leaf as PrefBoolean;
      yield encoding ? encoding.write(!shown, undefined) : !shown;
      return;
    }
    case 'string': yield 'a'; yield 'b'; yield ''; return;
    case 'enum': {
      const { options, encoding } = leaf as PrefEnum;
      for (const option of options) {
        if (!option.disabled && option.value !== shown) yield encoding ? encoding.write(option.value, undefined) : option.value;
      }
      return;
    }
    case 'color': yield '#ffffff'; yield '#000000'; return;
    case 'paint': yield { color: '#ffffff' }; yield { color: '#000000' }; return;
    case 'list': {
      const { item } = leaf as PrefList;
      const entries: unknown[] = Array.isArray(value) ? value : [];
      if (entries.length) yield entries.slice(0, -1);
      yield [...entries, prefStoredReset(item)];
      for (const [index, entry] of entries.entries()) {
        const other = differingValue(item, entry);
        if (other !== undefined) yield entries.map((entry, at) => at === index ? other : entry);
      }
      return;
    }
    case 'map': {
      const entries = Object.entries(isPlainObject(value) ? value : {});
      yield Object.fromEntries(entries.slice(0, -1));
      yield { ...Object.fromEntries(entries), sample: prefStoredReset((leaf as PrefMap).item) };
      return;
    }
    case 'object': {
      const object = leaf as PrefObject;
      for (const [key, field] of sectionLeavesUnchecked(prefChildrenOf(object))) {
        const current = isPlainObject(value) ? prefObjectField(value, key) : undefined;
        const other = differingValue(field, current === undefined ? prefStoredReset(field) : current);
        if (other !== undefined) yield prefObjectWithField(object, value, key, other);
      }
      return;
    }
    case 'union': {
      const union = leaf as PrefUnion;
      const [current, variant] = prefVariantOf(union, value) ?? [];
      for (const key of Object.keys(union.variants)) {
        if (key !== current) yield prefVariantDefault(union, key);
      }
      if (variant) yield differingValue(variant, value);
      return;
    }
    default: return;
  }
}
