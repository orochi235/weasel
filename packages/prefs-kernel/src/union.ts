import { getOwn, isPlainObject } from '@weasel-js/registry';
import { prefLeafLacks, prefVariantsOf } from './lacks';
import { prefObjectField } from './object';
import type { PrefEnum, PrefValueBase, PrefObject } from './schema';

/**
 * A leaf whose value is one of several object shapes, told apart by the
 * string its `tag` field holds: `{ type: 'linear', angle: 90 }` or
 * `{ type: 'radial', radius: 1 }` under `tag: 'type'`.
 *
 * Each variant is an `object` leaf keyed by its tag value. Its `children`
 * are the fields beside the tag, its `name` is what a person chooses, and
 * its `default` (without the tag) is what the value becomes when they choose
 * it. A stored value whose tag names no variant reads as the leaf's default.
 */
export interface PrefUnion extends PrefValueBase<'union', unknown> {
  /** The field of the value that names its variant. Not one of `tags`. A dotted tag (`'paint.type'`) names a field of
   *  a field, as an object's dotted key does. */
  tag: string;
  variants: Record<string, PrefObject>;
}

/** The variant `value` is, or `undefined` when its tag names none. */
export function prefVariantOf(leaf: PrefUnion, value: unknown): [key: string, variant: PrefObject] | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || prefLeafLacks(leaf) !== undefined) return undefined;
  const key = prefObjectField(value as Record<string, unknown>, leaf.tag);
  if (typeof key !== 'string' || !Object.hasOwn(leaf.variants, key)) return undefined;
  return [key, leaf.variants[key]!];
}

/** The value a union takes on switching to the variant at `key`: that variant's default, tagged. */
export function prefVariantDefault(leaf: PrefUnion, key: string): Record<string, unknown> {
  const held = getOwn(prefVariantsOf(leaf), key)?.default;
  const fields = held !== null && typeof held === 'object' ? (held as Record<string, unknown>) : {};
  return prefTaggedAs(leaf, fields, key);
}

/** `value` with the union's tag set to `key`, through the fields a dotted tag names. */
export function prefTaggedAs(
  leaf: Pick<PrefUnion, 'tag'>,
  value: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  return tagAt(value, leaf.tag.split('.'), key);
}

function tagAt(base: Record<string, unknown>, [step, ...rest]: string[], key: string): Record<string, unknown> {
  if (step === undefined) return base;
  const held = getOwn(base, step);
  return { ...base, [step]: rest.length === 0 ? key : tagAt(isPlainObject(held) ? held : {}, rest, key) };
}

/** The leaf a union's tag field reads as: an enum with an option per variant, labeled with the variant's name. */
export function prefTagLeafOf(leaf: PrefUnion): PrefEnum {
  const options = Object.entries(prefVariantsOf(leaf)).map(([value, variant]) => ({ value, label: variant.name }));
  return { kind: 'enum', name: leaf.tag, description: '', default: undefined, options } as PrefEnum;
}
