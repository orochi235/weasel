/**
 * Property test of options that follow parents, over random schemas of one or two selectors (one the app names, one of
 * the schema's own with groups), each open, closed, or closed with proposed values, with and without a `defaultScope`,
 * and random forests of options. After each random write or reset, every option's value and origin are checked against
 * a walk written here, and against what the options read before.
 */
import * as fc from 'fast-check';
import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { type PrefGroup, type PrefScope, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import type { PrefOrigin } from './scopeQueries';
import { createPrefsStore, type PrefsStore } from './store';

const DEFAULT = 99;
const NAMES = ['a', 'b', 'constructor', 'c', '__proto__', 'd', 'e', 'toString', 'f', 'g', 'h', 'i'];
type By = 'where' | 'mode';

interface Selector {
  by: By;
  ids: string[];
  parents: Map<string, string>;
  /** The options a closed list names, with the value it proposes for each, or `undefined` for none. */
  list: Map<string, number | undefined> | undefined;
  /** How many of `ids` an enum may be set to; the rest are its groups. */
  options: number;
}
interface World { selectors: Selector[]; defaultScope: PrefScope | undefined }
type Op =
  | { do: 'set'; at: PrefSelection; value: number; cascade: boolean }
  /** With `again`, at the options the last write named, where there is something to reset. */
  | { do: 'reset'; at: PrefSelection; cascade: boolean; again: boolean }
  | { do: 'mode'; option: string };

const own = <T>(entries: Iterable<readonly [string, T]>): Record<string, T> => Object.fromEntries(entries);
const value = fc.nat(6);

const selectorOf = (by: By, max: number): fc.Arbitrary<Selector> =>
  fc.array(fc.nat(), { minLength: 1, maxLength: max, size: 'max' }).chain((picks) => {
    const ids = NAMES.slice(0, picks.length);
    const parents = new Map<string, string>();
    const depth: number[] = [];
    picks.forEach((pick, i) => {
      const parent = pick % (i + 1);
      const roots = parent === i || depth[parent]! >= 3;
      depth.push(roots ? 0 : depth[parent]! + 1);
      if (!roots) parents.set(ids[i]!, ids[parent]!);
    });
    const listed = fc.subarray(ids);
    return fc.record({
      list: fc.oneof(
        fc.constant(undefined),
        listed.map((names) => new Map(names.map((id) => [id, undefined] as const))),
        listed.chain((names) => fc.tuple(...names.map((id) => fc.tuple(fc.constant(id), value)))).map((pairs) => new Map<string, number>(pairs)),
      ),
      options: fc.integer({ min: 1, max: ids.length }),
    }).map(({ list, options }) => ({ by, ids, parents, list, options }));
  });

/** A scope by the first of `selectors`, each member a value or, where there is another, a scope by the next. */
const scopeOf = ([first, ...rest]: readonly Selector[]): fc.Arbitrary<PrefScope> => {
  const member = rest.length ? fc.oneof(value, scopeOf(rest)) : value;
  return fc.tuple(fc.subarray(first!.ids).chain((ids) => fc.tuple(...ids.map((id) => fc.tuple(fc.constant(id), member)))), fc.option(member, { nil: undefined }))
    .map(([members, rest]) => ({ $by: first!.by, $in: own(members as [string, unknown][]), ...(rest === undefined ? {} : { [PREF_ELSE]: rest }) }));
};

const world: fc.Arbitrary<World> = fc.oneof(
  fc.constantFrom<By>('where', 'mode').chain((by) => selectorOf(by, 12)).map((one) => [one]),
  fc.tuple(selectorOf('where', 6), selectorOf('mode', 6), fc.boolean()).map(([a, b, swap]) => (swap ? [b, a] : [a, b])),
).chain((selectors) => fc.option(scopeOf(selectors), { nil: undefined }).map((defaultScope) => ({ selectors, defaultScope })));

const idOf = (s: Selector) => fc.constantFrom(...s.ids, ...s.ids, PREF_ELSE, 'stray');
/** An option for each selector, some left out. */
const atOf = ({ selectors }: World): fc.Arbitrary<PrefSelection> =>
  fc.tuple(...selectors.map((s) => fc.option(idOf(s), { nil: undefined, freq: 4 }).map((id) => [s.by, id] as const)))
    .map((pairs) => own(pairs.filter((pair): pair is [By, string] => pair[1] !== undefined)));

const opOf = (w: World): fc.Arbitrary<Op> => {
  const mode = w.selectors.find((s) => s.by === 'mode');
  return fc.oneof(
    { weight: 4, arbitrary: fc.record({ do: fc.constant('set' as const), at: atOf(w), value, cascade: fc.boolean() }) },
    { weight: 3, arbitrary: fc.record({ do: fc.constant('reset' as const), at: atOf(w), cascade: fc.boolean(), again: fc.boolean() }) },
    ...(mode ? [{ weight: 1, arbitrary: fc.constantFrom(...mode.ids.slice(0, mode.options)).map((option) => ({ do: 'mode' as const, option })) }] : []),
  );
};

function storeOf({ selectors, defaultScope }: World): PrefsStore<PrefGroup> {
  const [where, mode] = (['where', 'mode'] as const).map((by) => selectors.find((s) => s.by === by));
  const node = (id: string) => ({ value: id, label: id, ...(mode!.parents.has(id) ? { parent: mode!.parents.get(id)! } : {}) });
  const overridesOf = ({ list }: Selector) => {
    if (!list) return {};
    const proposes = [...list.values()].some((each) => each !== undefined);
    return { overrides: proposes ? own([...list]) : [...list.keys()] };
  };
  const schema = {
    name: 'S', ...(where ? { admits: ['where'] } : {}),
    children: {
      ...(mode ? { mode: { kind: 'enum', name: 'Mode', description: '', default: mode.ids[0], options: mode.ids.slice(0, mode.options).map(node), groups: mode.ids.slice(mode.options).map(node) } } : {}),
      n: {
        kind: 'number', name: 'N', description: '', default: DEFAULT, ...(defaultScope ? { defaultScope } : {}),
        scopes: selectors.map((s) => ({ selector: s.by, ...overridesOf(s) })),
      },
    },
  } as unknown as PrefGroup;
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' });
  return createPrefsStore(schema, cache, undefined, undefined, 0, undefined, where && { where: (id) => where.parents.get(id) }) as PrefsStore<PrefGroup>;
}

const isScope = (v: unknown): v is PrefScope => typeof v === 'object' && v !== null;

/** What `held` reads at `at`, and from where: the reference. */
function reference(w: World, held: unknown, at: PrefSelection): { value: unknown; met: Record<string, string>; from: PrefOrigin['from'] } {
  const met = own(w.selectors.map((s) => [s.by, PREF_ELSE]));
  let from: PrefOrigin['from'] = 'value';
  let v = held;
  while (isScope(v)) {
    const { ids, parents, list } = w.selectors.find((s) => s.by === (v as PrefScope).$by)!;
    const scope: PrefScope = v;
    let found: { value: unknown } | undefined;
    // No forest here is deeper than its ids are many, so a walk that long has gone wrong.
    for (let id: string | undefined = at[scope.$by], left = ids.length + 1; id !== undefined && id !== PREF_ELSE && !found && left > 0; id = parents.get(id), left--) {
      if (list && !list.has(id)) continue;
      if (Object.hasOwn(scope.$in, id)) found = { value: scope.$in[id] };
      else if (list?.get(id) !== undefined) [found, from] = [{ value: list.get(id) }, 'proposed'];
      if (found) met[scope.$by] = id;
    }
    if (!found && !Object.hasOwn(scope, PREF_ELSE)) return { value: DEFAULT, met, from: 'default' };
    v = found ? found.value : scope[PREF_ELSE];
  }
  return { value: v, met, from };
}

/** What the schema gives the very option `met` names, following nothing. */
function givenAt(given: unknown, met: PrefSelection, selectors: readonly Selector[]): unknown {
  let v = given;
  for (const { by, list } of selectors) {
    if (!isScope(v) || v.$by !== by) {
      // The first write gives each option a list proposes a value for the one it read, which was the shared one.
      if (met[by] !== PREF_ELSE && list?.get(met[by]!) === undefined) return undefined;
    } else v = met[by] === PREF_ELSE ? v[PREF_ELSE] : Object.hasOwn(v.$in, met[by]!) ? v.$in[met[by]!] : undefined;
  }
  return v;
}

interface Reading { at: PrefSelection; value: unknown; origin: PrefOrigin }
const t = tally();

/** Every option's reading, each checked against the reference. */
function readAll(w: World, store: PrefsStore<PrefGroup>, given: unknown): Reading[] {
  const grid = w.selectors.reduce<PrefSelection[]>(
    (all, s) => all.flatMap((at) => [...s.ids, PREF_ELSE, ...(s.by === 'where' ? ['stray'] : [])].map((id) => ({ ...at, [s.by]: id }))), [{}],
  );
  const held = store.scope('n');
  return grid.map((at) => {
    const reading = { at, value: store.get('n', { at }), origin: store.origin('n', { at }) };
    const { value: expected, met, from } = reference(w, held, at);
    expect(reading.value).toBe(expected);
    const isGiven = from === 'value' && w.defaultScope !== undefined && givenAt(given, met, w.selectors) === expected;
    expect(reading.origin).toEqual({ from: isGiven ? 'proposed' : from, at: met });
    expect(store.get('n', { at: reading.origin.at })).toBe(reading.value);
    return reading;
  });
}

const sameAt = (a: PrefSelection, b: PrefSelection): boolean => Object.keys(a).every((by) => a[by] === b[by]);

function run(w: World, ops: readonly Op[]): void {
  const store = storeOf(w);
  const given = storeOf(w).scope('n');
  let told = 0;
  store.subscribe(() => told++);
  const atOrBelow = (by: string, id: string, top: string): boolean => {
    const { parents } = w.selectors.find((s) => s.by === by)!;
    for (let each: string | undefined = id; each !== undefined; each = parents.get(each)) if (each === top) return true;
    return top === PREF_ELSE;
  };
  let before = readAll(w, store, given);
  let written: PrefSelection = {};
  for (const each of ops) {
    const op = each.do === 'reset' && each.again ? { ...each, at: written } : each;
    if (op.do === 'set') written = op.at;
    told = 0;
    if (op.do === 'mode') {
      store.set('mode', op.option);
      before = readAll(w, store, given);
      continue;
    }
    // What `at` settles on: a selector it leaves out, or an enum it names no option of, is at its own.
    const known = (s: Selector): boolean => op.at[s.by] !== undefined && (s.by === 'where' || op.at.mode !== 'stray');
    const named = w.selectors.filter(known).map((s) => s.by);
    const full = own(w.selectors.map((s) => [s.by, known(s) ? op.at[s.by]! : s.by === 'mode' ? String(store.get('mode')) : PREF_ELSE]));
    const was = store.origin('n', { at: op.at });
    const reach = (at: PrefSelection): boolean => w.selectors.every(({ by }) => (named.includes(by) ? atOrBelow(by, at[by]!, full[by]!) : at[by] === full[by]));
    const cascade = op.cascade && named.length > 0;

    if (op.do === 'set') {
      store.set('n', op.value, { at: op.at, cascade: op.cascade });
      expect(store.get('n', { at: op.at })).toBe(op.value);
      expect(told).toBeLessThanOrEqual(1);
    } else {
      const expected = store.resetReading('n', { at: op.at });
      const atReset = store.isAtReset('n', { at: op.at });
      const held = store.scope('n');
      store.reset('n', { at: op.at, cascade: op.cascade });
      expect(told).toBeLessThanOrEqual(1);
      if (!op.cascade) {
        expect({ value: store.get('n', { at: op.at }), origin: store.origin('n', { at: op.at }) }).toEqual(expected);
        if (atReset) expect(store.scope('n')).toEqual(held);
        t.count(atReset ? 'reset of nothing' : 'reset');
      }
      expect(store.isAtReset('n', { at: op.at })).toBe(true);
    }

    const after = readAll(w, store, given);
    const is = store.origin('n', { at: op.at });
    after.forEach((now, i) => {
      const then = before[i]!;
      if (cascade && reach(now.at)) {
        if (op.do === 'reset') {
          expect(store.isAtReset('n', { at: own(named.map((by) => [by, now.at[by]!])) })).toBe(true);
        } else if (now.value !== op.value && now.origin.from !== 'proposed') {
          // Only a split an option below holds of its own can still answer: from an option in it that `at` is not
          // above, or with the default, where `at` names an option in it or the schema gives the split.
          const top = now.origin.at[w.selectors[0]!.by]!;
          expect(isScope(store.scope('n')!.$in[top])).toBe(true);
          if (now.origin.from === 'value') {
            expect(w.selectors.every(({ by }) => !named.includes(by) || atOrBelow(by, now.origin.at[by]!, full[by]!))).toBe(false);
          } else expect(named.length === 2 || isScope(given!.$in[top])).toBe(true);
          t.count('held within a split');
        } else t.count('cascaded');
      } else if (!cascade && now.value !== then.value) {
        // A write reaches only what now reads the option written, and a reset what read it, or now does.
        // Where nothing was shared, a first write makes the split a closed list proposes values in, which nobody read before.
        if (then.origin.from === 'default' && now.origin.from === 'proposed') {
          t.count('split made');
          return;
        }
        const reached = sameAt(now.origin.at, is.at) || (op.do === 'reset' && sameAt(then.origin.at, was.at));
        expect(reached).toBe(true);
        t.count('changed another');
      }
    });
    before = after;
  }
}

describe('options that follow parents, against a plain walk', () => {
  it('reads, writes, resets, and cascades as the walk says', async () => {
    await fc.assert(
      fc.property(world.chain((w) => fc.tuple(fc.constant(w), fc.array(opOf(w), { maxLength: 12, size: 'max' }))), ([w, ops]) => run(w, ops)),
      runs(1000),
    );
    for (const what of ['reset', 'reset of nothing', 'cascaded', 'changed another']) t.atLeast(what, 100);
  }, timeoutFor(1000, 40));
});
