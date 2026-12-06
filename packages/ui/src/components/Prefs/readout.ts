import type { PrefLeaf, PrefValueBase } from '@weasel-js/prefs';

/** Whether `leaf` is a readout: drawn showing its value, and not editable. */
export function isReadout(leaf: PrefLeaf): boolean {
  return (leaf as PrefValueBase<string, unknown>).readout === true;
}

/** `child`, a leaf drawn inside `parent`'s value, as a readout too where `parent` is one. */
export function readoutUnder<T extends PrefLeaf>(parent: PrefLeaf, child: T): T {
  return isReadout(parent) && !isReadout(child) ? { ...child, readout: true } : child;
}
