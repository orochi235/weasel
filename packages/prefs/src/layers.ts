// The layers a store reads through: several sets of records, each with its own
// owner and storage. What one is, their order, which may hold a leaf, and what
// each locks.

import { getOwn } from '@weasel-js/registry';
import { createRecordCache, noneAdapter, type OwnedRecordCache, type RecordCache, type StorageAdapter } from '@weasel-js/storage';
import { LOCKS_RECORD, prefKindOf, prefLeafLacks, type PrefLeaf, type PrefValidator, repairPrefValue } from '@weasel-js/prefs-schema';
import { isEmptyMember, unescapeEmptyMember } from './leafRecord';
import { recordValue } from './stamp';

export { LOCKS_RECORD };

/** Where a layer's records are kept: storage of their own, or values fixed in the code. */
export type PrefLayerSource =
  | {
    storage: StorageAdapter;
    values?: undefined;
    locks?: undefined;
    version?: undefined;
    /** Prepended to every record's key. Default `''`. */
    prefix?: string;
    /** The store never writes to it: a record written by an older build is migrated in memory alone. */
    readOnly?: boolean;
  }
  | {
    /** The value of each leaf that has one here, by its path: copied, and never written to. */
    values: Readonly<Record<string, unknown>>;
    storage?: undefined;
    prefix?: undefined;
    readOnly?: undefined;
    /** The paths of the leaves and groups it locks, obeyed where the layer has `canLock`. */
    locks?: readonly string[];
    /** The schema version `values` and `locks` are in the shape of. Default: the current one. */
    version?: number;
  };

/** One layer of a store, as `openPrefs` opens it. */
export type PrefLayer = {
  /** What a leaf's `layers`, a read's or a write's `layer`, and `PrefOrigin` call it. No two layers of a store share one. */
  name: string;
  /** What a form calls it. Default: its name. */
  label?: string;
  /** The leaves and groups it locks are read from it and the layers behind it, never a nearer one. The locks of a layer
   *  without this are ignored, with a warning. */
  canLock?: boolean;
} & PrefLayerSource;

/** Whether the store never writes to a layer kept in `source`. */
export const isFixedSource = (source: PrefLayerSource): boolean => source.storage === undefined || source.readOnly === true;

/** What a layer is read from and written to. */
export interface OpenedSource {
  cache: OwnedRecordCache;
  /** Called once the store reads the layer no more. What `cache` still has to write is sent all the same, and again until
   *  it lands. Calls `drained` when nothing is left to send: all of it landed, or never will. */
  stop: (drained?: () => void) => void;
}

/** One set of records a store reads through. */
export interface PrefCacheLayer extends Partial<OpenedSource> {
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
  /** What `cache` was opened from, so that replacing it with the same is told from replacing it. */
  source?: PrefLayerSource;
}

/** What `createPrefsStore` takes in place of a cache, to read through several. */
export interface PrefCacheLayers {
  /** Nearest first: the first one holding a value for what is read answers, and the schema where none does. */
  layers: readonly PrefCacheLayer[];
  /** The layer a write goes to that names none, unless the leaf's `layers` lists one that can be written. Required where
   *  more than one is not `readOnly`; else the one that isn't. */
  writes?: string;
  /** Opens `source` for the layer called `name`, for `setLayer`. */
  open?: (name: string, source: PrefLayerSource) => OpenedSource;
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
  /** The layer has fixed values, or was opened `readOnly`. */
  | { why: 'readOnly' }
  /** `setLayer` left the layer with no storage. */
  | { why: 'empty' };

/** What a store reads of a cache. */
export interface StoreCache extends Pick<OwnedRecordCache, 'revision' | 'writable' | 'has' | 'get' | 'entries' | 'read' | 'whenRead' | 'flush' | 'close'> {
  detached(): StoreCache;
}

/** One layer's cache, which a store writes to as well. */
export interface LayerCache extends StoreCache, Pick<OwnedRecordCache, 'set' | 'delete' | 'edit' | 'subscribe' | 'notices' | 'unread'> {
  /** `relays` is the notices of the cache this one is a view of, which those of every view of it come from. */
  readonly notices?: NonNullable<OwnedRecordCache['notices']> & { readonly relays?: object };
  detached(): LayerCache;
}

/** What of a layer changes when its source is replaced. */
export interface LayerState {
  cache: LayerCache;
  readOnly: boolean;
  /** It has no storage, and holds nothing. */
  isEmpty: boolean;
  source?: PrefLayerSource;
  stop?: OpenedSource['stop'];
}

/** A {@link PrefCacheLayer} with what it leaves out filled in. */
export interface StoreLayer extends LayerState {
  name: string;
  label: string;
  canLock: boolean;
}

/** A layer with nothing in it, not even storage. */
export const emptyLayer = (): LayerState =>
  ({ cache: createRecordCache({ storage: noneAdapter, prefix: '', writable: false }), readOnly: false, isEmpty: true });

/** Whether a layer can be written to at all, whatever its storage says now. */
export const canWriteTo = ({ readOnly, isEmpty = false }: { readOnly: boolean; isEmpty?: boolean }): boolean => !readOnly && !isEmpty;

/** The index of the layer of `layers` written to where nothing names another: the one `writes` names, else the only one that
 *  can be; -1 for none. Throws where it is not clear which. */
export function writesOf(layers: readonly { name: string; readOnly: boolean; isEmpty?: boolean }[], writes?: string): number {
  if (writes !== undefined) {
    const index = layers.findIndex(({ name }) => name === writes);
    if (index < 0) throw new Error(`[prefs] \`writes\` names "${writes}", which is no layer of the store (${layers.map(({ name }) => name).join(', ')})`);
    if (layers[index]!.readOnly) throw new Error(`[prefs] \`writes\` names "${writes}", a layer that is only read (\`readOnly\`, or given as \`values\`)`);
    return index;
  }
  const writable = layers.filter(canWriteTo);
  if (writable.length > 1) {
    throw new Error(`[prefs] the store has more than one layer it could write to (${writable.map(({ name }) => name).join(', ')}); name one as \`writes\``);
  }
  return layers.findIndex(canWriteTo);
}

/** Throws where a store can't be made over layers of these `names`. */
export function checkLayerNames(names: readonly string[]): void {
  if (names.length === 0) throw new Error('[prefs] the store is given no layers');
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  if (twice !== undefined) throw new Error(`[prefs] the store is given two layers named "${twice}"`);
}

/** The layers `given` names, a lone cache being one called `user`, and the index of the one written to, -1 for none.
 *  Throws where two share a name, or where it is not clear which is written to. */
export function storeLayersOf(given: OwnedRecordCache | PrefCacheLayers): { layers: StoreLayer[]; writes: number } {
  if (!('layers' in given)) return { layers: [{ name: 'user', label: 'user', cache: given, readOnly: false, isEmpty: false, canLock: false }], writes: 0 };
  const layers = given.layers.map(({ name, label = name, cache, readOnly = false, canLock = false, source, stop }): StoreLayer =>
    ({ name, label, cache, readOnly, isEmpty: false, canLock, source, stop }));
  checkLayerNames(layers.map(({ name }) => name));
  return { layers, writes: writesOf(layers, given.writes) };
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
export function lockerOf(layers: readonly { name: string }[], path: string, leaf: PrefLeaf | undefined, locksOf: (index: number) => readonly string[]): number {
  for (let i = layers.length - 1; i >= 0; i--) if (mayHold(leaf, layers[i]!.name) && isLockedBy(locksOf(i), path)) return i;
  return -1;
}

/** The leaf paths at or under `path`; every one with no path, or the root's, `''`. */
export function leavesUnder(paths: Iterable<string>, path: string | undefined): string[] {
  return [...paths].filter((p) => path === undefined || path === '' || p === path || p.startsWith(`${path}.`));
}

const MISFIT = Symbol('misfit');

/** Whether `stored` is a value of the leaf's kind, as it is or once repaired, or holds an option of it empty: one that isn't
 *  reads as the default. */
export function fitsPrefLeaf(leaf: PrefLeaf, stored: unknown, validators?: Readonly<Record<string, PrefValidator>>, scoped = false): boolean {
  if (scoped && isEmptyMember(leaf, stored)) return true;
  stored = unescapeEmptyMember(leaf, stored);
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
