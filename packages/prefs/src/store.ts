import { getOwn } from '@weasel-js/registry';
import type { OwnedRecordCache } from '@weasel-js/storage';
import type { PrefBlend } from './blend';
import { checkPrefConditions } from './conditionCheck';
import { isAutoRecord, isEmptyRecord, recordValue } from './stamp';
import { LOCKS_RECORD, prefHoldsValue, prefLeaves, VERSION_RECORD, isPrefScope, type PrefChainOf, type PrefLineage, type PrefScope, type PrefSelection, type PrefWeights, type PrefValidator, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { setOwnPrefValue } from '@weasel-js/prefs-schema/internal';
import { createSnapshots, resolveSelection, type SnapshotSource } from './snapshot';
import { lineageSource } from './lineageSource';
import { readValue, valuesAt } from './readAt';
import { createLayerSnapshots, openLayers } from './layeredSource';
import { layerQueries } from './layerQueries';
import type { PrefCacheLayers, PrefLayerInfo, StoreCache } from './layers';
import type { PrefOrigin } from './scopeQueries';
import { lackingLeaves } from './lackingLeaves';
import { checkPrefScopes, prefReadSelectors, prefSelectorGroups, prefSelectors, admittedSelectors } from './splitCheck';
import type { PrefPath, PrefValueAt } from '@weasel-js/prefs-schema';
import { createStoreTelling, type PrefChange } from './storeTelling';
import { storeResets } from './storeResets';
import { prefWrites } from './storeWrites';

export type { PrefChange };

/** Values for one schema, held in memory and persisted behind. A store may read several layers, each a set of records of
 *  its own: a leaf reads the nearest that holds a value for it, and the schema where none does. */
export interface PrefsStore<S extends PrefGroup> {
  readonly schema: S;
  /**
   * The leaf's value, repaired against the schema; its default when unset, and while it is auto its
   * `auto.value` (`undefined` where it declares none). A
   * split value is folded: under the selectors' own values it is the member
   * they name, and under `weights` it is the blend its kind makes of the
   * members that weigh something. A selector `weights` leaves out keeps its
   * own value, or with `at` the option given there. An admitted selector, a path a
   * `scopes` entry names that is no leaf, has an option only where `at` or
   * `weights` gives it one, and reads its shared member elsewhere. An option
   * holding no value of its own reads its nearest ancestor's, then the shared
   * one, which `PREF_ELSE` in `at` names, as it may one of an enum's groups.
   *
   * Each layer is asked all of that before the next one is. `layer` reads as if the layers nearer than it weren't
   * there, under the options every layer together selects; a selector itself then reads what those layers hold for it.
   */
  get<P extends PrefPath<S>>(path: P, read?: { weights?: PrefWeights; at?: PrefSelection; layer?: string }): PrefValueAt<S, P>;
  /** On a scoped pref, writes the value the selectors' own values name, or
   *  with `at` the one named with each selector there set to the option given,
   *  which may be one of an enum's groups, or `PREF_ELSE` for the shared value.
   *  An option a closed list leaves out writes at its nearest ancestor the list
   *  names, else the shared value. What is stored is made the shape its `scopes`
   *  declare on the way. A
   *  {@link PrefScope} given as the value replaces the whole of what is held. `undefined` on a leaf that may
   *  read nothing, a clearable one or one whose default is `undefined`, pins it empty; only `reset` stores nothing for
   *  it. On a scoped one it clears the value it names, and clearing the last pins the leaf empty, unless it reads
   *  nothing with nothing stored. With `cascade`, every option below the one written, of the selectors `at` names, is
   *  reset too, in the same change: at the shared value, every option. Each is put back whole, whatever splits it by
   *  a selector `at` does not name. Where `at` names a second selector, at an option of its own, what one below holds
   *  for that selector's options out of reach stays. */
  set<P extends PrefPath<S>>(path: P, value: PrefValueAt<S, P> | PrefScope, write?: { at?: PrefSelection; cascade?: boolean }): void;
  /** Runs `write`, telling subscribers once, when it ends, of every leaf it changed, at the value each is left at.
   *  Reads inside it see each write at once. Nests, the outermost telling; a throw keeps and tells of the writes
   *  before it. Returns what `write` does. */
  batch<T>(write: () => T): T;
  /** What the leaf holds where its value is split, each member repaired: of several layers, what they amount to
   *  together. */
  scope(path: PrefPath<S>, read?: { layer?: string }): PrefScope | undefined;
  /** What every split leaf holds, by its path. The same map until something changes, for each `layer` too. */
  scopes(read?: { layer?: string }): ReadonlyMap<string, PrefScope>;
  /** Put every leaf at or under `path` back as its schema says (`prefResetOf`), storing nothing for it: auto
   *  where it says `auto.on`, else at its default. With no path, or `''`, the root's, all.
   *
   *  With `at`, only the option it names is put back: following its parent again, or at the value `defaultScope` gives
   *  it. Every other option keeps its value, and with `cascade` those below the one named are put back too, as `set`
   *  has it. It passes over a leaf not split by a selector `at` names, a leaf that is auto, an option a closed list
   *  leaves out, a value that also stands for options `at` does not name of a selector it does, and one held by the
   *  current option of a selector it does not name. A leaf left as nothing stored would hold it
   *  is stored as nothing, except that one starting auto stays pinned. Stored values for options the schema no longer
   *  has are kept, unless they are all that is left of an option's own split, which goes so that the option follows. */
  reset(path?: string, write?: { at?: PrefSelection; cascade?: boolean }): void;
  /** Whether every leaf at or under `path` already is as `reset` leaves it, whatever selection it is read under:
   *  auto or pinned as its schema starts it, and pinned at exactly what holding nothing reads, every scope member
   *  included. With no path, or `''`, the root's, all. With `at`, whether `reset` there would change nothing. */
  isAtReset(path?: string, read?: { at?: PrefSelection }): boolean;
  /** What the leaf would read after `reset`, of all it holds or, with `at`, there, and where that would come from. */
  resetReading(path: PrefPath<S>, read?: { at?: PrefSelection }): { value: unknown; origin: PrefOrigin };
  /** Where the value `get` reads comes from. */
  origin(path: PrefPath<S>, read?: { at?: PrefSelection; layer?: string }): PrefOrigin;
  /** The options of `selector` below the one it is read at that hold a value of their own for the leaf, stored or given
   *  by the schema: the stored ones first. At the shared value, every such option. None while the leaf is auto, or
   *  where an option of another selector supplies a value `selector` does not split. An option only a layer hidden there
   *  holds a value for is left out. */
  overrides(path: PrefPath<S>, selector: string, read?: { at?: PrefSelection; layer?: string }): readonly string[];
  /** The names of the layers with a value for the leaf, or a mark that it is auto or pinned empty, nearest first: each
   *  asked what `get` asks, whatever hides it or locks it out. */
  holding(path: PrefPath<S>, read?: { at?: PrefSelection }): readonly string[];
  /** The store's layers, nearest first. One over a lone cache has one, `user`. */
  layers(): readonly PrefLayerInfo[];
  /** Whether anything is stored for the leaf: a value it is pinned at, a mark that it is pinned
   *  empty, or a mark that it is auto where its schema starts it pinned. A mark for a leaf that does not opt into
   *  auto, or an empty one for a leaf that is not clearable and has a default, is read as nothing stored. */
  isSet(path: PrefPath<S>): boolean;
  /** The leaves now auto: unpinned, each reading its `auto.value` (`prefAutoValue`; a store computes nothing
   *  else), never its default. The nearest layer with anything stored for a leaf decides. The same set until something
   *  changes, for each `layer` too. */
  auto(read?: { layer?: string }): ReadonlySet<string>;
  /** Whether the leaf is auto now. */
  isAuto(path: PrefPath<S>): boolean;
  /** Unpin the leaf, given true; given false, pin it at the value it reads now. One reading nothing is
   *  pinned empty where it is clearable or its default is `undefined`, else at its default. A leaf whose schema does not
   *  declare `auto` is always pinned, and turning it auto warns and does nothing. */
  setAuto(path: PrefPath<S>, next: boolean): void;
  /** Every leaf's value as a nested tree. The same object until something
   *  changes, for each choice of options `at` names, and each `layer`, too: with `at`, the tree as
   *  it would read with each selector named there set to the option given. A
   *  selector named at a group or at `PREF_ELSE`, which it is never set to,
   *  itself reads its current option. */
  values(read?: { at?: PrefSelection; layer?: string }): Record<string, unknown>;
  /** The leaves nothing is stored for, each as its schema starts it. The same set until something changes. */
  unset(): ReadonlySet<string>;
  /** Every stored record as a nested tree, unrepaired, including records no
   *  leaf describes. A mark that a leaf is auto holds no value and is left
   *  out, as is one that a leaf is pinned empty; `auto` names the first. Of several layers, the nearest's record of each
   *  name. The same object until something changes. */
  stored(): Record<string, unknown>;
  /** `changes` is empty when only records no leaf describes changed. A
   *  selector changing is a change to every leaf split by it. Also called, with the leaves whose current value that
   *  changed or with none, when the parents a `lineage` gives change, since a value read with `at` may have. Of several
   *  layers, a change to any is told, without the leaves it leaves reading as they did because a nearer one hides it. */
  subscribe(listener: (changes: PrefChange[]) => void): () => void;
  /** The options each option of a selector follows, itself first and then nearest first; absent where none of the
   *  store's selectors has parents. */
  readonly chainOf?: PrefChainOf;
  /** Of the layer it writes to. False while the store cannot persist: storage has not been read yet, or
   *  was written by a newer schema. Changes still apply for this session, and
   *  ones made before a late read lands are persisted when it does. False for
   *  good once the store is closed. */
  readonly writable: boolean;
  /** True once `close` was called. A write after that changes what this store
   *  reads and reaches neither storage nor its subscribers, and the first one
   *  warns. */
  readonly closed: boolean;
  /** Try again now to read storage that could not be read at open, ahead of
   *  the store's own retries. Resolves whether storage has been read, false
   *  for good for a store closed before it was. */
  read(): Promise<boolean>;
  /** Resolves once storage has been read: at once for a store that opened
   *  with its values, and when a later read lands for one that could not.
   *  Never resolves for a store closed before that. */
  whenRead(): Promise<void>;
  /** Resolves true when every queued write reached storage. */
  flush(): Promise<boolean>;
  /** Resolves as `flush` does, with the writes it sends before closing. */
  close(): Promise<boolean>;
}

/** Every record of `cache` but the version's and the locks', as a nested tree of unrepaired values. */
function storedRecords(cache: StoreCache): Record<string, unknown> {
  const tree: Record<string, unknown> = {};
  const branches = new WeakSet<object>([tree]);
  for (const [name, record] of cache.entries()) {
    if (name === VERSION_RECORD || name === LOCKS_RECORD || isAutoRecord(record) || isEmptyRecord(record)) continue;
    const value = recordValue(record);
    const parts = name.split('.');
    let cursor = tree;
    for (const part of parts.slice(0, -1)) {
      const next = getOwn(cursor, part);
      // A record's own value is never descended into: one named `a` and
      // another `a.b` cannot both show, and the branch wins.
      if (typeof next === 'object' && next !== null && branches.has(next)) {
        cursor = next as Record<string, unknown>;
      } else {
        const branch: Record<string, unknown> = {};
        branches.add(branch);
        setOwnPrefValue(cursor, part, branch);
        cursor = branch;
      }
    }
    const last = parts[parts.length - 1]!;
    if (!branches.has(getOwn(cursor, last) as object)) setOwnPrefValue(cursor, last, value);
  }
  return tree;
}

/** Warns of what is wrong with `schema`, whose leaves holding a value are `leaves`. */
function warnOfSchema(schema: PrefGroup, leaves: ReadonlyMap<string, PrefLeaf>): void {
  for (const { field, at, problem } of checkPrefConditions(schema)) {
    console.warn(`[prefs] ${field} of ${at === '' ? 'the schema' : `"${at}"`}: ${problem}`);
  }
  for (const [path, leaf] of leaves) {
    if ((leaf.kind === 'list' || leaf.kind === 'map') && !(leaf as { item?: unknown }).item) console.warn(`[prefs] "${path}" is a ${leaf.kind} with no \`item\`; its entries are stored as given`);
  }
  for (const { at, kind, lacks } of lackingLeaves(schema)) console.warn(`[prefs] "${at}" is a leaf of kind "${kind}" with no \`${lacks}\`; its value is kept as stored and it is not drawn`);
  for (const { code, at, problem } of checkPrefScopes(schema)) {
    const of = code === 'parent' || code === 'group' || code === 'reserved' ? 'options' : 'scopes';
    console.warn(`[prefs] ${at === '' ? 'the schema' : `${of} of "${at}"`}: ${problem}`);
  }
}

/** A store over an open cache, or over several as layers. `openPrefs` / `openPrefsSync` are the usual
 *  way in; they run migrations first. */
export function createPrefsStore<S extends PrefGroup>(
  schema: S,
  given: OwnedRecordCache | PrefCacheLayers,
  validators?: Readonly<Record<string, PrefValidator>>,
  onClose?: () => void,
  /** The schema version a value set here is in, stamped on its record. */
  version = 0,
  blends?: Readonly<Record<string, PrefBlend>>,
  /** The parents of the admitted selectors' options. */
  lineage?: PrefLineage,
): PrefsStore<S> {
  const leaves = new Map([...prefLeaves(schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
  const { cache: persistent, layersOf, isHeld } = openLayers(given, leaves);
  let cache = persistent;
  // Both snapshot reads and writes follow the store's cache after it closes.
  const records = new Proxy(persistent, { get: (_, key) => Reflect.get(cache, key) });
  const layersNow = () => layersOf(cache);
  warnOfSchema(schema, leaves);
  const admitted = admittedSelectors(schema);
  const parents = lineageSource(leaves, admitted, lineage);
  const source: SnapshotSource = {
    leaves, cache: records, selectors: prefSelectors(leaves), readSelectors: prefReadSelectors(leaves), admitted,
    groups: prefSelectorGroups(leaves), chainOf: parents.chainOf, validators, blends,
  };
  const snapshots = layersNow().length > 1 ? createLayerSnapshots(source, layersNow) : createSnapshots(source);
  const { current } = snapshots;
  const layered = layerQueries(source, snapshots, layersNow);
  const seenBy = (read: { layer?: string } | undefined) => (read?.layer === undefined ? current() : layered.from(read.layer));

  let stored: { tree: Record<string, unknown>; revision: number } | null = null;

  const telling = createStoreTelling(cache, (path) => leaves.has(path) && isHeld(path), snapshots, parents.subscribe);

  let closed = false;
  let warned = false;
  const warnIfClosed = (path: string | undefined): void => {
    if (!closed || warned) return;
    warned = true;
    console.warn(`[prefs] write to a closed store${path === undefined ? '' : ` at "${path}"`}; it will not persist`);
  };
  const writes = prefWrites({ leaves, cache: records, selectors: source.selectors, readSelectors: source.readSelectors, admitted, groups: source.groups, chainOf: source.chainOf, version, selection: (at) => at ? resolveSelection(source, current().held, at) : current().selection,
    autoHeld: (path) => (current().auto.has(path) ? { held: current().held.get(path) } : undefined), warnIfClosed });
  const resets = storeResets({ source, current, version, writes, batch: telling.batch, warnIfClosed });
  let closing: Promise<boolean> | undefined;
  return {
    schema,
    set: writes.set,
    batch: telling.batch,
    auto: (read) => seenBy(read).auto,
    isAuto: (path) => current().auto.has(path),
    setAuto: resets.setAuto,
    get: (path, read) => readValue(source, seenBy(read), path, read) as never,
    scope: (path, read) => {
      const held = seenBy(read).held.get(path);
      return isPrefScope(held) ? held : undefined;
    },
    scopes: (read) => seenBy(read).scopes,
    reset: resets.reset,
    isAtReset: resets.isAtReset,
    resetReading: resets.resetReading,
    origin: layered.origin,
    overrides: layered.overrides,
    holding: layered.holding,
    layers: layered.layers,
    isSet: (path) => (leaves.has(path) ? !current().unset.has(path) : cache.has(path)),
    values: (read) => (read?.at ? valuesAt(source, seenBy(read), read.at) : seenBy(read).tree),
    unset: () => current().unset,
    stored: () => {
      if (stored?.revision !== cache.revision) stored = { tree: storedRecords(cache), revision: cache.revision };
      return stored.tree;
    },
    subscribe: telling.subscribe,
    chainOf: source.chainOf,
    get writable() {
      return !closed && cache.writable;
    },
    get closed() {
      return closed;
    },
    read: () => cache.read(),
    whenRead: () => cache.whenRead(),
    flush: async () => {
      if (!closing) return cache.flush();
      return (await closing) && (await cache.flush());
    },
    close: () => {
      if (closing) return closing;
      closed = true;
      telling.close();
      cache = persistent.detached();
      closing = persistent.close();
      onClose?.();
      return closing;
    },
  };
}
