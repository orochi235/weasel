import type { Guide } from './types';

/** Whether two guides are equal field by field, `span` by its ends. A field
 *  set to `undefined` counts as absent. */
export function sameGuide(a: Guide, b: Guide): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof Guide)[]);
  for (const k of keys) {
    const same = k === 'span'
      ? a.span?.min === b.span?.min && a.span?.max === b.span?.max && (a.span === undefined) === (b.span === undefined)
      : Object.is(a[k], b[k]);
    if (!same) return false;
  }
  return true;
}
