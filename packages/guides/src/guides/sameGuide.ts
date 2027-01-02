import { getOwn } from '@weasel-js/registry';
import type { Guide } from './types';

const enumerableKeys = (guide: Guide): PropertyKey[] =>
  Reflect.ownKeys(guide).filter((key) => Object.prototype.propertyIsEnumerable.call(guide, key));

const DECLARED = ['id', 'axis', 'offset', 'span'] as const satisfies readonly (keyof Guide)[];

function readField(guide: Guide, key: PropertyKey): unknown {
  if (key === 'id') return guide.id;
  if (key === 'axis') return guide.axis;
  if (key === 'offset') return guide.offset;
  return getOwn(guide as unknown as Readonly<Record<PropertyKey, unknown>>, key);
}

/** Whether two guides are equal field by field, `span` by its ends: every field `Guide` declares, a getter's
 *  included, and any more either holds. A field set to `undefined` counts as absent. */
export function sameGuide(a: Guide, b: Guide): boolean {
  const keys = new Set([...DECLARED, ...enumerableKeys(a), ...enumerableKeys(b)]);
  for (const k of keys) {
    const same = k === 'span'
      ? a.span?.min === b.span?.min && a.span?.max === b.span?.max && (a.span === undefined) === (b.span === undefined)
      : Object.is(readField(a, k), readField(b, k));
    if (!same) return false;
  }
  return true;
}
