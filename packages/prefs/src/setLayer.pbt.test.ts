/**
 * Property test of `setLayer`: layers given storage, fixed values, and nothing in random turns, some sharing storage, with
 * writes and locks between, in batches, and from inside a subscriber. What a store says at the end is what one opened over
 * the same sources says, and what its subscribers last heard of each leaf is always what it reads. What a replacement told
 * of is not told again while nothing about the leaf changes.
 */
import * as fc from 'fast-check';
import { deepEqual } from '@weasel-js/registry';
import { expect, it, vi } from 'vitest';
import { PREF_ELSE, type PrefGroup } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import type { PrefLayerSource } from './layers';
import { openPrefsSync } from './open';
import { settle, testStorage } from './openLayers.fixture';
import type { PrefsStore } from './store';
import { group, MODE, MODES, number, WHERE } from './store.notices.fixture';

const schema = group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }] }), m: number(), here: number({ layers: ['l0', 'l1'] }) });
const PATHS = Object.keys(schema.children);
const WHERES = ['ui', 'ui/a', 'core'];
const NAMES = ['l0', 'l1', 'l2'];
const POOL = 3;

const small = fc.nat(3);
const records = fc.record({
  mode: fc.constantFrom(...MODES),
  n: fc.oneof(small, fc.tuple(fc.constantFrom(...WHERES), small, small).map(([id, value, rest]) => ({ $by: 'where', $in: { [id]: value }, [PREF_ELSE]: rest }))),
  m: small,
  here: small,
}, { requiredKeys: [] });
const locks = fc.oneof({ weight: 3, arbitrary: fc.constant<string[]>([]) }, { weight: 1, arbitrary: fc.subarray(['n', 'mode', 'm']) });

/** A source, its storage by its place in the pool. */
type Source = { at: number; readOnly: boolean } | { values: Record<string, unknown>; locks: string[] } | undefined;
/** The source a layer has already. */
const SAME = 'same';
const source: fc.Arbitrary<Source | typeof SAME> = fc.oneof(
  { weight: 1, arbitrary: fc.constant(SAME) },
  { weight: 5, arbitrary: fc.record({ at: fc.nat(POOL - 1), readOnly: fc.nat(3).map((n) => n === 0) }) },
  { weight: 2, arbitrary: fc.record({ values: records, locks }) },
  { weight: 1, arbitrary: fc.constant(undefined) },
);
const layer = fc.constantFrom(...NAMES);
const act = fc.oneof(
  { weight: 3, arbitrary: fc.record({ do: fc.constant('replace' as const), layer, source }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constant('set' as const), layer, path: fc.constantFrom('n', 'm', 'here'), value: small, where: fc.option(fc.constantFrom(...WHERES), { nil: undefined }) }) },
  { weight: 1, arbitrary: fc.record({ do: fc.constant('mode' as const), layer, value: fc.constantFrom(...MODES) }) },
  { weight: 1, arbitrary: fc.record({ do: fc.constant('reset' as const), layer }) },
  { weight: 1, arbitrary: fc.record({ do: fc.constantFrom('lock' as const, 'unlock' as const), layer, path: fc.constantFrom('n', 'mode', 'm') }) },
);
type Act = typeof act extends fc.Arbitrary<infer T> ? T : never;
const step = fc.record({ acts: fc.array(act, { minLength: 1, maxLength: 3 }), isBatch: fc.boolean(), nested: fc.oneof(fc.constant([]), fc.array(act, { maxLength: 2 })) });

type Storages = readonly ReturnType<typeof testStorage>[];
const sourceOf = (given: Source, pool: Storages): PrefLayerSource | undefined =>
  (given && 'at' in given ? { storage: pool[given.at]!.storage, readOnly: given.readOnly } : given);

function run(store: PrefsStore<PrefGroup>, each: Exclude<Act, { do: 'replace' }>): void {
  if (each.do === 'set') store.set(each.path, each.value, { layer: each.layer, ...(each.path === 'n' && each.where !== undefined ? { at: { where: each.where } } : {}) });
  else if (each.do === 'mode') store.set('mode', each.value, { layer: each.layer });
  else if (each.do === 'reset') store.reset(undefined, { layer: each.layer });
  else store[each.do](each.path, { layer: each.layer });
}

const valuesOf = (store: PrefsStore<PrefGroup>): unknown[] => PATHS.map((path) => store.get(path));
/** Everything a store says, but where a write that names no layer goes. */
const all = (store: PrefsStore<PrefGroup>): unknown => ({
  layers: store.layers(),
  leaves: PATHS.map((path) => [undefined, ...NAMES].map((name) => [
    store.get(path, { layer: name }), store.origin(path, { layer: name }), store.scope(path, { layer: name }), name && store.isSet(path, { layer: name }),
    ...(path === 'n' ? [...WHERES, PREF_ELSE].flatMap((where) => MODES.map((mode) => store.get(path, { at: { where, mode }, layer: name }))) : []),
  ])),
});

it('a store whose layers were replaced reads as one opened over what they are now, and tells of what that changed', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const t = tally();
  await fc.assert(fc.asyncProperty(fc.array(records, { minLength: POOL, maxLength: POOL }), fc.array(step, { minLength: 1, maxLength: 6 }), async (held, steps) => {
    const pool = held.map((each) => testStorage(each));
    const now: Source[] = [{ at: 0, readOnly: false }, { at: 1, readOnly: false }, { at: 2, readOnly: false }];
    const store = openPrefsSync(schema, { layers: now.map((each, i) => ({ name: NAMES[i]!, canLock: true, ...sourceOf(each, pool)! })), writes: 'l1', lineage: WHERE }) as PrefsStore<PrefGroup>;
    const does = (each: Act): void => {
      if (each.do !== 'replace') return run(store, each);
      const index = NAMES.indexOf(each.layer);
      if (each.source !== SAME) now[index] = each.source;
      isReplacing = true;
      store.setLayer(each.layer, sourceOf(now[index], pool));
      isReplacing = false;
    };
    /** By leaf, all there was to it when a replacement last told of it, until something else does. */
    const toldBy = new Map<string, unknown>();
    const stateOf = (path: string): unknown => [store.get(path), store.scope(path), store.isAuto(path), store.isSet(path)];
    let isReplacing = false;
    let isBatching = false;
    const heard = new Map(PATHS.map((path) => [path, store.get(path)]));
    const nested: Act[] = [];
    const notices: string[][] = [];
    /** The leaves told of again for nothing. */
    const again: string[] = [];
    store.subscribe((changes) => {
      notices.push(changes.map(({ path }) => path));
      const isReplacement = isReplacing;
      isReplacing = false;
      for (const { path, value } of changes) {
        heard.set(path, value);
        // A batch may put back what it changed, and still tells of it.
        if (!(isBatching && notices.length === 1) && toldBy.has(path) && deepEqual(toldBy.get(path), stateOf(path))) again.push(path);
        toldBy.delete(path);
        if (isReplacement) toldBy.set(path, stateOf(path));
      }
      if (isReplacement && notices.length > 1) t.count('replaced from a subscriber');
      const next = nested.shift();
      if (next) does(next);
    });
    for (const { acts, isBatch, nested: inside } of steps) {
      nested.push(...inside);
      const before = valuesOf(store);
      const was = now[NAMES.indexOf(acts[0]!.layer)];
      notices.length = 0;
      isBatching = isBatch;
      if (isBatch) store.batch(() => acts.forEach(does));
      else acts.forEach(does);
      const [first] = acts;
      if (acts.length === 1 && inside.length === 0 && nested.length === 0 && first!.do === 'replace') {
        const changed = PATHS.filter((path, i) => !deepEqual(before[i], store.get(path)));
        const is = now[NAMES.indexOf(first!.layer)];
        const isSame = deepEqual(was, is) && (!is || 'at' in is);
        expect(notices.map((paths) => paths.sort())).toEqual(isSame ? [] : [changed.sort()]);
        t.count(isSame ? 'replaced by the same' : changed.length > 0 ? 'replaced, and changed' : 'replaced by what reads the same');
      }
      expect(PATHS.map((path) => heard.get(path))).toEqual(valuesOf(store));
      expect(again).toEqual([]);
      nested.length = 0;
    }
    expect(await store.flush()).toBe(true);
    await settle();
    const inUse = new Set(now.flatMap((each) => (each && 'at' in each ? [each.at] : [])));
    expect(pool.map(({ seen }) => seen.live)).toEqual(pool.map((_, i) => (inUse.has(i) ? 1 : 0)));
    const layers = now.map((each, i) => ({ name: NAMES[i]!, canLock: true, ...(sourceOf(each, pool) ?? { values: {} }) }));
    const writes = NAMES.find((_, i) => { const each = now[i]; return each && 'at' in each && !each.readOnly; });
    const fresh = openPrefsSync(schema, { layers, writes, lineage: WHERE }) as PrefsStore<PrefGroup>;
    expect(all(store)).toEqual(all(fresh));
    await Promise.all([store.close(), fresh.close()]);
    expect(pool.map(({ seen }) => seen.live)).toEqual(pool.map(() => 0));
  }), runs(400));
  for (const label of ['replaced by the same', 'replaced, and changed', 'replaced by what reads the same', 'replaced from a subscriber']) t.atLeast(label, 5);
  warn.mockRestore();
}, timeoutFor(400, 20));
