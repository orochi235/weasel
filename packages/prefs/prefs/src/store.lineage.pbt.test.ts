/**
 * Property test of options that follow parents, over random schemas of one or two selectors (one the app names, one of
 * the schema's own with groups), each open, closed, or closed with proposed values, with and without a `defaultScope`,
 * random forests of options, and records stored plain, in another order, and split by a selector no longer declared.
 * After each random write or reset, every option's value and origin are checked against a walk that shares no code with
 * the store, and every option the write or reset does not reach against what it read before. The stores have one layer;
 * `store.layers.pbt.test.ts` has the same of several.
 */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type PrefGroup, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import type { PrefOrigin } from './scopeQueries';
import { gates, LOOK, make, numberOf } from './store.origin.fixture';
import { recordValue } from './stamp';
import type { PrefsStore } from './store';
import { allOf, holdsAny, isDeclared, isReadable, isScope, type Op, opOf, own, type Read, readAfterReset, reference, storeOf, type World, world } from './store.lineage.fixture';

interface Reading extends Read { at: PrefSelection; origin: PrefOrigin }
const t = tally();

const sameAt = (a: PrefSelection, b: PrefSelection): boolean => Object.keys(a).every((by) => a[by] === b[by]);

/** Every option's reading, each checked against the reference. */
function readAll(w: World, store: PrefsStore<PrefGroup>, held: unknown): Reading[] {
  const grid = allOf(w).reduce<PrefSelection[]>(
    (all, s) => all.flatMap((at) => [...s.ids, PREF_ELSE, ...(s.by === 'where' ? ['stray'] : [])].map((id) => ({ ...at, [s.by]: id }))), [{}],
  );
  return grid.map((at) => {
    const origin = store.origin('n', { at });
    const read = reference(w, held, at);
    expect(store.get('n', { at })).toBe(read.value);
    expect(origin.at).toEqual(read.met);
    if (read.from !== 'value' || (!w.defaultScope && !w.selectors.some(({ list }) => list))) {
      expect(origin.from).toBe(read.from);
    } else {
      expect(['value', 'proposed']).toContain(origin.from);
    }
    expect(store.get('n', { at: origin.at })).toBe(read.value);
    return { ...read, from: origin.from, at, origin };
  });
}

function run(w: World, ops: readonly Op[]): void {
  const { store, cache, close } = storeOf(w, w.stored);
  try {
    const defaults = storeOf(w, undefined);
    let given: ReturnType<typeof store.scope>;
    try {
      given = defaults.store.scope('n');
    } finally {
      defaults.close();
    }
    let told = 0;
    store.subscribe(() => told++);
    const all = allOf(w);
    const declared = w.selectors.map(({ by }): string => by);
    const atOrBelow = (by: string, id: string, top: string): boolean => {
      const { parents } = all.find((s) => s.by === by)!;
      for (let each: string | undefined = id; each !== undefined; each = parents.get(each)) if (each === top) return true;
      return top === PREF_ELSE;
    };
    const heldNow = (): unknown => {
      expect(isReadable(recordValue(cache.get('n')))).toBe(true);
      return store.scope('n') ?? store.get('n');
    };
    let held = heldNow();
    let before = readAll(w, store, held);
    let written: PrefSelection = {};
    for (const each of ops) {
      const op = each.do === 'reset' && each.again ? { ...each, at: written } : each;
      if (op.do === 'set') written = op.at;
      told = 0;
      if (op.do === 'select') {
        store.set(op.by, op.option);
        before = readAll(w, store, held);
        continue;
      }
      // What `at` settles on: a selector it leaves out, or an enum it names no option of, is at its own.
      const known = (by: string): boolean => op.at[by] !== undefined && (by === 'where' || op.at[by] !== 'stray');
      const named = declared.filter(known);
      const full = own(all.map(({ by }) => [by, known(by) ? op.at[by]! : by === 'where' ? PREF_ELSE : String(store.get(by))]));
      const was = store.origin('n', { at: op.at });
      const cascade = op.cascade && named.length > 0;
      const inOrder = isDeclared(held, w.selectors);

      if (op.do === 'set') {
        store.set('n', op.value, { at: op.at, cascade: op.cascade });
        expect(store.get('n', { at: op.at })).toBe(op.value);
      } else {
        const expected = store.resetReading('n', { at: op.at });
        const atReset = store.isAtReset('n', { at: op.at });
        const reads = named.length ? readAfterReset(w, held, given, full, all.map(({ by }) => by).filter(known)) : reference(w, held, full).value;
        store.reset('n', { at: op.at, cascade: op.cascade });
        if (!op.cascade) {
          expect({ value: store.get('n', { at: op.at }), origin: store.origin('n', { at: op.at }) }).toEqual(expected);
          if (reads !== undefined) {
            expect(expected.value).toBe(reads);
            t.count('reset as worked out');
          }
          if (atReset) expect(heldNow()).toEqual(held);
          t.count(atReset ? 'reset of nothing' : 'reset');
        }
        // An option of a selector no longer declared, once it holds nothing, reads what another of its options holds.
        const moved = reference(w, heldNow(), full).met.old !== reference(w, held, full).met.old;
        expect(moved || store.isAtReset('n', { at: op.at })).toBe(true);
      }
      expect(told).toBeLessThanOrEqual(1);

      held = heldNow();
      const after = readAll(w, store, held);
      const is = store.origin('n', { at: op.at });
      // A write at an option a closed list leaves out is made at the one it follows, and reaches what follows that.
      const listed = (by: string): string => {
        const { list, parents } = all.find((s) => s.by === by)!;
        let id: string | undefined = full[by]!;
        while (list && id !== undefined && id !== PREF_ELSE && !list.has(id)) id = parents.get(id);
        return id ?? PREF_ELSE;
      };
      const top = op.do === 'set' ? own(all.map(({ by }) => [by, listed(by)])) : full;
      // A write to an option not split yet reads the same for every option of the selectors left.
      const reachesNamed = (now: Read, at: PrefSelection): boolean =>
        named.every((by) => atOrBelow(by, at[by]!, top[by]!)) || (op.do === 'set' && sameAt(now.met, is.at));
      // Of a selector `at` leaves out, what reads its current option, or a value no option of it holds apart.
      const reachesRest = (at: PrefSelection, then: Read): boolean => declared.every((by) =>
        named.includes(by) || atOrBelow(by, at[by]!, (op.do === 'set' ? is.at : full)[by]!) || then.met[by] === PREF_ELSE);
      const inReach = (at: PrefSelection): boolean => all.every(({ by }) => (named.includes(by) ? atOrBelow(by, at[by]!, top[by]!) : at[by] === full[by]));
      // Whether what answers also stands for options out of reach of a selector `at` names.
      const answersBeyond = (read: Read): boolean =>
        all.some(({ by }) => known(by) && read.met[by] !== undefined && !atOrBelow(by, read.met[by]!, top[by]!));
      // Whether an option below the one named holds it.
      const heldBelow = (read: Read): boolean => all.some(({ by }) =>
        known(by) && read.met[by] !== undefined && read.met[by] !== top[by] && atOrBelow(by, read.met[by]!, top[by]!));
      after.forEach((now, i) => {
        const then = before[i]!;
        if (now.value !== then.value && then.from === 'default' && now.from === 'proposed') {
          // Where nothing was shared, a first write makes the split a closed list proposes values in, which nobody read before.
          t.count('split made');
        } else if (now.value !== then.value && (op.do === 'reset' || inOrder)) {
          // A reset or a cascade gives an option of a selector back the value or split the schema gives it.
          const putBack = (by: string, id: string): boolean => id !== PREF_ELSE && (cascade ? atOrBelow(by, id, top[by]!) : id === full[by]);
          const restored = (op.do === 'reset' || cascade) && named.some((by) => putBack(by, now.met[by]!) && then.met[by] !== now.met[by]);
          // And an option whose own split is left empty follows again, wherever a list proposed a value within that split.
          const freed = op.do === 'reset' && all.some(({ by }) => putBack(by, then.met[by]!) && then.met[by] !== now.met[by]);
          // A cascade puts an option below back whole, for every option of a selector `at` does not name.
          const cleared = cascade && heldBelow(then);
          // Where its split holds nothing more, it follows again rather than read the default.
          expect(reachesNamed(now, now.at) || (cleared && then.from === 'default')).toBe(true);
          expect(reachesRest(now.at, then) || restored || cleared).toBe(true);
          if (!cascade) expect(sameAt(now.met, is.at) || restored || freed || (op.do === 'reset' && sameAt(then.met, was.at))).toBe(true);
          t.count('changed another');
        } else if (op.do === 'set' && !inOrder) t.count('rebuilt');
        if (!cascade || !inReach(now.at)) return;
        if (op.do === 'reset') {
          // Within the current option of an outer selector not named, a reset leaves alone what that option only follows.
          const path = [...now.split];
          const outer = path.slice(0, path.findIndex(known));
          const follows = outer.some((by) => declared.includes(by) && now.met[by] !== full[by]);
          // An option of a selector no longer declared, left empty, reads what another of its options holds.
          const moved = now.met.old !== then.met.old;
          if (now.from === 'value' && heldBelow(now)) expect(answersBeyond(now) || follows || moved).toBe(true);
          // A value the current option of a selector not named has to itself stays, or would where its list proposes one for it.
          const stays = !named.some((by) => now.split.has(by)) && all.some(({ by, list }) =>
            !named.includes(by) && ((now.met[by] ?? PREF_ELSE) !== PREF_ELSE || list?.get(full[by]!) !== undefined));
          expect(stays || moved || store.isAtReset('n', { at: { ...op.at, ...own(named.map((by) => [by, now.at[by]!])) } })).toBe(true);
        } else if (now.value !== op.value && now.from !== 'proposed' && now.value !== reference(w, given, now.at).value) {
          // What still answers is a value that also stands for options out of reach, or the default, where an option below
          // keeps a split: one the schema gives it, or one that holds something for options out of reach.
          if (now.from === 'value') expect(answersBeyond(now)).toBe(true);
          else {
            const memberAt = (scope: unknown): unknown => (isScope(scope) ? scope.$in[now.met[declared[0]!]!] : undefined);
            expect(isScope(memberAt(given)) || (all.filter(({ by }) => known(by)).length > 1 && holdsAny(w, memberAt(held)))).toBe(true);
          }
          t.count('held within a split');
        } else t.count('cascaded');
      });
      before = after;
    }
  } finally {
    close();
  }
}

describe('options that follow parents, against a plain walk', () => {
  it('reads, writes, resets, and cascades as the walk says', async () => {
    await fc.assert(
      fc.property(world.chain((w) => fc.tuple(fc.constant(w), fc.array(opOf(w), { maxLength: 12, size: 'max' }))), ([w, ops]) => run(w, ops)),
      runs(1000),
    );
    for (const what of ['reset', 'reset of nothing', 'reset as worked out', 'cascaded', 'changed another', 'rebuilt']) t.atLeast(what, 100);
    for (const what of ['split made', 'held within a split']) t.atLeast(what, 5);
  }, timeoutFor(1000, 60));
});

it('compares a stored branch with the selected nested default', () => {
  const scopes = [{ selector: 'where' }, { selector: 'look.mode' }];
  const defaultScope = { $by: 'where', $in: { project: { $by: 'look.mode', $in: { dark: 20 }, $else: 10 } } };
  const { store } = make(gates({ look: LOOK, max: numberOf({ scopes, defaultScope }) }),
    [['max', { $by: 'where', $in: { project: 10 } }]]);
  expect(store.origin('max', { at: { where: 'project', 'look.mode': 'dark' } }).from).toBe('value');
  expect(store.origin('max', { at: { where: 'project', 'look.mode': 'light' } }).from).toBe('proposed');
});

it('cascades through stored descendants in other options of an unnamed selector', () => {
  const scopes = [{ selector: 'look.mode' }, { selector: 'where' }];
  const project = { $by: 'where', $in: { weasel: 10, 'weasel/ui': 20 } };
  const { store } = make(gates({ look: LOOK, max: numberOf({ scopes }) }),
    [['max', { $by: 'look.mode', $in: { dark: project }, $else: project }]]);
  store.set('look.mode', 'light');
  store.reset('max', { at: { where: 'weasel' }, cascade: true });
  expect(store.get('max', { at: { 'look.mode': 'dark', where: 'weasel/ui' } })).toBe(10);
  expect(store.get('max', { at: { 'look.mode': 'light', where: 'weasel/ui' } })).toBe(10);
});

it('restores a nested default under a missing outer option without changing what the rest read', () => {
  const scopes = [{ selector: 'look.mode' }, { selector: 'where' }];
  const defaultScope = { $by: 'look.mode', $in: { dark: { $by: 'where', $in: { compact: 7 } } } };
  const { store } = make(gates({ look: LOOK, max: numberOf({ scopes, defaultScope }) }),
    [['max', { $by: 'look.mode', $in: {}, $else: 2 }]]);
  const read = { at: { 'look.mode': 'dark', where: 'compact' } };
  expect(store.resetReading('max', read).value).toBe(7);
  store.reset('max', read);
  expect(store.get('max', read)).toBe(7);
  expect(store.get('max', { at: { 'look.mode': 'dark', where: 'roomy' } })).toBe(2);
});

it('restores the nested value of a copied proposal', () => {
  const dark = { $by: 'where', $in: { compact: 7 }, $else: 2 };
  const scopes = [{ selector: 'look.mode', overrides: { dark } }, { selector: 'where' }];
  const { store } = make(gates({ look: LOOK, max: numberOf({ scopes }) }));
  const read = { at: { 'look.mode': 'dark', where: 'compact' } };
  store.set('max', 9, read);
  expect(store.get('max', read)).toBe(9);
  store.reset('max', read);
  expect(store.get('max', read)).toBe(7);
});

it('keeps an unlisted saved scope option available for a later schema', () => {
  const scopes = [{ selector: 'look.mode' }, { selector: 'size' }];
  const schema = (options: string[]) => gates({
    look: LOOK,
    size: { kind: 'enum', name: 'Size', description: '', default: 'current', options: options.map((value) => ({ value, label: value })) },
    max: numberOf({ scopes }),
  });
  const stored = { $by: 'look.mode', $in: { dark: { $by: 'size', $in: { old: 9, current: 5 } } }, $else: 2 };
  const { store, cache } = make(schema(['current']), [['max', stored]]);
  const current = { at: { 'look.mode': 'dark', size: 'current' } };
  store.reset('max', current);
  expect(store.get('max', current)).toBe(2);
  const reopened = make(schema(['current', 'old']), [['max', cache.get('max')]]).store;
  expect(reopened.get('max', { at: { 'look.mode': 'dark', size: 'old' } })).toBe(9);
});
