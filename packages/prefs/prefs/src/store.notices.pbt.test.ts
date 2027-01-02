import * as fc from 'fast-check';
import { deepEqual } from '@weasel-js/registry';
import { expect, it } from 'vitest';
import { PREF_ELSE } from '@weasel-js/prefs-schema';
import { prefStoredSelectors } from '@weasel-js/prefs-schema/internal';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { LOCKS_RECORD } from './layers';
import { autoRecord } from './stamp';
import type { PrefChange } from './store';
import { group, layerOf, MODE, MODES, number, type Records, storeOver } from './store.notices.fixture';

const OPTIONS: Record<string, readonly string[]> = { where: ['ui', 'ui/a', 'core'], mode: MODES };
const small = fc.nat(2);
/** A value split by some of `left`, that may hold nothing for some options, or a value that fits nothing. */
const heldBy = (left: readonly string[]): fc.Arbitrary<unknown> => (left.length === 0 ? small : fc.oneof(
  { weight: 2, arbitrary: small },
  { weight: 3, arbitrary: fc.constantFrom(...left).chain((by) => {
    const inner = heldBy(left.filter((other) => other !== by));
    return fc.tuple(fc.subarray([...OPTIONS[by]!]).chain((ids) => fc.tuple(...ids.map((id) => fc.tuple(fc.constant(id), inner)))), fc.option(inner, { nil: undefined }))
      .map(([members, rest]) => ({ $by: by, $in: Object.fromEntries(members), ...(rest === undefined ? {} : { [PREF_ELSE]: rest }) }));
  }) },
));
const RECORDS: Record<string, fc.Arbitrary<unknown>> = {
  n: fc.oneof({ weight: 8, arbitrary: heldBy(['where', 'mode']) }, { weight: 1, arbitrary: fc.constant(autoRecord(0)) }, { weight: 1, arbitrary: fc.constant('misfit') }),
  m: small,
  mode: fc.oneof({ weight: 3, arbitrary: fc.constantFrom(...MODES) }, { weight: 1, arbitrary: fc.subarray([...OPTIONS.where!]).map((ids) => ({ $by: 'where', $in: Object.fromEntries(ids.map((id) => [id, 'light'])) })) }),
  [LOCKS_RECORD]: fc.subarray(['n', 'mode']),
};
const LAYERS = 3;
/** The last layer is written by another writer only. */
const isRemote = (layer: number): boolean => layer === LAYERS - 1;
const write = fc.constantFrom('n', 'n', 'n', 'm', 'mode', LOCKS_RECORD).chain((name) =>
  fc.record({ layer: fc.nat(LAYERS - 1), name: fc.constant(name), value: fc.option(RECORDS[name]!, { nil: undefined, freq: 5 }) }));
type Write = typeof write extends fc.Arbitrary<infer T> ? T : never;

const schema = group({ mode: { ...MODE, scopes: [{ selector: 'where' }] } as typeof MODE, n: number({ auto: { value: 7 }, scopes: [{ selector: 'where' }, { selector: 'mode' }] }), m: number() });
const PATHS = ['mode', 'n', 'm'];
const GRID = [...OPTIONS.where!, PREF_ELSE].flatMap((where) => MODES.map((mode) => ({ at: { where, mode } })));

type Look = Readonly<Record<string, { value: unknown; everywhere: unknown }>>;

/** How each leaf reads, from a store opened over `records` alone. */
function look(records: readonly Records[], known: Map<string, Look>): Look {
  const key = JSON.stringify(records);
  const had = known.get(key);
  if (had) return had;
  const store = storeOver(schema, records.map((each) => layerOf(each, false, false)));
  const out: Look = Object.fromEntries(PATHS.map((path) => {
    const reads = GRID.map((read) => store.get(path, path === 'mode' ? { at: { where: read.at.where } } : read));
    return [path, { value: store.get(path), everywhere: [store.get(path), reads, store.scope(path), store.isAuto(path), store.isSet(path)] }];
  }));
  known.set(key, out);
  return out;
}

it('each write to a layer is told in its own notice, with its origin, of every leaf it changed and no other', async () => {
  const t = tally();
  await fc.assert(fc.property(
    fc.tuple(...Array.from({ length: LAYERS }, () => fc.record({ n: RECORDS.n!, m: small, mode: RECORDS.mode! }, { requiredKeys: [] }))),
    fc.array(fc.record({ write, fromCache: fc.array(write, { maxLength: 2 }), fromStore: fc.array(write, { maxLength: 3 }) }), { minLength: 1, maxLength: 5 }),
    (initial, ops) => {
      const layers = initial.map((records, i) => layerOf(records, isRemote(i)));
      try {
        const fromCache: Write[] = [];
        const fromStore: Write[] = [];
        const make = (next: Write | undefined): void => { if (next) layers[next.layer]!.write(next.name, next.value); };
        const now = (): Records[] => layers.map(({ cache }) => Object.fromEntries(cache.entries()));
        const noticed = now();
        /** Each cache notice the store has still to tell of, with the records and what `n` was split by then. */
        const raised: { layer: number; name: string; was: unknown; value: unknown; records: Records[]; noticed: Records[]; splitByMode: boolean }[] = [];
        let notices = 0;
        let tellings = 0;
        // What a store's subscriber throws is logged, never thrown on.
        const failures: unknown[] = [];
        const known = new Map<string, Look>();
        for (const { cache } of layers) cache.subscribe(() => make(fromCache.shift()));
        layers.forEach(({ cache }, layer) => cache.subscribe(([change]) => {
          const { name, value } = change!;
          const was = noticed[layer]![name];
          notices++;
          noticed[layer]![name] = value;
          raised.push({ layer, name, was, value, records: now(), noticed: noticed.map((each) => ({ ...each })), splitByMode: prefStoredSelectors(store.scope('n')).has('mode') });
        }));
        const store = storeOver(schema, layers);
        /** Each leaf as it read when last told of, or when nothing was left to tell. */
        let told = { ...look(now(), known) };
        /** Each leaf as it read when a notice naming it last went out, which may be after the change it was raised for. */
        let heard = { ...told };
        /** The leaves not told of since a notice of a lock, which can change which holdings the leaf reads. */
        const lockedSince = new Set<string>();
        const locked = ops.some((each) => [each.write, ...each.fromCache, ...each.fromStore].some(({ name }) => name === LOCKS_RECORD));
        const part = locked ? 'value' : 'everywhere';
        /** Checks a notice no change raised: it names only leaves last heard of as something else. */
        const checkPutRight = (changes: readonly PrefChange[]): void => {
          const reads = look(now(), known);
          expect(changes.length).toBeGreaterThan(0);
          for (const { path, value } of changes) {
            expect(deepEqual(heard[path], reads[path]), `${path} put right for nothing`).toBe(false);
            expect(value).toEqual(store.get(path));
            told[path] = reads[path]!;
            lockedSince.delete(path);
          }
          t.count('put right');
        };
        const check = (changes: readonly PrefChange[]): void => {
          const { records, noticed: noticedThen, splitByMode, ...notice } = raised.shift()!;
          const { layer, name, was, value } = notice;
          const withRecord = (record: unknown): Records[] => records.map((each, i) => {
            const { [name]: _, ...others } = each;
            return i !== layer ? each : record === undefined ? others : { ...others, [name]: record };
          });
          const [before, after, reads] = [look(withRecord(was), known), look(withRecord(value), known), look(records, known)];
          const paths = changes.map(({ path }) => path);
          const say = JSON.stringify({ notice, records, paths });
          for (const path of PATHS) {
            const lockAt = (record: unknown): number => withRecord(record).reduce((index, each, i) => {
              const locks = each[LOCKS_RECORD];
              return Array.isArray(locks) && locks.includes(path) ? i : index;
            }, 0);
            const part = name !== LOCKS_RECORD || lockAt(was) !== lockAt(value) ? 'everywhere' : 'value';
            const isChanged = !deepEqual(before[path]![part], after[path]![part]);
            if (isChanged) expect(paths, `${path} ${say}`).toContain(path);
            const isSplit = path === 'n' && splitByMode && (name === 'mode' || paths.includes('mode'));
            const wasSplit = path === 'n' && records.some((each) => prefStoredSelectors(each.n).has('mode')) && paths.includes('mode');
            const isLate = !deepEqual(told[path], reads[path]);
            if (paths.includes(path) && !isChanged && !isSplit && !wasSplit) {
              if (!lockedSince.has(path)) expect(isLate, `${path} told for nothing ${say}`).toBe(true);
              if (isLate) t.count('told late');
            }
            if (paths.includes(path)) told[path] = reads[path]!;
            if (paths.includes(path)) lockedSince.delete(path);
            else if (name === LOCKS_RECORD) lockedSince.add(path);
          }
          for (const { path, value: read, origin } of changes) {
            expect([origin, read], say).toEqual([isRemote(layer) ? 'remote' : 'local', store.get(path)]);
          }
          t.count(deepEqual(records[layer]![name], value) && deepEqual(noticedThen, records) ? 'alone' : 'with another still to come');
          if (changes.length === 0) t.count('told of nothing');
        };
        store.subscribe((changes) => {
          try {
            if (raised.length === 0) checkPutRight(changes);
            else {
              tellings++;
              check(changes);
            }
            const reads = look(now(), known);
            for (const { path } of changes) heard[path] = reads[path]!;
          } catch (error) {
            failures.push(error);
          }
          make(fromStore.shift());
        });
        for (const op of ops) {
          fromCache.push(...op.fromCache);
          fromStore.push(...op.fromStore);
          make(op.write);
          if (failures.length > 0) throw failures[0];
          const settled = look(now(), known);
          for (const path of PATHS) {
            expect(told[path]![part], `${path} left untold`).toEqual(settled[path]![part]);
            expect(heard[path]![part], `${path} last heard as something else`).toEqual(settled[path]![part]);
          }
          told = { ...settled };
          heard = { ...settled };
        }
        expect(tellings).toBe(notices);
      } finally {
        for (const { cache } of layers) cache.stopWriting();
      }
    },
  ), runs(1000));
  for (const label of ['alone', 'with another still to come', 'told of nothing', 'told late']) t.atLeast(label, 10);
}, timeoutFor(1000, 20));
