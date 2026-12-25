import { type PrefLeaf, prefHoldsValue } from '@weasel-js/prefs';

/** Whether `leaf` stores something other than what its row shows, read back through its `encoding`. */
export const isEncodedLeaf = (leaf: PrefLeaf): boolean =>
  (leaf as { encoding?: unknown }).encoding !== undefined;

/** What a config holds for `leaf` at its default. An encoded leaf's default is the option it reads as, not
 *  what it stores, and holding nothing reads as it. */
export const storedDefault = (leaf: PrefLeaf): unknown =>
  isEncodedLeaf(leaf) ? undefined : leaf.default;

/** Whether a config's defaults hold a key for `leaf`: a leaf that holds a value and stores it as it reads. An
 *  action, label, alias or separator holds none, and an encoded leaf's default is holding nothing. A clearable
 *  number whose default is `undefined` holds a value, and keeps its key. */
export const hasStoredDefault = (leaf: PrefLeaf): boolean =>
  prefHoldsValue(leaf) && !isEncodedLeaf(leaf);
