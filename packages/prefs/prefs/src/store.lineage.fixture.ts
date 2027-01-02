/**
 * Random prefs whose options follow parents, for `store.lineage.pbt.test.ts`, and a reading of what they hold that
 * shares no code with the store. Test-only: nothing in the package imports it.
 */
import * as fc from 'fast-check';
import { createMemoryAdapter, createRecordCache, type OwnedRecordCache } from '@weasel-js/storage';
import { type PrefGroup, type PrefScope, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import type { PrefOrigin } from './scopeQueries';
import { createPrefsStore, type PrefsStore } from './store';

export const DEFAULT = 99;
const NAMES = ['a', 'b', 'constructor', 'c', '__proto__', 'd', 'e', 'toString', 'f', 'g', 'h', 'i'];

/** `where` is named by the app, `mode` is an enum with groups, and `old` an enum the pref no longer declares. */
export type By = 'where' | 'mode' | 'old';

export interface Selector {
  by: By;
  ids: string[];
  parents: Map<string, string>;
  /** The options a closed list names, with the value it proposes for each, or `undefined` for none. */
  list: Map<string, number | undefined> | undefined;
  /** How many of `ids` an enum may be set to; the rest are its groups. */
  options: number;
}
export interface World {
  /** Those the pref declares, outermost first. */
  selectors: Selector[];
  defaultScope: PrefScope | undefined;
  /** What the pref's record holds at first, in any shape a store reads; `undefined` for no record. */
  stored: unknown;
}
export type Op =
  | { do: 'set'; at: PrefSelection; value: number; cascade: boolean }
  /** With `again`, at the options the last write named, where there is something to reset. */
  | { do: 'reset'; at: PrefSelection; cascade: boolean; again: boolean }
  | { do: 'select'; by: By; option: string };

export const own = <T>(entries: Iterable<readonly [string, T]>): Record<string, T> => Object.fromEntries(entries);
export const isScope = (v: unknown): v is PrefScope => typeof v === 'object' && v !== null;
const value = fc.nat(6);

export const OLD: Selector = { by: 'old', ids: ['x', 'y', 'z'], parents: new Map([['y', 'x']]), list: undefined, options: 3 };
export const isOld = (w: World): boolean => JSON.stringify(w.stored ?? null).includes('"$by":"old"');
/** Every selector the pref's record may be split by. */
export const allOf = (w: World): Selector[] => (isOld(w) ? [...w.selectors, OLD] : w.selectors);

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
    .map(([members, shared]) => ({ $by: first!.by, $in: own(members as [string, unknown][]), ...(shared === undefined ? {} : { [PREF_ELSE]: shared }) }));
};

const storedOf = (selectors: Selector[]): fc.Arbitrary<unknown> => {
  const swapped = [...selectors].reverse();
  return fc.oneof(
    { weight: 4, arbitrary: fc.constant(undefined) },
    { weight: 1, arbitrary: value },
    { weight: 2, arbitrary: scopeOf(selectors) },
    { weight: 2, arbitrary: scopeOf(swapped) },
    { weight: 1, arbitrary: scopeOf([OLD]) },
    { weight: 1, arbitrary: scopeOf([OLD, ...selectors]) },
    { weight: 1, arbitrary: scopeOf([swapped[0]!, OLD, ...swapped.slice(1)]) },
  );
};

export const world: fc.Arbitrary<World> = fc.oneof(
  fc.constantFrom<By>('where', 'mode').chain((by) => selectorOf(by, 12)).map((one) => [one]),
  fc.tuple(selectorOf('where', 6), selectorOf('mode', 6), fc.boolean()).map(([a, b, swap]) => (swap ? [b, a] : [a, b])),
).chain((selectors) => fc.record({
  selectors: fc.constant(selectors), defaultScope: fc.option(scopeOf(selectors), { nil: undefined }), stored: storedOf(selectors),
}));

/** An option for each selector, some left out. */
const atOf = (w: World): fc.Arbitrary<PrefSelection> =>
  fc.tuple(...allOf(w).map((s) => fc.option(fc.constantFrom(...s.ids, ...s.ids, PREF_ELSE, 'stray'), { nil: undefined, freq: 4 }).map((id) => [s.by, id] as const)))
    .map((pairs) => own(pairs.filter((pair): pair is [By, string] => pair[1] !== undefined)));

export const opOf = (w: World): fc.Arbitrary<Op> => {
  const at = atOf(w);
  const enums = allOf(w).filter((s) => s.by !== 'where');
  return fc.oneof(
    { weight: 4, arbitrary: fc.record({ do: fc.constant('set' as const), at, value, cascade: fc.boolean() }) },
    { weight: 4, arbitrary: fc.record({ do: fc.constant('reset' as const), at, cascade: fc.boolean(), again: fc.boolean() }) },
    ...enums.map((s) => ({ weight: 1, arbitrary: fc.constantFrom(...s.ids.slice(0, s.options)).map((option) => ({ do: 'select' as const, by: s.by, option })) })),
  );
};

const enumLeaf = ({ ids, parents, options }: Selector) => {
  const node = (id: string) => ({ value: id, label: id, ...(parents.has(id) ? { parent: parents.get(id)! } : {}) });
  return { kind: 'enum', name: 'E', description: '', default: ids[0], options: ids.slice(0, options).map(node), groups: ids.slice(options).map(node) };
};
const overridesOf = ({ list }: Selector) => {
  if (!list) return {};
  const proposes = [...list.values()].some((each) => each !== undefined);
  return { overrides: proposes ? own([...list]) : [...list.keys()] };
};

/** A store of one pref, `n`, whose record holds `stored`. */
export function storeOf(w: World, stored: unknown): { store: PrefsStore<PrefGroup>; cache: OwnedRecordCache; close(): void } {
  const [where, mode] = (['where', 'mode'] as const).map((by) => w.selectors.find((s) => s.by === by));
  const schema = {
    name: 'S', ...(where ? { admits: ['where'] } : {}),
    children: {
      ...(mode ? { mode: enumLeaf(mode) } : {}),
      old: enumLeaf(OLD),
      n: {
        kind: 'number', name: 'N', description: '', default: DEFAULT, ...(w.defaultScope ? { defaultScope: w.defaultScope } : {}),
        scopes: w.selectors.map((s) => ({ selector: s.by, ...overridesOf(s) })),
      },
    },
  } as unknown as PrefGroup;
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: stored === undefined ? [] : [['n', stored]] });
  const store = createPrefsStore(schema, cache, undefined, undefined, 0, undefined, where && { where: (id) => where.parents.get(id) }) as PrefsStore<PrefGroup>;
  return { store, cache, close: () => {
    cache.stopWriting();
    void store.close();
  } };
}

export interface Read {
  value: number;
  /** The option that supplied it, for each selector the pref declares and each it is split by on the way. */
  met: Record<string, string>;
  /** The selectors it is split by on the way. */
  split: Set<string>;
  from: PrefOrigin['from'];
}

/** What `held` reads at `at`, and from where. */
export function reference(w: World, held: unknown, at: PrefSelection): Read {
  const met = own(w.selectors.map((s) => [s.by, PREF_ELSE]));
  const split = new Set<string>();
  let from: PrefOrigin['from'] = 'value';
  let v = held;
  while (isScope(v)) {
    const scope: PrefScope = v;
    const { ids, parents, list } = [...w.selectors, OLD].find((s) => s.by === scope.$by)!;
    let found: { value: unknown } | undefined;
    met[scope.$by] = PREF_ELSE;
    split.add(scope.$by);
    // No forest here is deeper than its ids are many, so a walk that long has gone wrong.
    for (let id: string | undefined = at[scope.$by], left = ids.length + 1; id !== undefined && id !== PREF_ELSE && !found && left > 0; id = parents.get(id), left--) {
      if (list && !list.has(id)) continue;
      if (Object.hasOwn(scope.$in, id)) found = { value: scope.$in[id] };
      else if (list?.get(id) !== undefined) [found, from] = [{ value: list.get(id) }, 'proposed'];
      if (found) met[scope.$by] = id;
    }
    if (!found && !Object.hasOwn(scope, PREF_ELSE)) return { value: DEFAULT, met, split, from: 'default' };
    v = found ? found.value : scope[PREF_ELSE];
  }
  return v === undefined ? { value: DEFAULT, met, split, from: 'default' } : { value: v as number, met, split, from };
}

const memberOf = (scope: PrefScope, id: string): unknown =>
  id === PREF_ELSE ? scope[PREF_ELSE] : Object.hasOwn(scope.$in, id) ? scope.$in[id] : undefined;

/** What the schema gives the very option `met` names, following nothing, whichever order it splits by. It gives none to
 *  an option of a selector the pref does not declare. */
export function givenAt(given: unknown, met: PrefSelection, selectors: readonly Selector[]): number | undefined {
  if ((met.old ?? PREF_ELSE) !== PREF_ELSE) return undefined;
  let v = given;
  const unsplit = new Set<string>(selectors.map(({ by }) => by));
  while (isScope(v)) {
    unsplit.delete(v.$by);
    v = memberOf(v, met[v.$by]!);
  }
  // The first write gives each option a list proposes a value for the one it read, which was the shared one.
  const holds = selectors.every(({ by, list }) => !unsplit.has(by) || met[by] === PREF_ELSE || list?.get(met[by]!) !== undefined);
  return holds ? (v as number | undefined) : undefined;
}

/** Whether `held` holds or proposes a value for some option. */
export const holdsAny = (w: World, held: unknown): boolean =>
  isScope(held)
    ? [...(w.selectors.find((s) => s.by === held.$by)?.list?.values() ?? [])].some((value) => value !== undefined)
      || [...Object.values(held.$in), held[PREF_ELSE]].some((member) => holdsAny(w, member))
    : held !== undefined;

/** Whether a store can read `held`: no selector splits it twice on the way to a value. */
export const isReadable = (held: unknown, met: readonly string[] = []): boolean =>
  !isScope(held) || (!met.includes(held.$by) && [...Object.values(held.$in), held[PREF_ELSE]].every((member) => isReadable(member, [...met, held.$by])));

/** Whether `held` is split as a write leaves it: by the pref's own selectors, outermost first, everywhere shared. */
export const isDeclared = (held: unknown, selectors: readonly Selector[]): boolean => {
  const [first, ...rest] = selectors;
  if (!first) return !isScope(held);
  if (!isScope(held) || held.$by !== first.by) return false;
  return Object.values(held.$in).every((member) => !isScope(member) || isDeclared(member, rest))
    && (held[PREF_ELSE] === undefined || isDeclared(held[PREF_ELSE], rest));
};

/** `held` without what it holds at `path`. An option's own split goes with its shared value where it holds no more. */
function without(held: unknown, path: readonly [string, string][]): unknown {
  const [step, ...rest] = path;
  if (!step || !isScope(held)) return undefined;
  const [, id] = step;
  const left = without(memberOf(held, id), rest);
  const emptied = isScope(left) && Object.keys(left.$in).length === 0 && left[PREF_ELSE] === undefined;
  const next = emptied && id !== PREF_ELSE && rest[0]?.[1] === PREF_ELSE ? undefined : left;
  const $in = own(Object.entries(held.$in).flatMap(([key, member]) => (key !== id ? [[key, member] as const] : next === undefined ? [] : [[key, next] as const])));
  const shared = id === PREF_ELSE ? next : held[PREF_ELSE];
  return { $by: held.$by, $in, ...(shared === undefined ? {} : { [PREF_ELSE]: shared }) };
}

/**
 * What the option `full` names reads after a reset there, `named` being the selectors the caller named, or
 * `undefined` where the schema's value for it comes of a split this doesn't follow.
 */
export function readAfterReset(w: World, held: unknown, given: unknown, full: PrefSelection, named: readonly string[]): number | undefined {
  const now = reference(w, held, full);
  const path: [string, string][] = [];
  const unsplit = [...w.selectors];
  let hollow = false;
  let v = held;
  while (isScope(v)) {
    hollow ||= path.length > 0 && Object.keys(v.$in).length === 0 && v[PREF_ELSE] === undefined;
    const { by, list } = [...w.selectors, OLD].find((s) => s.by === (v as PrefScope).$by)!;
    const id = by === 'old' ? now.met.old! : full[by]!;
    if (id !== PREF_ELSE && list && !list.has(id)) return now.value;
    path.push([by, id]);
    if (by !== 'old') unsplit.splice(unsplit.findIndex((s) => s.by === by), 1);
    v = memberOf(v, id);
  }
  const isOwn = path.length > 0 && path.at(-1)![1] !== PREF_ELSE;
  const finer = unsplit.filter(({ by }) => full[by] !== PREF_ELSE && (!path.some(([, id]) => id !== PREF_ELSE) || named.includes(by)));
  const gives = givenAt(given, { ...full, ...own(path), old: own(path).old ?? PREF_ELSE }, w.selectors);
  if (finer.length > 0) {
    // A split that holds nothing goes with any reset that reaches it, and its option follows again.
    if (hollow) return undefined;
    // The value here stands for more options than the one named, so all it can do is hold that one apart.
    if (isOwn && v === undefined) return w.defaultScope ? undefined : now.value;
    if (w.defaultScope && finer.length > 1) return undefined;
    // Split by the first, and that option's value only by those named.
    const splits = finer.filter(({ by }, i) => i === 0 || named.includes(by));
    // Passed over: an option a closed list leaves out, and what only the current option of a selector not named holds.
    if (splits.some(({ by, list }) => list && !list.has(full[by]!))) return now.value;
    const passed = [...path.map(([by]) => by), ...unsplit.slice(0, unsplit.indexOf(splits[0]!)).map(({ by }) => by), ...splits.map(({ by }) => by)];
    if (!passed.some((by) => named.includes(by))) return now.value;
    // What the schema gives there may be split in turn, by a selector at its shared value.
    if (w.defaultScope && gives === undefined && unsplit.length > splits.length) return undefined;
    // Each option on the way has the value to itself only where a list proposes one for it.
    const proposed = splits.map(({ by, list }) => list?.get(full[by]!));
    return gives ?? (v === undefined || proposed.includes(undefined) ? now.value : proposed.at(-1));
  }
  if (path.some(([, id]) => id !== PREF_ELSE) && !path.some(([by]) => named.includes(by))) return now.value;
  if (w.defaultScope && isOwn && unsplit.length > 0) return undefined;
  if (gives !== undefined) return gives;
  if (w.defaultScope && !isOwn && path.some(([, id]) => id !== PREF_ELSE)) return undefined;
  return reference(w, without(held, path), full).value;
}
