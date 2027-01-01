import { deepEqual } from '@weasel-js/registry';
import type { LeafReading } from '../autoReset';
import { ROOT_PREF_STATUS, type PrefGroup, type PrefLeaf, type PrefSection, type PrefStatus } from '@weasel-js/prefs-schema';

/** What the conditions over a path leave it: its {@link PrefStatus}, and whether an `activeIf` holds. */
export interface PrefLeafStatus extends PrefStatus {
  active: boolean;
}

/** A path no condition reaches: shown, enabled, and not pressed. */
export const FREE_LEAF_STATUS: PrefLeafStatus = { ...ROOT_PREF_STATUS, active: false };

/** How a write lands. `draft` is a value an edit passes through on its way to the one it settles on, as a
 *  slider's drag does: written, and kept out of undo, where the surface has a place for drafts. */
export interface SourceWriteOptions {
  draft?: boolean;
  /** The leaf the row edits where its schema differs from the source’s. */
  leaf?: PrefLeaf;
}

/** What a reset is asked for: the leaf or group at a path, or a path with the leaf a row draws there, which an alias's
 *  row names since the form's own schema may hold another leaf at its target's path. */
export type PrefResetTarget = string | { path: string; leaf: PrefLeaf };

/** The path `target` is at. */
export const resetPathOf = (target: PrefResetTarget): string => (typeof target === 'string' ? target : target.path);

/**
 * Where a params surface reads and writes its leaves: a form's values map, the selected nodes, a lab's config.
 * Every surface draws its leaves and resets them through one of these, so what a reading, a write, an auto state
 * and a reset mean is answered once. Nothing in it needs React, so a DOM host draws through the same one.
 */
export interface PrefsSource {
  /** What the source edits, from its root. */
  schema: PrefGroup | PrefSection;
  /** The schema a form's aliases point into, where a path `schema` lacks is found, for a read and a reset alike. */
  over?: PrefGroup | PrefSection;
  /** What the surface reads at `path`: a leaf's value as it is shown, and its auto state. Given `leaf`, an alias's
   *  target, it reads as that leaf shows it, where `schema` may hold another at the same path. */
  valueAt(path: string, leaf?: PrefLeaf): LeafReading;
  /** Write `value` at `path` into every target; `AUTO` unpins a leaf that can be auto. */
  write(path: string, value: unknown, options?: SourceWriteOptions): void;
  /** Write into every target what `fn` derives from the value that target holds at `path`, and from the object
   *  it is a field of: what `write` cannot do across targets that differ. */
  update(path: string, fn: (prev: unknown, siblings?: Record<string, unknown>) => unknown, options?: SourceWriteOptions): void;
  /** Whether the leaf at `path` is unpinned now; `undefined` where it cannot be auto here. */
  autoAt(path: string): boolean | undefined;
  /** Unpin the leaf at `path` or pin it at the value it shows, where `autoAt` answers for it. Absent on a source
   *  that keeps no auto state. */
  setAuto?(path: string, next: boolean): void;
  /** What the conditions over `path` leave it. */
  stateAt(path: string): PrefLeafStatus;
  /** Whether the leaf at `path` already is as a reset leaves it, where the owner holds more than `valueAt` shows (a
   *  store's scoped value under another selection). Given `leaf`, an alias's target, it answers for that leaf, as `valueAt`
   *  does. Absent, the value shown decides. */
  isAtReset?(path: string, leaf?: PrefLeaf): boolean;
  /** Put each leaf or group `targets` names back as its schema starts it, as one step (`resetPlans`). */
  reset(targets: readonly PrefResetTarget[]): void;
}

/** Whether two targets' values are one value: equal in structure, a field holding `undefined` read as absent. */
const sameValue = (a: unknown, b: unknown) => deepEqual(a, b, { undefinedAsAbsent: true });

/** The reading of several targets' values, in target order: the one they share, or mixed. Values agree by `same`,
 *  structural by default, where a target holding nothing and one holding `undefined` agree; a leaf whose values have
 *  defaults they may leave out passes its own (`paintsEqual` for a paint). */
export function sharedReading(
  each: readonly unknown[], same: (a: unknown, b: unknown) => boolean = sameValue,
): LeafReading {
  const [first, ...rest] = each;
  return rest.every((v) => same(v, first))
    ? { value: first, mixed: false, each }
    : { value: undefined, mixed: true, each };
}
