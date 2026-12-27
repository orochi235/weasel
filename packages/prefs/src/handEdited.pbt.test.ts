/**
 * Property test of a store over a file a person edits too: random hand edits, at this version and older ones, bad saves, faults
 * such as a mistyped `$version`, and deletions, between and amid the app's writes, a subscriber's among them, some looked at as
 * they are made and some found only by the next write. A model keeps what each leaf should read. After each turn the store reads
 * the model, a store just opened over the file reads the same, a subscriber last heard of each leaf what it reads, no hand edit
 * alone has changed the file, what the store does not know in it is as the person left it, and no file it wrote on the way lacked
 * a lock the person had saved and the app hadn't replaced. While the file is bad or at fault, the store reads what it did before,
 * with what it wrote since, and the file is left alone.
 */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import * as fc from 'fast-check';
import { afterEach, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { openPrefsSync } from './open';
import { settle } from './openLayers.fixture';
import type { PrefsFileAdapter } from './prefsFile';
import type { PrefsMigration } from './migrate';
import { GATES, tempFile, TO_NOW } from './prefsFile.fixture';
import type { PrefsStore } from './store';

/** Called with each file a store has made, before it takes the old one's place. */
const disk = vi.hoisted(() => ({ isMade: (_path: string): void => {} }));
vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>();
  return {
    ...fs,
    renameSync: (...args: Parameters<typeof fs.renameSync>) => {
      disk.isMade(String(args[0]));
      fs.renameSync(...args);
    },
  };
});

const NOW = TO_NOW.length;
/** `TO_NOW`, refusing what a person typed where it should be a number. */
const MIGRATIONS: readonly PrefsMigration[] = [TO_NOW[0]!, (records, ...more) => {
  if (typeof (records.get(MAX) ?? 0) !== 'number') throw new Error('no number');
  TO_NOW[1]!(records, ...more);
}];
const MAX = 'gates.max';
const LIMIT = 'gates.limit';
const PATHS = [MAX, LIMIT] as const;
type Path = typeof PATHS[number];
const DEFAULTS: Record<Path, number> = { [MAX]: 10, [LIMIT]: 4 };

/** What the file says: each leaf's value at this version, where it has one, and the leaves it locks. */
interface Meaning {
  values: ReadonlyMap<Path, number>;
  locks: ReadonlySet<Path>;
}
const NOTHING: Meaning = { values: new Map(), locks: new Set() };

/** One leaf as a person types it: under a version of its own, or at the file's. */
const typed = fc.record({ value: fc.nat(5), at: fc.option(fc.nat(NOW), { nil: undefined, freq: 3 }) });
const edit = fc.oneof(
  { weight: 8, arbitrary: fc.record({
    is: fc.constant('saved' as const),
    version: fc.option(fc.nat(NOW), { nil: undefined }),
    max: fc.option(typed, { nil: undefined }), limit: fc.option(typed, { nil: undefined }),
    locks: fc.option(fc.subarray([...PATHS]), { nil: undefined }),
    mine: fc.option(fc.nat(9), { nil: undefined }), indent: fc.constantFrom(0, 2, '\t'), isLast: fc.boolean(),
  }) },
  { weight: 2, arbitrary: fc.record({ is: fc.constant('bad' as const), text: fc.constantFrom('', '{ "gates.max": 9', '[]', '{ "$version": 2, "gates.max": 9, }') }) },
  { weight: 2, arbitrary: fc.record({ is: fc.constant('faulty' as const), text: fc.constantFrom(
    '{ "$version": "2", "gates.max": 9 }', '{ "$version": -1, "max": 9, "$locks": [] }', '{ "$version": 3, "gates.max": 9, "$locks": ["gates.limit"] }',
    '{ "gates.limit": { "$at": 3, "value": 9 } }', '{ "$version": 1, "gates.max": "nine", "$locks": ["gates.max"] }', '{ "$version": 0, "max": [9], "mine": 1 }',
  ) }) },
  { weight: 1, arbitrary: fc.record({ is: fc.constant('deleted' as const) }) },
);
type Edit = typeof edit extends fc.Arbitrary<infer T> ? T : never;
type Saved = Extract<Edit, { is: 'saved' }>;
const write = fc.oneof(
  { weight: 4, arbitrary: fc.record({ does: fc.constant('set' as const), path: fc.constantFrom(...PATHS), value: fc.nat(99) }) },
  { weight: 1, arbitrary: fc.record({ does: fc.constant('reset' as const), path: fc.constantFrom(...PATHS) }) },
  { weight: 1, arbitrary: fc.record({ does: fc.constantFrom('lock' as const, 'unlock' as const), path: fc.constantFrom(...PATHS) }) },
);
const turn = fc.record({
  writes: fc.array(write, { maxLength: 2 }), edit: fc.option(edit, { nil: undefined }),
  /** Whether the edit comes before the app's writes, and whether it is looked at before the next thing happens. */
  isFirst: fc.boolean(), isSeen: fc.boolean(),
  /** What a subscriber writes on the next notice it hears. */
  inner: fc.option(write, { nil: undefined }),
});

/** `path` at `version`, as a person would have typed it then. */
const nameAt = (path: Path, version: number): string => (path === MAX && version === 0 ? 'max' : path);

function textOf({ version, max, limit, locks, mine, indent, isLast }: Saved): string {
  const at = version ?? NOW;
  const entries: [string, unknown][] = [];
  for (const [path, leaf] of [[MAX, max], [LIMIT, limit]] as const) {
    if (leaf) entries.push([nameAt(path, leaf.at ?? at), leaf.at === undefined ? leaf.value : { $at: leaf.at, value: leaf.value }]);
  }
  if (locks) entries.push(['$locks', locks.map((path) => nameAt(path, at))]);
  if (mine !== undefined) entries.push(['mine', { n: mine }]);
  if (version !== undefined) entries.splice(isLast ? entries.length : 0, 0, ['$version', version]);
  return JSON.stringify(Object.fromEntries(entries), null, indent);
}
function meaningOf({ version = NOW, max, limit, locks }: Saved): Meaning {
  const values = new Map<Path, number>();
  if (max) values.set(MAX, max.value * ((max.at ?? version) < NOW ? 2 : 1));
  if (limit) values.set(LIMIT, limit.value);
  return { values, locks: new Set(locks) };
}

/** The person's side: the file, and what they last left in it. */
function person(file: ReturnType<typeof tempFile>, count: (what: string) => void) {
  const state = {
    /** As it last was without a fault. */
    means: NOTHING,
    /** The text as they left it, until the app writes. */
    left: undefined as string | undefined,
    mine: undefined as number | undefined,
    /** What keeps it from being read: that it doesn't parse, or a fault. */
    trouble: undefined as 'bad' | 'faulty' | undefined,
    make: (next: Edit | undefined): void => {
      if (!next) return;
      count(next.is);
      state.trouble = next.is === 'bad' || next.is === 'faulty' ? next.is : undefined;
      if (next.is === 'bad' || next.is === 'faulty') {
        file.write(state.left = next.text);
        return;
      }
      if (next.is === 'saved') file.write(state.left = textOf(next));
      else {
        rmSync(file.path, { force: true });
        state.left = undefined;
      }
      state.means = next.is === 'saved' ? meaningOf(next) : NOTHING;
      state.mine = next.is === 'saved' ? next.mine : undefined;
    },
  };
  return state;
}

/** What the app wrote that has not landed. */
interface Owed {
  values: Map<Path, number | undefined>;
  /** Leaves reset that held no value, which writes nothing unless what is stored for them doesn't fit them. */
  emptied?: Set<Path>;
  /** The whole list; or, where it was made while a fault kept the file's own from being known, one to put together with
   *  that, less those unlocked. */
  locks?: { list: ReadonlySet<Path>; unlocked?: ReadonlySet<Path> };
}
const isOwing = ({ values, locks }: Owed): boolean => values.size > 0 || locks !== undefined;
/** What the file should say once `owed` has landed in it. */
function landed(means: Meaning, { values: written, locks }: Owed): Meaning {
  const values = new Map(means.values);
  for (const [path, value] of written) {
    if (value === undefined) values.delete(path);
    else values.set(path, value);
  }
  const kept = !locks ? means.locks : locks.unlocked ? [...means.locks].filter((path) => !locks.unlocked!.has(path)) : [];
  return { values, locks: new Set([...kept, ...locks?.list ?? []]) };
}

const open = (storage: PrefsFileAdapter): PrefsStore<PrefGroup> => openPrefsSync(GATES, {
  layers: [{ name: 'near', values: { [MAX]: 1000 } }, { name: 'machine', storage, canLock: true }], migrations: MIGRATIONS,
}) as PrefsStore<PrefGroup>;
const reads = (store: PrefsStore<PrefGroup>) => ({
  own: PATHS.map((path) => store.get(path, { layer: 'machine' })), current: PATHS.map((path) => store.get(path)), locks: [...store.layers()[1]!.locks].sort(),
});
const readsOf = ({ values, locks }: Meaning): ReturnType<typeof reads> => {
  const own = PATHS.map((path) => values.get(path) ?? DEFAULTS[path]);
  return { own, current: PATHS.map((path, i) => (path === MAX && !locks.has(MAX) ? 1000 : own[i])), locks: [...locks].sort() };
};

/** Does `each` in `store`, noting it in `owed` where it is a write. */
function run(store: PrefsStore<PrefGroup>, each: typeof write extends fc.Arbitrary<infer T> ? T : never, owed: Owed): void {
  if (each.does === 'set') {
    owed.values.set(each.path, each.value);
    store.set(each.path, each.value, { layer: 'machine' });
  } else if (each.does === 'reset') {
    if (store.holding(each.path).some((name) => name === 'machine')) owed.values.set(each.path, undefined);
    else (owed.emptied ??= new Set()).add(each.path);
    store.reset(each.path, { layer: 'machine' });
  } else {
    const { locks, writable } = store.layers()[1]!;
    const had = new Set(locks as Path[]);
    const isLock = each.does === 'lock';
    if (had.has(each.path) === isLock && (isLock || writable)) return;
    const list = new Set(isLock ? [...had, each.path] : [...had].filter((path) => path !== each.path));
    const unlocked = writable ? undefined : new Set([...owed.locks?.unlocked ?? [], ...isLock ? [] : [each.path]].filter((path) => !list.has(path)));
    owed.locks = { list, unlocked };
    store[each.does](each.path, { layer: 'machine' });
  }
}

afterEach(() => vi.restoreAllMocks());

const RUNS = 250;
it('a file and the stores over it agree, whatever a person and the app do to it', { timeout: timeoutFor(RUNS, 400) }, async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const seen = tally();
  await fc.assert(fc.asyncProperty(fc.option(edit, { nil: undefined }), fc.array(turn, { minLength: 1, maxLength: 6 }), async (first, turns) => {
    const file = tempFile();
    const hand = person(file, seen.count);
    // A file that can't be read at open is tried again on a timer, which the fixed tests cover.
    if (first?.is !== 'bad') hand.make(first);
    /** Whether the store has read the file without a fault: until then it reads it as it is. */
    let isKnown = !hand.trouble;
    const storage = file.open({ watch: false });
    const deleted = new Set<string>();
    const store = open({ ...storage, amending: (...layer) => {
      const amended = storage.amending(...layer);
      return { ...amended, delete: (key) => {
        deleted.add(key);
        return amended.delete(key);
      } };
    } });
    let owed: Owed = { values: new Map() };
    /** Locks the person saved that a file written since did not have, though the app had not replaced the list. */
    const lost: string[] = [];
    disk.isMade = (path) => {
      if (owed.locks && !owed.locks.unlocked) return;
      seen.count('locks kept');
      const { $locks: has = [] } = JSON.parse(readFileSync(path, 'utf8')) as { $locks?: string[] };
      lost.push(...[...hand.means.locks].filter((each) => !has.includes(each) && !owed.locks?.unlocked?.has(each)));
    };
    let inner: typeof turns[number]['inner'];
    const heard = new Map<string, unknown>(PATHS.map((path) => [path, store.get(path)]));
    store.subscribe((changes) => {
      for (const { path, value } of changes) heard.set(path, value);
      const each = inner;
      if (!each) return;
      inner = undefined;
      seen.count('within a notice');
      run(store, each, owed);
    });
    const look = async (): Promise<void> => {
      try {
        storage.listSync('');
      } catch { /* a bad save */ }
      await settle();
    };
    try {
      for (const { writes, edit: next, isSeen, isFirst, inner: within } of turns) {
        inner = within;
        const wasIn = hand.trouble;
        const edits = async (): Promise<void> => {
          hand.make(next);
          if (isSeen) await look();
        };
        if (isFirst) await edits();
        for (const each of writes) {
          seen.count(each.does);
          run(store, each, owed);
        }
        if (!isFirst) await edits();
        if (writes.length > 0 && !isFirst && next?.is === 'saved') seen.count('amid writes');
        // More than once, as what a subscriber writes in one is sent in the next.
        for (let i = 0; i < 4; i++) {
          await store.flush();
          await look();
        }
        inner = undefined;
        expect(lost).toEqual([]);
        // Only a file read as it is can hold a value that doesn't fit: any other fails to migrate.
        if (!isKnown) for (const path of owed.emptied ?? []) if (deleted.has(path) && !owed.values.has(path)) owed.values.set(path, undefined);
        isKnown ||= !hand.trouble;
        const due = landed(hand.means, owed);
        if (isKnown) {
          expect(reads(store)).toEqual(hand.trouble ? readsOf({ ...due, locks: owed.locks?.list ?? due.locks }) : readsOf(due));
          expect(PATHS.map((path) => heard.get(path))).toEqual(reads(store).current);
        }
        if (hand.trouble) {
          expect(file.read()).toBe(hand.left);
          if (hand.trouble === 'faulty') expect(store.layers()[1]!.writable).toBe(false);
          continue;
        }
        expect(store.layers()[1]!.writable).toBe(true);
        if (wasIn && isOwing(owed)) seen.count('waited');
        if (isOwing(owed)) {
          seen.count('landed');
          // A reset makes no file.
          if (existsSync(file.path)) {
            const held = file.json();
            expect([held.$version, Object.hasOwn(held, 'max'), held.mine]).toEqual([NOW, false, hand.mine === undefined ? undefined : { n: hand.mine }]);
            for (const [path, value] of owed.values) expect(held[path]).toBe(value);
          }
          hand.left = undefined;
          hand.means = due;
          owed = { values: new Map() };
        } else if (hand.left !== undefined) expect(file.read()).toBe(hand.left);
        const fresh = open(file.open({ watch: false }));
        expect(reads(fresh)).toEqual(readsOf(hand.means));
        await fresh.close();
      }
    } finally {
      disk.isMade = () => {};
      await store.close();
      file.clean();
    }
  }), runs(RUNS));
  for (const what of ['saved', 'bad', 'faulty', 'deleted', 'set', 'reset', 'lock', 'unlock', 'amid writes', 'within a notice', 'waited', 'landed', 'locks kept']) seen.atLeast(what, 10);
});
