import { createChangeBatch, createKeyedEmitter, deepEqual, getOwn } from '@weasel-js/registry';
import type { OwnedRecordCache, RecordChange } from '@weasel-js/storage';
import type { PrefBlend } from './blend';
import { checkPrefConditions } from './conditionCheck';
import { autoRecord, isAutoRecord, isEmptyRecord, recordValue } from './stamp';
import { prefCanAuto, prefStartsAuto } from './autoReset';
import { prefHoldsValue, prefLeaves, VERSION_RECORD, isPrefScope, type PrefScope, type PrefSelection, type PrefWeights, type PrefValidator, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { assignPrefValueAt, setOwnPrefValue, selectionWeights } from '@weasel-js/prefs-schema/internal';
import { createSnapshots, readSelectorsOf, resolveHeld, resolveSelection, unsetHeldOf, valueUnder, weightsUnder, type Snapshot, type SnapshotSource } from './snapshot';
import { canPinEmpty } from './leafRecord';
import { lackingLeaves } from './lackingLeaves';
import { checkPrefScopes, prefReadSelectors, prefSelectors, admittedSelectors } from './splitCheck';
import type { PrefPath, PrefValueAt } from '@weasel-js/prefs-schema';
import { prefWrites } from './storeWrites';

/** One leaf changing, as a store subscriber hears it: the value readers now
 *  see, and whether this store or another writer made the change. */
export interface PrefChange {
  path: string;
  value: unknown;
  origin: 'local' | 'remote';
}

/** Values for one schema, held in memory and persisted behind. */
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
   * `weights` gives it one, and reads its shared member elsewhere.
   */
  get<P extends PrefPath<S>>(path: P, read?: { weights?: PrefWeights; at?: PrefSelection }): PrefValueAt<S, P>;
  /** On a scoped pref, writes the value the selectors' own values name, or
   *  with `at` the one named with each selector there set to the option given,
   *  making what is stored the shape its `scopes` declare on the way. A
   *  {@link PrefScope} given as the value replaces the whole of what is held. `undefined` on a leaf that may
   *  read nothing, a clearable one or one whose default is `undefined`, pins it empty; only `reset` stores nothing for
   *  it. On a scoped one it clears the value it names, and clearing the last pins the leaf empty, unless it reads
   *  nothing with nothing stored. */
  set<P extends PrefPath<S>>(path: P, value: PrefValueAt<S, P> | PrefScope, write?: { at?: PrefSelection }): void;
  /** Runs `write`, telling subscribers once, when it ends, of every leaf it changed, at the value each is left at.
   *  Reads inside it see each write at once. Nests, the outermost telling; a throw keeps and tells of the writes
   *  before it. Returns what `write` does. */
  batch<T>(write: () => T): T;
  /** What the leaf holds where its value is split, each member repaired. */
  scope(path: PrefPath<S>): PrefScope | undefined;
  /** What every split leaf holds, by its path. The same map until something changes. */
  scopes(): ReadonlyMap<string, PrefScope>;
  /** Put every leaf at or under `path` back as its schema says (`prefResetOf`), storing nothing for it: auto
   *  where it says `auto.on`, else at its default. With no path, or `''`, the root's, all. */
  reset(path?: string): void;
  /** Whether every leaf at or under `path` already is as `reset` leaves it, whatever selection it is read under:
   *  auto or pinned as its schema starts it, and pinned at exactly what holding nothing reads, every scope member
   *  included. With no path, or `''`, the root's, all. */
  isAtReset(path?: string): boolean;
  /** Whether anything is stored for the leaf: a value it is pinned at, a mark that it is pinned
   *  empty, or a mark that it is auto where its schema starts it pinned. A mark for a leaf that does not opt into
   *  auto, or an empty one for a leaf that is not clearable and has a default, is read as nothing stored. */
  isSet(path: PrefPath<S>): boolean;
  /** The leaves now auto: unpinned, each reading its `auto.value` (`prefAutoValue`; a store computes nothing
   *  else), never its default. The same set until something changes. */
  auto(): ReadonlySet<string>;
  /** Whether the leaf is auto now. */
  isAuto(path: PrefPath<S>): boolean;
  /** Unpin the leaf, given true; given false, pin it at the value it reads now. One reading nothing is
   *  pinned empty where it is clearable or its default is `undefined`, else at its default. A leaf whose schema does not
   *  declare `auto` is always pinned, and turning it auto warns and does nothing. */
  setAuto(path: PrefPath<S>, next: boolean): void;
  /** Every leaf's value as a nested tree. The same object until something
   *  changes. With `at`, the tree as it would read with each selector named
   *  there set to the option given, built for the call. */
  values(read?: { at?: PrefSelection }): Record<string, unknown>;
  /** The leaves nothing is stored for, each as its schema starts it. The same set until something changes. */
  unset(): ReadonlySet<string>;
  /** Every stored record as a nested tree, unrepaired, including records no
   *  leaf describes. A mark that a leaf is auto holds no value and is left
   *  out, as is one that a leaf is pinned empty; `auto` names the first. The same object until
   *  something changes. */
  stored(): Record<string, unknown>;
  /** `changes` is empty when only records no leaf describes changed. A
   *  selector changing is a change to every leaf split by it. */
  subscribe(listener: (changes: PrefChange[]) => void): () => void;
  /** False while the store cannot persist: storage has not been read yet, or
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
  /**
   * Keep every leaf in memory until the returned release runs, with `values`, by leaf path, set over what each holds
   * now: reads see the held values, and nothing written meanwhile reaches storage. The release puts every leaf back as
   * storage holds it, telling subscribers of each that reads differently. A path that names no leaf is left out.
   * Holding again replaces the hold, whose release then does nothing; a closed store holds nothing.
   */
  hold(values: Readonly<Record<string, unknown>>): () => void;
}

/** Every record of `cache` but the version's, as a nested tree of unrepaired values. */
function storedRecords(cache: OwnedRecordCache): Record<string, unknown> {
  const tree: Record<string, unknown> = {};
  const branches = new WeakSet<object>([tree]);
  for (const [name, record] of cache.entries()) {
    if (name === VERSION_RECORD || isAutoRecord(record) || isEmptyRecord(record)) continue;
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

/** What tells a store's subscribers of changed leaves, at once or at the end of a batch, each at the value
 *  `valueOf` gives then. Once closed it tells no one. */
function createTeller(valueOf: (path: string) => unknown) {
  const told = createKeyedEmitter<undefined, [PrefChange[]]>();
  let closed = false;
  let untold = new Map<string, PrefChange['origin']>();
  const changes = createChangeBatch(() => {
    const paths = untold;
    untold = new Map();
    if (!closed) told.emit(undefined, [...paths].map(([path, origin]): PrefChange => ({ path, value: valueOf(path), origin })));
  });
  return {
    changed(origins: ReadonlyMap<string, PrefChange['origin']>): void {
      for (const [path, origin] of origins) untold.set(path, origin);
      changes.changed();
    },
    batch: changes.batch,
    subscribe(listener: (changes: PrefChange[]) => void): () => void {
      return closed ? () => {} : told.subscribe(undefined, listener);
    },
    close(): void {
      closed = true;
      told.clear(undefined);
    },
  };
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
  for (const { at, problem } of checkPrefScopes(schema)) console.warn(`[prefs] ${at === '' ? 'the schema' : `scopes of "${at}"`}: ${problem}`);
}

/** A store over an open cache. `openPrefs` / `openPrefsSync` are the usual
 *  way in; they run migrations first. */
export function createPrefsStore<S extends PrefGroup>(
  schema: S,
  persistent: OwnedRecordCache,
  validators?: Readonly<Record<string, PrefValidator>>,
  onClose?: () => void,
  /** The schema version a value set here is in, stamped on its record. */
  version = 0,
  blends?: Readonly<Record<string, PrefBlend>>,
): PrefsStore<S> {
  let cache = persistent;
  // Both snapshot reads and writes follow the store's cache after it closes.
  const records = new Proxy(persistent, { get: (_, key) => Reflect.get(cache, key) });
  const leaves = new Map([...prefLeaves(schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
  warnOfSchema(schema, leaves);
  const source: SnapshotSource = { leaves, cache: records, selectors: prefSelectors(leaves), readSelectors: prefReadSelectors(leaves), admitted: admittedSelectors(schema), validators, blends };
  const { current, advance } = createSnapshots(source);

  let stored: { tree: Record<string, unknown>; revision: number } | null = null;

  const telling = createTeller((path) => current().byPath.get(path));
  const heard = (changes: readonly RecordChange[]): void => {
    const records = changes.filter((c) => c.name !== VERSION_RECORD);
    if (records.length === 0) return;
    const { before, now } = advance();
    telling.changed(reachedOrigins(records.filter((c) => leaves.has(c.name)), before, now));
  };
  // While a hold reads its own copy, storage's changes reach the leaves only when it lets go.
  const stopCache = cache.subscribe((changes) => { if (cache === persistent) heard(changes); });
  /** The hold in force: its copy of the records, and what stops hearing it. */
  let holding: { copy: OwnedRecordCache; off: () => void } | null = null;
  /** Read `next` in place of the records read now, telling of every leaf whose record differs between the two. */
  const swap = (next: OwnedRecordCache): void => {
    const was = cache;
    cache = next;
    const names = new Set([...was.entries().map(([n]) => n), ...next.entries().map(([n]) => n)]);
    const changes = [...names].filter((n) => !next.sameStored(was.get(n), next.get(n)))
      .map((name): RecordChange => ({ name, value: next.get(name), origin: 'local' }));
    heard(changes);
  };

  let closed = false;
  let warned = false;
  const warnIfClosed = (path: string | undefined): void => {
    if (!closed || warned) return;
    warned = true;
    console.warn(`[prefs] write to a closed store${path === undefined ? '' : ` at "${path}"`}; it will not persist`);
  };
  const writes = prefWrites({ leaves, cache: records, selectors: source.selectors, readSelectors: source.readSelectors, admitted: source.admitted!, version, selection: (at) => at ? resolveSelection(source, current().held, at) : current().selection,
    autoHeld: (path) => (current().auto.has(path) ? { held: current().held.get(path) } : undefined), warnIfClosed });
  let closing: Promise<boolean> | undefined;
  return {
    schema,
    set: writes.set,
    batch: telling.batch,
    auto: () => current().auto,
    isAuto: (path) => current().auto.has(path),
    setAuto: (path, next) => {
      warnIfClosed(path);
      const leaf = leaves.get(path);
      if (!leaf || !prefCanAuto(leaf)) {
        console.warn(`[prefs] "${path}" cannot be auto; ignoring the write`);
        return;
      }
      const now = current();
      if (now.auto.has(path) === next) return;
      if (!next) {
        const held = now.held.get(path);
        writes.pin(path, leaf, held === undefined && !canPinEmpty(leaf) ? leaf.default : held);
      }
      else if (prefStartsAuto(leaf)) cache.delete(path);
      else cache.set(path, autoRecord(version));
    },
    get: (path, read) => readValue(source, current(), path, read) as never,
    scope: (path) => {
      const held = current().held.get(path);
      return isPrefScope(held) ? held : undefined;
    },
    scopes: () => current().scopes,
    reset: (path) => {
      warnIfClosed(path);
      const under = leavesUnder(leaves.keys(), path);
      if (path !== undefined && under.length === 0) console.warn(`[prefs] no leaf at or under "${path}"; ignoring the reset`);
      for (const p of under) cache.delete(p);
    },
    isAtReset: (path) => {
      const now = current();
      return leavesUnder(leaves.keys(), path).every((p) => {
        const leaf = leaves.get(p)!;
        const auto = now.auto.has(p);
        return auto === prefStartsAuto(leaf) && (auto || deepEqual(now.held.get(p), unsetHeldOf(source, leaf)));
      });
    },
    isSet: (path) => (leaves.has(path) ? !current().unset.has(path) : cache.has(path)),
    values: (read) => (read?.at ? valuesAt(source, current(), read.at) : current().tree),
    unset: () => current().unset,
    stored: () => {
      if (stored?.revision !== cache.revision) stored = { tree: storedRecords(cache), revision: cache.revision };
      return stored.tree;
    },
    subscribe: telling.subscribe,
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
    hold: (values) => {
      if (closed) return () => {};
      holding?.off();
      const copy = persistent.detached();
      const mine = { copy, off: copy.subscribe(heard) };
      holding = mine;
      telling.batch(() => {
        swap(copy);
        for (const [path, value] of Object.entries(values)) if (leaves.has(path)) writes.set(path as never, value as never);
      });
      return () => {
        if (holding !== mine) return;
        mine.off();
        holding = null;
        if (!closed) swap(persistent);
      };
    },
    close: () => {
      if (closing) return closing;
      closed = true;
      holding?.off();
      holding = null;
      stopCache();
      telling.close();
      cache = persistent.detached();
      closing = persistent.close();
      onClose?.();
      return closing;
    },
  };
}

function readValue(
  source: SnapshotSource,
  now: Snapshot,
  path: string,
  read?: { at?: PrefSelection; weights?: PrefWeights },
): unknown {
  if (!read?.weights && !read?.at) return now.byPath.get(path);
  const leaf = source.leaves.get(path);
  if (!leaf) return undefined;
  const selectors = readSelectorsOf(source);
  const selection = read.at ? resolveSelection(source, now.held, read.at) : now.selection;
  const option = read.at && getOwn(read.at, path);
  const options = selectors.get(path);
  if (read.at && options && (!read.weights || (option !== undefined && options.includes(option)))) {
    return valueUnder(source, path, leaf, now.held.get(path), selection, {});
  }
  const weights = weightsUnder(selectors, selection, read.weights ?? {}, source.admitted);
  return resolveHeld(source, leaf, now.held.get(path), weights);
}

function reachedOrigins(
  changes: readonly { name: string; origin: PrefChange['origin'] }[],
  before: Snapshot,
  now: Snapshot,
): Map<string, PrefChange['origin']> {
  const origins = new Map(changes.map((c) => [c.name, c.origin]));
  // A selector holding a scope by another changes whatever it splits too, so follow each path a change reaches.
  const reach = (name: string, origin: PrefChange['origin']): void => {
    for (const path of [...(before.splitUnder.get(name) ?? []), ...(now.splitUnder.get(name) ?? [])]) {
      if (origins.has(path)) continue;
      origins.set(path, origin);
      reach(path, origin);
    }
  };
  for (const c of changes) reach(c.name, c.origin);
  return origins;
}

/** The tree as `now` reads with each selector `at` names set to the option it gives. */
function valuesAt(source: SnapshotSource, now: Snapshot, at: PrefSelection): Record<string, unknown> {
  const selection = resolveSelection(source, now.held, at);
  const weights = selectionWeights(selection);
  const tree: Record<string, unknown> = {};
  for (const [path, leaf] of source.leaves) {
    assignPrefValueAt(tree, path, valueUnder(source, path, leaf, now.held.get(path), selection, weights));
  }
  return tree;
}

/** The leaf paths at or under `path`; every one with no path, or the root's, `''`. */
function leavesUnder(paths: Iterable<string>, path: string | undefined): string[] {
  return [...paths].filter((p) => path === undefined || path === '' || p === path || p.startsWith(`${path}.`));
}
