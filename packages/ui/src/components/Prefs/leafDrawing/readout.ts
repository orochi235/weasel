import type { PrefLeaf, PrefValueBase } from '@weasel-js/prefs';

/** On a leaf a form's scope holds: whether it was a readout already. */
const HELD = Symbol('held by the scope');
type Held = { [HELD]?: { readout: boolean } };

/** Whether `leaf` is a readout: drawn showing its value, and not editable. */
export function isReadout(leaf: PrefLeaf): boolean {
  return (leaf as PrefValueBase<string, unknown>).readout === true;
}

/** Whether `leaf` is a readout since an edit of it couldn't stay in the form's scope. An app's own renderer is told it is
 *  disabled, since nothing else keeps it from being edited. */
export const isHeldLeaf = (leaf: PrefLeaf): boolean => (leaf as Held)[HELD] !== undefined;

/** `leaf` held by the form's scope. */
export const heldLeaf = <T extends PrefLeaf>(leaf: T): T => (isHeldLeaf(leaf) ? leaf : { ...leaf, readout: true, [HELD]: { readout: isReadout(leaf) } });

/** `leaf` as it was before the form's scope held it. */
export function freedLeaf<T extends PrefLeaf>(leaf: T): T {
  const held = (leaf as Held)[HELD];
  return held ? { ...leaf, readout: held.readout, [HELD]: undefined } : leaf;
}

/** `child`, a leaf drawn inside `parent`'s value, as a readout too where `parent` is one. */
export function readoutUnder<T extends PrefLeaf>(parent: PrefLeaf, child: T): T {
  if (isHeldLeaf(parent)) return heldLeaf(child);
  return isReadout(parent) && !isReadout(child) ? { ...child, readout: true } : child;
}
