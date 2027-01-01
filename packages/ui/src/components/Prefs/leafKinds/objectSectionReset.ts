import { prefIsEncoded } from '@weasel-js/prefs-kernel/internal';
import {
  prefChildrenOf, prefHoldsValue, prefObjectOf, prefObjectWithField, prefSectionLeaves, prefStoredReset, prefStoredIsAtReset,
  type PrefLeaf, type PrefObject, type PrefSection,
} from '@weasel-js/prefs';
import type { LeafContext } from '../../PrefsSource/types';
import { objectFieldContext } from './objectFieldContext';
import { isReadout, readoutUnder } from '../leafDrawing/readout';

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
  return resetsUnder(ctx, section, shown).resets;
}

const stored = (_leaf: PrefLeaf, value: unknown): unknown => value;

function resetsUnder(ctx: LeafContext, section: PrefSection, shown: (leaf: PrefLeaf, held: unknown) => unknown): {
  covered: boolean;
  resets: ObjectFieldReset[];
} {
  let covered = true;
  const out: ObjectFieldReset[] = [];
  for (const [key, child] of prefSectionLeaves(section.members)) {
    const path = `${ctx.path}.${key}`;
    const off = ctx.disabledAt ? ctx.disabledAt(path) : ctx.disabled === true;
    if (!prefHoldsValue(child) || isReadout(readoutUnder(ctx.pref, child)) || off) {
      covered = false;
      continue;
    }
    const field = objectFieldContext(ctx, key, child, prefIsEncoded(child) ? stored : shown);
    if (child.kind === 'object') {
      const nested = resetsUnder(field, { name: '', members: prefChildrenOf(child as PrefObject) }, shown);
      if (!nested.covered) {
        covered = false;
        for (const reset of nested.resets) out.push({ ...reset, key: `${key}.${reset.key}` });
        continue;
      }
    }
    // A target holding no object is left alone, and one no edit reaches never changes: only the rest are read.
    const due = field.mixed && field.each.length === 0 || field.each.some((value, i) =>
      (field.eachSiblings === undefined || field.eachSiblings[i] !== undefined) && field.eachEditable?.[i] !== false &&
      !prefStoredIsAtReset(child, value, field.eachSiblings?.[i], field.auto));
    if (!due) continue;
    out.push({ key, leaf: child, value: prefStoredReset(child) });
  }
  return { covered, resets: out };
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
