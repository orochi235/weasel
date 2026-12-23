import type { Guide } from './types';

const DECLARED = ['id', 'axis', 'offset', 'span'] as const satisfies readonly (keyof Guide)[];

/** Whether two guides are equal field by field, `span` by its ends: every field `Guide` declares, a getter's
 *  included, and any more either holds. A field set to `undefined` counts as absent. */
export function sameGuide(a: Guide, b: Guide): boolean {
  const keys = new Set([...DECLARED, ...Object.keys(a), ...Object.keys(b)] as (keyof Guide)[]);
  for (const k of keys) {
    const same = k === 'span'
      ? a.span?.min === b.span?.min && a.span?.max === b.span?.max && (a.span === undefined) === (b.span === undefined)
      : Object.is(a[k], b[k]);
    if (!same) return false;
  }
  return true;
}
