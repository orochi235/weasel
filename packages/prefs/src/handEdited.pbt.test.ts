/**
 * Property test of a store over a file a person edits too: random hand edits, at this version and older ones, bad saves, and
 * deletions, between and amid the app's writes, some looked at as they are made and some found only by the next write. A model
 * keeps what each leaf should read. After each turn the store reads the model, a store just opened over the file reads the
 * same, a subscriber last heard of each leaf what it reads, no hand edit alone has changed the file, and what the store does
 * not know in it is as the person left it.
 */
import { existsSync, rmSync } from 'node:fs';
import * as fc from 'fast-check';
import { afterEach, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { openPrefsSync } from './open';
import { settle } from './openLayers.fixture';
import type { PrefsFileAdapter } from './prefsFile';
import { GATES, tempFile, TO_NOW } from './prefsFile.fixture';
import { recordValue } from './stamp';
import type { PrefsStore } from './store';

const NOW = TO_NOW.length;
const MAX = 'gates.max';
const LIMIT = 'gates.limit';
const PATHS = [MAX, LIMIT] as const;
type Path = typeof PATHS[number];
const DEFAULTS: Record<Path, number> = { [MAX]: 10, [LIMIT]: 4 };

/** What the file says: each leaf's value at this version, where it has one, and the leaves it locks. */
interface Meaning {
  values: ReadonlyMap<Path, number>;
  locks: ReadonlySet<Path>;
  /** `gates.max` is held under the name it had at version 0. */
  isOldName: boolean;
}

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
  return { values, locks: new Set(locks), isOldName: max !== undefined && (max.at ?? version) === 0 };
}

/** The person's side: the file, and what they last left in it. */
function person(file: ReturnType<typeof tempFile>, count: (what: string) => void) {
  const state = {
    means: { values: new Map(), locks: new Set(), isOldName: false } as Meaning,
    /** The text as they left it, until the app writes. */
    left: undefined as string | undefined,
    mine: undefined as number | undefined,
    isBad: false,
    make: (next: Edit | undefined): void => {
      if (!next) return;
      count(next.is);
      state.isBad = next.is === 'bad';
      if (next.is === 'bad') {
        file.write(state.left = next.text);
        return;
      }
      if (next.is === 'saved') file.write(state.left = textOf(next));
      else {
        rmSync(file.path, { force: true });
        state.left = undefined;
      }
      state.means = next.is === 'saved' ? meaningOf(next) : { values: new Map(), locks: new Set(), isOldName: false };
      state.mine = next.is === 'saved' ? next.mine : undefined;
    },
  };
  return state;
}

/** What the app wrote that has not landed, each with what the file said as far as the store knew. */
interface Owed {
  values: Map<Path, { value: number | undefined; knew: Meaning }>;
  locks?: ReadonlySet<Path>;
}
/** What the file should say once `owed` has landed in it. */
function landed(means: Meaning, owed: Owed): Meaning {
  const values = new Map(means.values);
  for (const [path, { value, knew }] of owed.values) {
    if (value !== undefined) values.set(path, value);
    // A reset takes away the names the store knew the value by, not one it was saved under since.
    else if (!(path === MAX && means.isOldName && !knew.isOldName)) values.delete(path);
  }
  return { values, locks: owed.locks ?? means.locks, isOldName: false };
}

const open = (storage: PrefsFileAdapter): PrefsStore<PrefGroup> => openPrefsSync(GATES, {
  layers: [{ name: 'near', values: { [MAX]: 1000 } }, { name: 'machine', storage, canLock: true }], migrations: TO_NOW,
}) as PrefsStore<PrefGroup>;
const reads = (store: PrefsStore<PrefGroup>) => ({
  own: PATHS.map((path) => store.get(path, { layer: 'machine' })), current: PATHS.map((path) => store.get(path)), locks: [...store.layers()[1]!.locks].sort(),
});
const readsOf = ({ values, locks }: Meaning): ReturnType<typeof reads> => {
  const own = PATHS.map((path) => values.get(path) ?? DEFAULTS[path]);
  return { own, current: PATHS.map((path, i) => (path === MAX && !locks.has(MAX) ? 1000 : own[i])), locks: [...locks].sort() };
};

/** Does `each` in `store`, noting it in `owed` where it is a write. */
function run(store: PrefsStore<PrefGroup>, each: typeof write extends fc.Arbitrary<infer T> ? T : never, owed: Owed, knew: Meaning): void {
  if (each.does === 'set') {
    store.set(each.path, each.value, { layer: 'machine' });
    owed.values.set(each.path, { value: each.value, knew });
  } else if (each.does === 'reset') {
    if (store.holding(each.path).some((name) => name === 'machine')) owed.values.set(each.path, { value: undefined, knew });
    store.reset(each.path, { layer: 'machine' });
  } else {
    const had = new Set(store.layers()[1]!.locks as Path[]);
    if (had.has(each.path) === (each.does === 'lock')) return;
    store[each.does](each.path, { layer: 'machine' });
    owed.locks = new Set(each.does === 'lock' ? [...had, each.path] : [...had].filter((path) => path !== each.path));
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
    const storage = file.open({ watch: false });
    const store = open(storage);
    let knew = hand.means;
    const heard = new Map<string, unknown>(PATHS.map((path) => [path, store.get(path)]));
    store.subscribe((changes) => { for (const { path, value } of changes) heard.set(path, value); });
    const look = async (): Promise<void> => {
      try {
        storage.listSync('');
        knew = hand.means;
      } catch { /* a bad save */ }
      await settle();
    };
    let owed: Owed = { values: new Map() };
    try {
      for (const { writes, edit: next, isSeen, isFirst } of turns) {
        if (isFirst) {
          hand.make(next);
          if (isSeen) await look();
        }
        const isAmid = knew !== hand.means || owed.values.size > 0 || owed.locks !== undefined || !isFirst;
        for (const each of writes) {
          seen.count(each.does);
          run(store, each, owed, knew);
        }
        if (!isFirst) {
          hand.make(next);
          if (isSeen) await look();
        }
        const isOwing = owed.values.size > 0 || owed.locks !== undefined;
        if (isOwing && isAmid && next?.is === 'saved') seen.count('amid writes');
        // More than once: a save found by the write that goes over a record being migrated is migrated, and written after it.
        for (let i = 0; i < 3; i++) {
          await store.flush();
          await look();
        }
        const due = landed(hand.means, owed);
        if (hand.isBad) {
          expect(file.read()).toBe(hand.left);
          continue;
        }
        expect(reads(store)).toEqual(readsOf(due));
        expect(PATHS.map((path) => heard.get(path))).toEqual(reads(store).current);
        if (isOwing) {
          seen.count('landed');
          // A reset makes no file.
          const held = existsSync(file.path) ? file.json() : {};
          // One found by the write is still at the version the person gave it, and says so until the next.
          expect(isAmid ? recordValue(held.mine) : held.mine).toEqual(hand.mine === undefined ? undefined : { n: hand.mine });
          if (!isAmid) {
            expect([held.$version, Object.hasOwn(held, 'max')]).toEqual([NOW, false]);
            for (const [path, { value }] of owed.values) expect(held[path]).toBe(value);
          }
          hand.left = undefined;
          // One the write found is still under the name the person gave it.
          hand.means = knew = { ...due, isOldName: Object.hasOwn(held, 'max') };
          owed = { values: new Map() };
          if (Object.hasOwn(held, 'max') && Object.hasOwn(held, MAX)) {
            // The old name the write found beside its own goes with the next. Were the person to take out the new one just
            // then, unseen, the value under the old would be lost with it.
            const limit = store.get(LIMIT, { layer: 'machine' }) as number;
            store.set(LIMIT, limit, { layer: 'machine' });
            await store.flush();
            expect(Object.hasOwn(file.json(), 'max')).toBe(false);
            hand.means = knew = { ...due, isOldName: false, values: new Map([...due.values, [LIMIT, limit]]) };
          }
        } else if (hand.left !== undefined) expect(file.read()).toBe(hand.left);
        const fresh = open(file.open({ watch: false }));
        expect(reads(fresh)).toEqual(readsOf(hand.means));
        await fresh.close();
      }
    } finally {
      await store.close();
      file.clean();
    }
  }), runs(RUNS));
  for (const what of ['saved', 'bad', 'deleted', 'set', 'reset', 'lock', 'unlock', 'amid writes', 'landed']) seen.atLeast(what, 10);
});
