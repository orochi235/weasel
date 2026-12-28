import {
  prefChildrenOf, prefHoldsValue, prefObjectField, prefObjectOf, prefSectionLeaves, prefValueAbsent, prefVariantOf, repairPrefValue,
  type PrefBoolean, type PrefEnum, type PrefLeaf, type PrefList, type PrefMap, type PrefObject, type PrefUnion,
} from '@weasel-js/prefs-schema';
import { deepEqual, isPlainObject } from '@weasel-js/registry';

type Siblings = Record<string, unknown> | undefined;

const INVALID = Symbol('invalid');

/** Whether `leaf` keeps `value` as it is, rather than repairing it. Repair passes whatever an `encoding` stores, so a
 *  leaf with one, at any depth, is held to its choices here. */
export function takesUnrepaired(leaf: PrefLeaf, value: unknown): boolean {
  return prefHoldsValue(leaf)
    && deepEqual(repairPrefValue({ ...leaf, default: INVALID } as PrefLeaf, value), value)
    && encodedAsWritten(leaf, value, undefined);
}

/** Whether every value `value` holds for a leaf with an `encoding` is one of its choices, or what the encoding writes
 *  for one. */
function encodedAsWritten(leaf: PrefLeaf, value: unknown, siblings: Siblings): boolean {
  switch (leaf.kind) {
    case 'boolean':
    case 'enum':
      return isChoice(leaf as PrefBoolean | PrefEnum, value, siblings);
    case 'object':
      return fieldsAsWritten(leaf as PrefObject, value);
    case 'union': {
      const variant = prefVariantOf(leaf as PrefUnion, value);
      return !variant || fieldsAsWritten(variant[1], value);
    }
    case 'list':
    case 'map': {
      const { item } = leaf as Partial<PrefList | PrefMap>;
      const entries = Array.isArray(value) ? value : isPlainObject(value) ? Object.values(value) : [];
      return !item || entries.every((entry) => encodedAsWritten(item, entry, undefined));
    }
    default:
      return true;
  }
}

function fieldsAsWritten(leaf: PrefObject, value: unknown): boolean {
  const object = prefObjectOf(leaf, value);
  if (!object) return true;
  return prefSectionLeaves(prefChildrenOf(leaf)).every(([key, field]) => {
    const held = prefObjectField(object, key);
    return held === undefined || encodedAsWritten(field, held, object);
  });
}

function isChoice(leaf: PrefBoolean | PrefEnum, value: unknown, siblings: Siblings): boolean {
  if (!leaf.encoding) return true;
  if ((leaf as { clearable?: boolean }).clearable && prefValueAbsent(leaf, value)) return true;
  const choices: readonly unknown[] = leaf.kind === 'enum' ? leaf.options.map((o) => o.value) : [true, false];
  if (choices.includes(value)) return true;
  const { read, write } = leaf.encoding as {
    read(stored: unknown, siblings: Siblings): unknown; write(choice: unknown, siblings: Siblings): unknown;
  };
  const choice = read(value, siblings);
  return choices.includes(choice) && deepEqual(write(choice, siblings), value);
}
