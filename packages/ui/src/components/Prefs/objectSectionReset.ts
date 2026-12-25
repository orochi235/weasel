import {
  prefHoldsValue, prefObjectOf, prefObjectWithField, prefSectionLeaves, prefStoredReset, readingIsAtReset,
  type PrefLeaf, type PrefObject, type PrefSection,
} from '@weasel-js/prefs';
import type { LeafContext } from '../PrefsSource/types';
import { objectFieldContext } from './objectFieldContext';
import { isReadout, readoutUnder } from './readout';

/** One field of an object leaf a reset of a section of it writes, with what it stores there. */
export interface ObjectFieldReset {
  /** The field's key in the object, dotted where it names a field of a field. */
  key: string;
  leaf: PrefLeaf;
  value: unknown;
}

/**
 * The fields under `section`, a resettable section among the children of the object leaf `ctx` draws, that a reset
 * of it would change, each read as `shown` reads a field: those under its nested sections too, less readouts,
 * fields holding no value, and fields an `enableIf` disables. Empty where every field already is at its reset.
 */
export function objectSectionResets(
  ctx: LeafContext, section: PrefSection, shown: (leaf: PrefLeaf, held: unknown) => unknown,
): ObjectFieldReset[] {
  const out: ObjectFieldReset[] = [];
  for (const [key, child] of prefSectionLeaves(section.members)) {
    if (!prefHoldsValue(child) || isReadout(readoutUnder(ctx.pref, child))) continue;
    const path = `${ctx.path}.${key}`;
    if (ctx.disabledAt ? ctx.disabledAt(path) : ctx.disabled === true) continue;
    const field = objectFieldContext(ctx, key, child, shown);
    // A target holding no object is left alone, so only the objects targets hold are read.
    const held = field.eachSiblings ? field.each.filter((_, i) => field.eachSiblings![i] !== undefined) : field.each;
    if (readingIsAtReset(child, { ...field, each: held })) continue;
    out.push({ key, leaf: child, value: prefStoredReset(child) });
  }
  return out;
}

/**
 * Writes `resets` as one edit: each field into every target's own object, the object's other fields and a target's
 * own values kept, and a target holding no object left alone. Where the targets are one values map that cannot tell
 * them apart (a form's `mixed`), each field is written at its own path.
 */
export function resetObjectSection(ctx: LeafContext, resets: readonly ObjectFieldReset[]): void {
  if (resets.length === 0) return;
  const pref = ctx.pref as PrefObject;
  const split = ctx.mixed === true || ctx.mixedAt?.(ctx.path, true) === true;
  if (split && ctx.setValueAt) {
    for (const { key, value } of resets) ctx.setValueAt(`${ctx.path}.${key}`, value);
    return;
  }
  ctx.update((prev) => {
    const own = prefObjectOf(pref, prev);
    if (own === undefined) return prev;
    return resets.reduce<Record<string, unknown>>((next, { key, value }) => prefObjectWithField(pref, next, key, value), own);
  });
}
