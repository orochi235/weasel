// The layers a store reads through: several sets of records, each with its own
// owner and storage. What one is, their order, which may hold a leaf, and what
// each locks.

import { getOwn } from '@weasel-js/registry';
import type { OwnedRecordCache, RecordCache, RecordChange } from '@weasel-js/storage';
import { LOCKS_RECORD, prefKindOf, prefLeafLacks, prefValueAbsent, type PrefLeaf, type PrefValidator, repairPrefValue } from '@weasel-js/prefs-schema';
import { prefIsClearable } from '@weasel-js/prefs-schema/internal';
import { recordValue } from './stamp';

export { LOCKS_RECORD };

/** One set of records a store reads through. */
export interface PrefCacheLayer {
  /** What a leaf's `layers`, a read's `layer`, and `PrefOrigin` call it. No two layers of a store share one. */
  name: string;
  /** What a form calls it. Default: its name. */
  label?: string;
  cache: OwnedRecordCache;
  /** The store never writes to it. */
  readOnly?: boolean;
  /** Its `$locks` record, a list of paths of leaves and groups, is obeyed: a leaf one names is read from this layer and
   *  those behind it, never a nearer one. The record of a layer without this is ignored, with a warning. */
  canLock?: boolean;
}

/** What `createPrefsStore` takes in place of a cache, to read through several. */
export interface PrefCacheLayers {
  /** Nearest first: the first one holding a value for what is read answers, and the schema where none does. */
  layers: readonly PrefCacheLayer[];
  /** The layer a write goes to that names none, unless the leaf's `layers` lists one that can be written. Required where
   *  more than one is not `readOnly`; else the one that isn't. */
  writes?: string;
}

/** One of a store's layers, as `PrefsStore.layers` lists them. */
export interface PrefLayerInfo {
  name: string;
  label: string;
  /** Whether a write to it would be kept now: not `readOnly`, its storage read and not newer than this build, and the store open. */
  writable: boolean;
  /** The paths it locks, each a leaf's or a group's, `''` being every leaf. None where it was not opened with `canLock`. */
  locks: readonly string[];
}

/** Why a write to a layer is refused. */
export type PrefBlock =
  /** The layer called `by` locks the leaf. */
  | { why: 'locked'; by: string }
  /** The leaf's `layers` leaves the layer out, or the store has no layer of that name. */
  | { why: 'layer' }
  /** The layer was opened `readOnly`. */
  | { why: 'readOnly' }
  /** The layer has no storage. */
  | { why: 'empty' };

/** What a store reads of a cache. */
export interface StoreCache extends Pick<OwnedRecordCache, 'revision' | 'writable' | 'has' | 'get' | 'entries' | 'read' | 'whenRead' | 'flush' | 'close'> {
  /** Several layers read as one say which of them changed, by its place among them, 0 the nearest. */
  subscribe(listener: (changes: RecordChange[], layer?: number) => void): () => void;
  detached(): StoreCache;
}

/** One layer's cache, which a store writes to as well. */
export interface LayerCache extends StoreCache, Pick<OwnedRecordCache, 'set' | 'delete'> {
  detached(): LayerCache;
}

/** A {@link PrefCacheLayer} with what it leaves out filled in. */
export interface StoreLayer {
  name: string;
  label: string;
  cache: LayerCache;
  readOnly: boolean;
  canLock: boolean;
}

/** The layers `given` names, a lone cache being one called `user`, and the index of the one written to, -1 for none.
 *  Throws where two share a name, or where it is not clear which is written to. */
export function storeLayersOf(given: OwnedRecordCache | PrefCacheLayers): { layers: readonly StoreLayer[]; writes: number } {
  if (!('layers' in given)) return { layers: [{ name: 'user', label: 'user', cache: given, readOnly: false, canLock: false }], writes: 0 };
  const layers = given.layers.map(({ name, label = name, cache, readOnly = false, canLock = false }) => ({ name, label, cache, readOnly, canLock }));
  if (layers.length === 0) throw new Error('[prefs] the store is given no layers');
  const names = layers.map(({ name }) => name);
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  if (twice !== undefined) throw new Error(`[prefs] the store is given two layers named "${twice}"`);
  if (given.writes !== undefined) {
    const writes = names.indexOf(given.writes);
    if (writes < 0) throw new Error(`[prefs] \`writes\` names "${given.writes}", which is no layer of the store (${names.join(', ')})`);
    if (layers[writes]!.readOnly) throw new Error(`[prefs] \`writes\` names "${given.writes}", a layer opened \`readOnly\``);
    return { layers, writes };
  }
  const writable = layers.filter(({ readOnly }) => !readOnly);
  if (writable.length > 1) {
    throw new Error(`[prefs] the store has more than one layer it could write to (${writable.map(({ name }) => name).join(', ')}); name one as \`writes\``);
  }
  return { layers, writes: layers.findIndex(({ readOnly }) => !readOnly) };
}

/** Whether the layer called `name` may hold `leaf`; any may a leaf that names none. */
export const mayHold = (leaf: PrefLeaf | undefined, name: string): boolean => leaf?.layers === undefined || leaf.layers.includes(name);

/** The paths a layer's lock record names. */
export function locksIn(cache: Pick<RecordCache, 'get'>): readonly string[] {
  const held = recordValue(cache.get(LOCKS_RECORD));
  return Array.isArray(held) ? held.filter((path): path is string => typeof path === 'string') : [];
}

/** Whether one of `locks` names the leaf at `path` or a group over it. */
export const isLockedBy = (locks: readonly string[], path: string): boolean =>
  locks.some((lock) => lock === '' || lock === path || path.startsWith(`${lock}.`));

/** The farthest of `layers` to lock the leaf at `path`, by its index; -1 for none. A layer locks no leaf it may not hold.
 *  `locksOf` answers what the layer at an index locks. */
export function lockerOf(layers: readonly StoreLayer[], path: string, leaf: PrefLeaf | undefined, locksOf: (index: number) => readonly string[]): number {
  for (let i = layers.length - 1; i >= 0; i--) if (mayHold(leaf, layers[i]!.name) && isLockedBy(locksOf(i), path)) return i;
  return -1;
}

/** The leaf paths at or under `path`; every one with no path, or the root's, `''`. */
export function leavesUnder(paths: Iterable<string>, path: string | undefined): string[] {
  return [...paths].filter((p) => path === undefined || path === '' || p === path || p.startsWith(`${path}.`));
}

const MISFIT = Symbol('misfit');

/** Whether `stored` is a value of the leaf's kind, as it is or once repaired: one that isn't reads as the default. */
export function fitsPrefLeaf(leaf: PrefLeaf, stored: unknown, validators?: Readonly<Record<string, PrefValidator>>): boolean {
  if (prefIsClearable(leaf) && prefValueAbsent(leaf, stored)) return true;
  const given = validators && getOwn(validators, leaf.kind);
  const check = given ?? (prefLeafLacks(leaf) === undefined ? prefKindOf(leaf.kind)?.check : undefined);
  // An app's check may read the leaf's default, so it is asked with the leaf itself.
  if (check) {
    try {
      return check(leaf.kind === 'number' && (stored === 'Infinity' || stored === '-Infinity') ? Number(stored) : stored, leaf) !== undefined;
    } catch {
      return false;
    }
  }
  return repairPrefValue({ ...leaf, default: MISFIT } as PrefLeaf, stored) !== MISFIT;
}
