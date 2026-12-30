import { getOwn } from '@weasel-js/registry';
import type { OwnedRecordCache } from '@weasel-js/storage';
import { storeHolds } from './hold';
import type { PrefsMigration } from './migrated';
import type { PrefBlend } from './blend';
import { checkPrefConditions } from './conditionCheck';
import { isAutoRecord, isEmptyRecord, recordValue } from './stamp';
import { LOCKS_RECORD, prefHoldsValue, prefLeaves, VERSION_RECORD, isPrefScope, type PrefChainOf, type PrefLineage, type PrefScope, type PrefSelection, type PrefWeights, type PrefValidator, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { setOwnPrefValue } from '@weasel-js/prefs-schema/internal';
import { createSnapshots, resolveSelection, type SnapshotSource } from './snapshot';
import { lineageSource } from './lineageSource';
import { readValue, valuesAt } from './readAt';
import { createLayerSnapshots, openLayers } from './layeredSource';
import { answerHeldIn } from './layerHeld';
import { layerQueries } from './layerQueries';
import type { LayerCache, PrefBlock, PrefCacheLayers, PrefLayerInfo, PrefLayerSource, StoreCache } from './layers';
import { layerWrites } from './layerWrites';
import { layerReplacing } from './setLayer';
import { storeLocks } from './locks';
import type { PrefOrigin } from './scopeQueries';
import { lackingLeaves } from './lackingLeaves';
import { checkPrefScopes, prefReadSelectors, prefSelectorGroups, prefSelectors, admittedSelectors } from './splitCheck';
import type { PrefPath, PrefValueAt } from '@weasel-js/prefs-schema';
import { createStoreTelling, type PrefChange } from './storeTelling';
import { layerEdits, type LeafEdits, storeResets } from './storeResets';
import { prefWrites } from './storeWrites';

export type { PrefChange };

/** Values for one schema, held in memory and persisted behind. A store may read several layers, each a set of records of
 *  its own: a leaf reads the nearest that holds a value for it, and the schema where none does. */
export interface PrefsStore<S extends PrefGroup> {
  readonly schema: S;
  /**
   * The leaf's value, repaired against the schema; its default when unset (`undefined` for a leaf with an `encoding`,
   * whose value is its stored form and which stores nothing at its default), and while it is auto its
   * `auto.value` (`undefined` where it declares none). A
   * split value is folded: under the selectors' own values it is the member
   * they name, and under `weights` it is the blend its kind makes of the
   * members that weigh something. A selector `weights` leaves out keeps its
   * own value, or with `at` the option given there, and one it names splits by
   * those weights whatever option it reads itself. An admitted selector, a path a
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
   *  read nothing, a clearable one, one with an `encoding`, or one whose default is `undefined`, pins it empty; only
   *  `reset` stores nothing for it. On a scoped one it clears the value it names, and clearing the last pins the leaf empty, unless it reads
   *  nothing with nothing stored. With `cascade`, every option below the one written, of the selectors `at` names, is
   *  reset too, in the same change: at the shared value, every option. A list cascades along the selectors in it alone,
   *  and of any other `at` names reaches only the option named. Each option below is put back whole, whatever splits it
   *  by a selector `at` does not name. Where `at` names a second selector, at an option of its own, what one below holds
   *  for that selector's options out of reach stays.
   *
   *  It goes to the layer `layer` names; else to the first the leaf's `layers` lists that can be written, or the one the
   *  store's `writes` names where it lists none. One `blocked` gives a reason against changes nothing and warns, once for
   *  each path, layer, and reason. A nearer layer may hide what it writes: `get` reads as before, and where `layer` was
   *  not given it warns once a path.
   *
   *  Writing one option of a leaf pinned empty leaves every other empty, stored as `null`, or as a mark of its own where
   *  `null` is a value of the leaf's. In a store of
   *  one layer, where a split shares nothing, a write that makes what it shares leaves each option a list proposes a value
   *  for at what it read until then, as a value of its own.
   *
   *  In a store of several layers only the option written is stored, on top of what the layer's own record holds: nothing
   *  of `defaultScope`, of an auto value, or of another layer. So writing one option of a leaf that is auto leaves the
   *  others to the layers behind. `undefined` pins the leaf empty in that layer, hiding those behind it. It pins
   *  one option of a scoped leaf empty too, where the leaf may read nothing. For any other scoped leaf what the option held is dropped, so it reads what lies behind, and a record left holding
   *  nothing goes.
   *
   *  A record split in another order than the schema's is made over in the schema's, in a store of one layer too: it keeps
   *  only what it reads under the current options, at every other option, and loses the rest. */
  set<P extends PrefPath<S>>(path: P, value: PrefValueAt<S, P> | PrefScope, write?: { at?: PrefSelection; cascade?: boolean | readonly string[]; layer?: string }): void;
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
   *  has are kept, unless they are all that is left of an option's own split, which goes so that the option follows. The
   *  other options of a leaf pinned empty, or of a split that shared nothing, are left as `set` leaves them.
   *
   *  In a store of several layers it takes away what one of them holds, the one `set` would write each leaf in, and gives
   *  nothing back: the leaf reads what lies behind. An option's own split, or a record, left holding nothing goes whole.
   *  A leaf a write to is `blocked` keeps its value: with a warning where `path` is its own, and without under a group's. */
  reset(path?: string, write?: { at?: PrefSelection; cascade?: boolean | readonly string[]; layer?: string }): void;
  /** Whether every leaf at or under `path` already is as `reset` leaves it, whatever selection it is read under:
   *  auto or pinned as its schema starts it, and pinned at exactly what holding nothing reads, every scope member
   *  included. With no path, or `''`, the root's, all. With `at`, whether `reset` there, with
   *  the same `cascade`, would change nothing.
   *
   *  In a store of several layers, whether the layer a reset would go to holds nothing that it would take away: a value
   *  equal to the one behind it is still the layer's own, and one that does not fit the leaf is nothing. A leaf a write to
   *  is `blocked` counts as at its reset. */
  isAtReset(path?: string, read?: { at?: PrefSelection; cascade?: boolean | readonly string[]; layer?: string }): boolean;
  /** What the leaf would read after `reset`, of all it holds or, with `at`, there and with the same `cascade`, and where
   *  that would come from: what `get` and `origin` would then answer for the same `read`, or at `readAt` where it is
   *  given, which changes nothing of the reset. What it reads now, where a write to it is `blocked`. */
  resetReading(path: PrefPath<S>, read?: { at?: PrefSelection; cascade?: boolean | readonly string[]; layer?: string; readAt?: PrefSelection }): { value: unknown; origin: PrefOrigin };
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
  /** Give the layer called `name` other storage or values, or with `undefined` none: a document opened, or closed. It keeps
   *  its place, name, label, and `canLock`, and is read-only or not as the new source is. Subscribers hear once, of each leaf
   *  whose current value changed, which may be none. Writes made to the storage it had are sent there now, and again until
   *  they land or the store closes; none goes to the new. Storage that can't be read at once says nothing until it is.
   *
   *  Called inside a `batch`, it leaves the writes made before it in the storage the layer had, and those after go to the
   *  new. A reset under way, whose first leaf a subscriber calls it on hearing of, goes on in the storage the layer had.
   *
   *  Writes that would go to a layer with none, or with fixed values, are refused, but for a leaf whose own `layers` lists
   *  another that can be written. Given the storage, prefix, and `readOnly` the layer has, it does nothing. What throws leaves
   *  the layer as it was. Ignored, with a warning, for a layer the store lacks, a closed store, and one made by
   *  neither `openPrefs`, `openPrefsSync`, nor `usePrefsStore`. */
  setLayer(name: string, source: PrefLayerSource | undefined): void;
  /** Why a write to the leaf in the layer `layer` names, or in the one a write naming none goes to, would be refused.
   *  `undefined` where it would not be, and for a path that is no leaf. */
  blocked(path: PrefPath<S>, read?: { layer?: string }): PrefBlock | undefined;
  /** Lock each leaf at or under `paths`, `''` being every one, against every layer but `layer`: they are read from that
   *  layer and those behind it, and written in it alone. What other layers hold stays stored, and is read again once the
   *  lock goes. A leaf the layer may not hold is not reached, and of two layers that lock one leaf the farther holds the
   *  lock. Ignored, with a warning, for a layer not opened with `canLock`, only read, or without storage, and for a path with no
   *  leaf the layer may hold. In a layer not read yet, a lock is added to those its storage turns out to hold, and `unlock`
   *  takes from them.
   *
   *  A lock is a rule the store keeps, not security: whoever can write the layer's records can remove it. */
  lock(paths: string | readonly string[], write: { layer: string }): void;
  /** Take back the locks `layer` holds on exactly `paths`. A leaf under a group still locked stays locked, with a warning. */
  unlock(paths: string | readonly string[], write: { layer: string }): void;
  /** Whether anything is stored for the leaf: a value it is pinned at, a mark that it is pinned
   *  empty, or a mark that it is auto where its schema starts it pinned. A mark for a leaf that does not opt into
   *  auto, or an empty one for a leaf that is not clearable and has a default, is read as nothing stored. With `layer`,
   *  whether that layer itself has anything stored for it, whatever lies in front or behind. */
  isSet(path: PrefPath<S>, read?: { layer?: string }): boolean;
  /** The leaves now auto: unpinned, each reading its `auto.value` (`prefAutoValue`; a store computes nothing
   *  else), never its default. The nearest layer with anything stored for a leaf decides. The same set until something
   *  changes, for each `layer` too. */
  auto(read?: { layer?: string }): ReadonlySet<string>;
  /** Whether the leaf is auto now: with `layer`, read as if the layers nearer than it weren't there. */
  isAuto(path: PrefPath<S>, read?: { layer?: string }): boolean;
  /** Unpin the leaf, given true; given false, pin it at the value it reads now. One reading nothing is
   *  pinned empty where it is clearable, has an `encoding`, or its default is `undefined`, else at its default. A leaf
   *  whose schema does not declare `auto` is always pinned, and turning it auto warns and does nothing.
   *
   *  It goes to one layer, as `set` does. Among several, it does nothing where the leaf read from that layer on already is
   *  as asked; true stores a mark even for a leaf that starts auto, since a layer behind may pin it, and false stores what
   *  was read from that layer on, for every option, one that read nothing as empty. */
  setAuto(path: PrefPath<S>, next: boolean, write?: { layer?: string }): void;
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
   *  layers, a change to any is told, without the leaves it leaves reading as they did because a nearer one hides it.
   *
   *  Each notice gives the values the store reads as it goes out, the same to every subscriber. A change made while
   *  subscribers are being told is told after, once all of them have heard: `batch` is told of before a write made by one
   *  hearing it. Where such changes hide one another a notice may give a value that is gone when the last has been told;
   *  one more, of origin `local`, then names the leaf again, so what a subscriber last heard of it is what the store reads. */
  subscribe(listener: (changes: PrefChange[]) => void): () => void;
  /** The options each option of a selector follows, itself first and then nearest first; absent where none of the
   *  store's selectors has parents. */
  readonly chainOf?: PrefChainOf;
  /** Of the layer a write goes to that nothing names another for. False while the store cannot persist: storage has not been read yet, or
   *  was written by a newer schema. Changes still apply for this session, and
   *  ones made before a late read lands are persisted when it does, one to a
   *  single option of a scoped pref, a reset of one too, beside the other options found. False for
   *  good once the store is closed. False during a `hold`, since nothing written
   *  then persists, however storage stands, and so is every layer's in `layers`. */
  readonly writable: boolean;
  /** The name of the layer a write goes to that names none, where the leaf's own `layers` lists no other: `user` for a store
   *  over one set of records. The same while `setLayer` leaves that layer empty or read-only, which refuses such writes.
   *  `undefined` where no layer can be written, until `setLayer` makes one that can. */
  readonly writes: string | undefined;
  /** True once `close` was called. A write after that changes what this store
   *  reads and reaches neither storage nor its subscribers, and the first one
   *  warns. */
  readonly closed: boolean;
  /** Try again now to read storage that could not be read at open, ahead of
   *  the store's own retries. Resolves whether storage has been read, every layer's, false
   *  for good for a store closed before it was. */
  read(): Promise<boolean>;
  /** Resolves once storage has been read, every layer's: at once for a store that opened
   *  with its values, and when a later read lands for one that could not. A layer replaced before then is not waited for.
   *  Never resolves for a store closed before that. */
  whenRead(): Promise<void>;
  /** Resolves true when every queued write reached storage, those to a layer's storage before `setLayer` replaced it
   *  included. During a `hold` it sends those queued before it; what the hold writes is never queued, and does not make
   *  it false. */
  flush(): Promise<boolean>;
  /** Resolves as `flush` does, with the writes it sends before closing. */
  close(): Promise<boolean>;
  /**
   * Keep every leaf in memory until the returned release runs, with `values`, by leaf path, set over what each holds
   * now: reads see the held values, and nothing written meanwhile reaches storage. The release puts every leaf back as
   * storage holds it, telling subscribers of each that reads differently. A path that names no leaf is left out.
   * The values are set together, a scoped one for the options the held selectors name, whatever order they come in.
   * Holding again replaces the hold, whose release then does nothing; a closed store holds nothing.
   *
   * Every layer is kept so, its locks too, and each value is read whatever the layers hold: it is set in the layer a
   * write naming none goes to, or in a nearer one that would hide it there, or in the one that locks the leaf. What
   * `blocked` gives a reason against still is, but for these values. A layer `setLayer` replaces meanwhile is read once
   * the hold ends.
   */
  hold(values: Readonly<Record<string, unknown>>): () => void;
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
  /** The migrations that bring a record to `version`: what an edit made before a late first read is made again over. */
  migrations: readonly PrefsMigration[] = [],
): PrefsStore<S> {
  const leaves = new Map([...prefLeaves(schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
  const opened = openLayers(given, leaves);
  let own: StoreCache | undefined;
  const cacheNow = (): StoreCache => own ?? opened.cacheNow();
  // Both snapshot reads and writes follow the store's caches after it closes.
  const following = <C extends StoreCache>(cacheNow: () => C): C => new Proxy(cacheNow(), { get: (_, key) => Reflect.get(cacheNow(), key) });
  const records = following(cacheNow);
  const layersNow = () => opened.layersOf(cacheNow());
  warnOfSchema(schema, leaves);
  const admitted = admittedSelectors(schema);
  const parents = lineageSource(leaves, admitted, lineage);
  const source: SnapshotSource = {
    leaves, cache: records, selectors: prefSelectors(leaves), readSelectors: prefReadSelectors(leaves), admitted,
    groups: prefSelectorGroups(leaves), chainOf: parents.chainOf, validators, blends,
  };
  const several = layersNow().length > 1 ? createLayerSnapshots(source, layersNow) : undefined;
  const snapshots = several ?? createSnapshots(source);
  const { current } = snapshots;
  const layered = layerQueries(source, snapshots, layersNow);
  const seenBy = (read: { layer?: string } | undefined) => (read?.layer === undefined ? current() : layered.from(read.layer));

  let stored: { tree: Record<string, unknown>; revision: number } | null = null;

  const telling = createStoreTelling(opened, (path) => leaves.has(path) && opened.holds(path), snapshots, parents.subscribe,
    !!several || layersNow()[0]!.canLock);

  let closed = false;
  let warned = false;
  const warnIfClosed = (path: string | undefined): void => {
    if (!closed || warned) return;
    warned = true;
    console.warn(`[prefs] write to a closed store${path === undefined ? '' : ` at "${path}"`}; it will not persist`);
  };
  // A lone layer's own cache is the store's, and needs no list of layers made to reach it.
  const cacheOf = (index: number): LayerCache => (opened.isPlain ? records as LayerCache : following(() => layersNow()[index]!.cache));
  const editsOfOne = (cache: LayerCache): LeafEdits => storeResets({
    source, cache, current, version, migrations, writes: prefWrites({
      source, cache, version, migrations, selection: (at) => at ? resolveSelection(source, current().held, at) : current().selection,
    }),
  });
  const caches = layersNow().map((_, index) => cacheOf(index));
  const editsOf = (cache: LayerCache, index: number): LeafEdits => (several ? layerEdits({ source, cache, current, version, migrations, index, snapshots: several, layered }) : editsOfOne(cache));
  const edits = caches.map(editsOf);
  const written = layerWrites({ source, layered, opened, layersNow, edits, caches, batch: telling.batch, warnIfClosed, isClosed: () => closed });
  const locks = storeLocks({ leaves, layersNow, version, warnIfClosed });
  const sources = layerReplacing({ opened, open: 'layers' in given ? given.open : undefined, snapshots, tell: telling.tellReplaced, isClosed: () => closed });
  const holds = storeHolds({ source, opened, snapshots, write: written.hold, batch: telling.batch, tell: telling.tellReplaced, isClosed: () => closed });
  let closing: Promise<boolean> | undefined;
  const store: PrefsStore<S> = {
    schema,
    set: written.set,
    batch: telling.batch,
    auto: (read) => seenBy(read).auto,
    isAuto: (path, read) => seenBy(read).auto.has(path),
    setAuto: written.setAuto,
    get: (path, read) => readValue(source, seenBy(read), path, read) as never,
    scope: (path, read) => {
      const held = seenBy(read).held.get(path);
      return isPrefScope(held) ? held : undefined;
    },
    scopes: (read) => seenBy(read).scopes,
    reset: written.reset,
    isAtReset: written.isAtReset,
    resetReading: written.resetReading,
    origin: layered.origin,
    overrides: layered.overrides,
    holding: layered.holding,
    layers: layered.layers,
    setLayer: sources.setLayer,
    blocked: written.blocked,
    lock: locks.lock,
    unlock: locks.unlock,
    isSet: (path, read) => layered.isSet(path, read?.layer),
    values: (read) => (read?.at ? valuesAt(source, seenBy(read), read.at) : seenBy(read).tree),
    unset: () => current().unset,
    stored: () => {
      if (stored?.revision !== records.revision) stored = { tree: storedRecords(records), revision: records.revision };
      return stored.tree;
    },
    subscribe: telling.subscribe,
    chainOf: source.chainOf,
    get writable() {
      return !closed && records.writable;
    },
    get writes() {
      return opened.layers[opened.writes()]?.name;
    },
    get closed() {
      return closed;
    },
    read: () => (own ? own.read() : sources.read()),
    whenRead: () => (own ? own.whenRead() : sources.whenRead()),
    flush: async () => (closing ? (await closing) && own!.flush() : sources.flush()),
    hold: holds.hold,
    close: () => {
      if (closing) return closing;
      // Set before anything reaches a storage adapter, which may close the store again.
      let finish = (_sent: Promise<boolean>): void => {};
      closing = new Promise((resolve) => { finish = resolve; });
      closed = true;
      telling.close();
      holds.drop();
      own = opened.cacheNow().detached();
      finish(sources.close());
      onClose?.();
      return closing;
    },
  };
  answerHeldIn(store, { source, caches, layersNow, from: layered.from, several, editsOf });
  return store;
}
