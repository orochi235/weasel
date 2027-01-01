/**
 * Random stores of one to four layers for `store.layers.pbt.test.ts`, and a reading of them that asks each layer in turn.
 * It shares no code with the store. Test-only: nothing in the package imports it.
 */
import * as fc from 'fast-check';
import { createMemoryAdapter, createRecordCache, type OwnedRecordCache } from '@weasel-js/storage';
import { type PrefGroup, type PrefScope, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import { LOCKS_RECORD } from './layers';
import { autoRecord, emptyRecord } from './stamp';
import { createPrefsStore, type PrefsStore } from './store';

export const DEFAULT = 99;
const NAMES = ['a', 'b', 'constructor', '__proto__', 'c'];

/** `where` is named by the app, `mode` is an enum with groups, and `old` an enum the pref no longer declares. */
export interface Selector {
  by: string;
  ids: string[];
  parents: Map<string, string>;
  /** The options a closed list names, with the value it proposes for each, or `undefined` for none. */
  list: Map<string, unknown> | undefined;
  /** How many of `ids` an enum may be set to; the rest are its groups. */
  options: number;
}
export type Records = Record<string, unknown>;
export interface TestLayer {
  name: string;
  readOnly: boolean;
  canLock: boolean;
  records: Records;
}
/** A schema of `g.n`, a number split by `selectors`; `g.m`, one that isn't split; and the enums among the selectors. */
export interface World {
  selectors: Selector[];
  defaultScope: PrefScope | undefined;
  clearable: boolean;
  /** Whether `g.n` and `g.m` default to nothing, rather than to {@link DEFAULT}. */
  noDefault: boolean;
  auto: { on?: boolean; value?: unknown } | undefined;
  /** What `g.n` lists as its `layers`. */
  holders: string[] | undefined;
  layers: TestLayer[];
  writes: string | undefined;
}

export const own = <T>(entries: Iterable<readonly [string, T]>): Record<string, T> => Object.fromEntries(entries);
export const isScope = (v: unknown): v is PrefScope => typeof v === 'object' && v !== null && '$by' in v;
const OLD: Selector = { by: 'old', ids: ['x', 'y'], parents: new Map([['y', 'x']]), list: undefined, options: 2 };
export const selectorsOf = (w: World): Selector[] => [...w.selectors, OLD];
const value = fc.oneof({ weight: 1, arbitrary: fc.nat(2) }, { weight: 3, arbitrary: fc.integer({ min: 3, max: 90 }) });

/** A scope by the first of `selectors`, split further by those after it. */
const scopeOf = ([first, ...rest]: readonly Selector[], leaf: fc.Arbitrary<unknown> = value): fc.Arbitrary<PrefScope> => {
  const member = rest.length ? fc.oneof(leaf, scopeOf(rest, leaf)) : leaf;
  return fc.tuple(fc.subarray(first!.ids).chain((ids) => fc.tuple(...ids.map((id) => fc.tuple(fc.constant(id), member)))), fc.option(member, { nil: undefined, freq: 2 }))
    .map(([members, shared]) => ({ $by: first!.by, $in: own(members as [string, unknown][]), ...(shared === undefined ? {} : { [PREF_ELSE]: shared }) }));
};

const selectorOf = (by: string): fc.Arbitrary<Selector> =>
  fc.array(fc.nat(), { minLength: 1, maxLength: 4, size: 'max' }).chain((picks) => {
    const ids = NAMES.slice(0, picks.length);
    const parents = new Map<string, string>();
    picks.forEach((pick, i) => { if (pick % (i + 1) !== i) parents.set(ids[i]!, ids[pick % (i + 1)]!); });
    return fc.record({
      list: fc.oneof(
        { weight: 3, arbitrary: fc.constant(undefined) },
        { weight: 1, arbitrary: fc.subarray(ids).map((names) => new Map<string, unknown>(names.map((id) => [id, undefined]))) },
        { weight: 2, arbitrary: fc.subarray(ids, { minLength: 1 }).chain((names) => fc.tuple(...names.map((id) => fc.tuple(fc.constant(id), value)))).map((pairs) => new Map<string, unknown>(pairs)) },
      ),
      options: fc.integer({ min: 1, max: ids.length }),
    }).map(({ list, options }) => ({ by, ids, parents, list, options }));
  });

/** What a record of `g.n` may hold, in any shape a layer is found in. */
const storedOf = (selectors: Selector[], clearable: boolean): fc.Arbitrary<unknown> => {
  const leaf = fc.oneof({ weight: 8, arbitrary: value }, { weight: 1, arbitrary: fc.constantFrom<unknown>(...(clearable ? [null, 'x', 'x'] : ['x'])) });
  const swapped = [...selectors].reverse();
  return fc.oneof(
    { weight: 4, arbitrary: fc.constant(undefined) },
    { weight: 2, arbitrary: leaf },
    { weight: 6, arbitrary: scopeOf(selectors, leaf) },
    { weight: 1, arbitrary: scopeOf(swapped, leaf) },
    { weight: 1, arbitrary: scopeOf([OLD, ...selectors], leaf) },
    { weight: 1, arbitrary: scopeOf([swapped[0]!, OLD, ...swapped.slice(1)], leaf) },
    { weight: 1, arbitrary: scopeOf([selectors[0]!, selectors[0]!], leaf) },
    { weight: 3, arbitrary: fc.constantFrom<unknown>(autoRecord(0), autoRecord(0), emptyRecord(0)) },
  );
};

export const PATHS = ['g.n', 'g.m', 'mode', 'old'];
const lockable = fc.constantFrom('g.n', 'g.n', 'g', 'g.m', 'mode', '');
const layerOf = (w: Pick<World, 'selectors' | 'clearable'>, name: string): fc.Arbitrary<TestLayer> => {
  const mode = w.selectors.find(({ by }) => by === 'mode');
  return fc.record({
    name: fc.constant(name), readOnly: fc.nat(5).map((n) => n === 0), canLock: fc.boolean(),
    records: fc.record({
      'g.n': storedOf(w.selectors, w.clearable), 'g.m': fc.option(value, { nil: undefined, freq: 2 }),
      mode: mode ? fc.option(fc.constantFrom(...mode.ids.slice(0, mode.options), 'gone'), { nil: undefined, freq: 2 }) : fc.constant(undefined),
      [LOCKS_RECORD]: fc.option(fc.array(lockable, { maxLength: 2 }), { nil: undefined, freq: 2 }),
    }).map((records) => own(Object.entries(records).filter(([, record]) => record !== undefined))),
  });
};

const selectorSets: fc.Arbitrary<Selector[]> = fc.oneof(
  { weight: 1, arbitrary: selectorOf('where').map((one) => [one]) },
  { weight: 3, arbitrary: fc.tuple(selectorOf('where'), selectorOf('mode'), fc.boolean()).map(([a, b, swap]) => (swap ? [b, a] : [a, b])) },
);

export const world: fc.Arbitrary<World> = fc.tuple(selectorSets, fc.boolean(), fc.integer({ min: 1, max: 4 })).chain(([selectors, clearable, count]) =>
  fc.record({
    selectors: fc.constant(selectors), clearable: fc.constant(clearable), noDefault: fc.boolean(),
    defaultScope: fc.option(scopeOf(selectors), { nil: undefined, freq: 2 }),
    auto: fc.option(fc.record({ on: fc.boolean(), value: fc.oneof({ weight: 1, arbitrary: value }, { weight: 3, arbitrary: scopeOf(selectors) }) }, { requiredKeys: [] }), { nil: undefined, freq: 2 }),
    holders: fc.option(fc.shuffledSubarray(['l0', 'l1', 'l2', 'l3', 'elsewhere'], { minLength: 1 }), { nil: undefined, freq: 2 }),
    layers: fc.tuple(...Array.from({ length: count }, (_, i) => layerOf({ selectors, clearable }, `l${i}`))),
    pick: fc.nat(),
  }).map(({ pick, holders, layers, ...rest }) => {
    const open = layers.filter(({ readOnly }) => !readOnly);
    // A store with one layer is compared with one over a bare cache, which any leaf may be held in.
    return { ...rest, layers, holders: count === 1 ? undefined : holders, writes: open.length === 0 ? undefined : open[pick % open.length]!.name };
  }));

export type Op = { layer: string | undefined } & (
  | { do: 'set'; path: string; at: PrefSelection | undefined; value: unknown; cascade: boolean }
  | { do: 'reset'; path: string | undefined; at: PrefSelection | undefined; cascade: boolean }
  | { do: 'auto'; next: boolean }
  | { do: 'lock' | 'unlock'; paths: string[] });

export const opOf = (w: World): fc.Arbitrary<Op> => {
  const layer = fc.oneof({ weight: 5, arbitrary: fc.constant(undefined) }, { weight: 8, arbitrary: fc.constantFrom(...w.layers.map(({ name }) => name)) }, { weight: 1, arbitrary: fc.constant('nope') });
  const at = fc.oneof({ weight: 1, arbitrary: fc.constant(undefined) }, { weight: 6, arbitrary: fc.tuple(...selectorsOf(w).map((s) =>
    fc.option(fc.constantFrom(...s.ids, ...s.ids, PREF_ELSE, 'stray'), { nil: undefined, freq: s.by === 'old' ? 2 : 4 }).map((id) => [s.by, id] as const)))
    .map((pairs) => own(pairs.filter((pair): pair is [string, string] => pair[1] !== undefined))) });
  const enums = selectorsOf(w).filter(({ by }) => by !== 'where');
  const set = (path: fc.Arbitrary<string>, held: fc.Arbitrary<unknown>, where: fc.Arbitrary<PrefSelection | undefined>) =>
    fc.record({ do: fc.constant('set' as const), path, at: where, value: held, cascade: fc.boolean(), layer });
  return fc.oneof(
    { weight: 8, arbitrary: set(fc.constant('g.n'), value, at) },
    { weight: 3, arbitrary: set(fc.constant('g.n'), fc.constant(undefined), at) },
    // An option given a split that holds nothing is written as holding none.
    { weight: 1, arbitrary: set(fc.constant('g.n'), scopeOf(w.selectors).filter((scope) => membersOf(scope).every(holdsAnything)), at) },
    { weight: 1, arbitrary: set(fc.constant('g.m'), fc.oneof(value, fc.constant(undefined)), fc.constant(undefined)) },
    ...enums.map((s) => ({ weight: 1, arbitrary: set(fc.constant(s.by), fc.constantFrom(...s.ids.slice(0, s.options)), fc.constant(undefined)) })),
    { weight: 8, arbitrary: fc.record({ do: fc.constant('reset' as const), path: fc.constantFrom('g.n', 'g.n', 'g.n', 'g', 'mode', 'g.m', undefined), at, cascade: fc.boolean(), layer }) },
    { weight: 6, arbitrary: fc.record({ do: fc.constant('auto' as const), next: fc.constantFrom(true, false, false), layer }) },
    { weight: 4, arbitrary: fc.record({ do: fc.constantFrom('lock' as const, 'unlock' as const), paths: fc.array(lockable, { minLength: 1, maxLength: 2 }), layer }) },
  );
};

/** Does `op` to `store`. */
export function apply(store: PrefsStore<PrefGroup>, op: Op): void {
  if (op.do === 'set') store.set(op.path as never, op.value as never, { at: op.at, cascade: op.cascade, layer: op.layer });
  else if (op.do === 'reset') store.reset(op.path, { at: op.at, cascade: op.cascade, layer: op.layer });
  else if (op.do === 'auto') store.setAuto('g.n' as never, op.next, { layer: op.layer });
  else if (op.layer !== undefined) store[op.do](op.paths, { layer: op.layer });
}

const enumLeaf = ({ ids, parents, options }: Selector) => {
  const node = (id: string) => ({ value: id, label: id, ...(parents.has(id) ? { parent: parents.get(id)! } : {}) });
  return { kind: 'enum', name: 'E', description: '', default: ids[0], options: ids.slice(0, options).map(node), groups: ids.slice(options).map(node) };
};
const overridesOf = ({ list }: Selector) => {
  if (!list) return {};
  const proposes = [...list.values()].some((each) => each !== undefined);
  return { overrides: proposes ? own([...list]) : [...list.keys()] };
};

export const defaultOf = (w: World): number | undefined => (w.noDefault ? undefined : DEFAULT);

/** A store of `w`, over `bare` alone where given. */
export function storeOf(w: World, bare?: OwnedRecordCache): { store: PrefsStore<PrefGroup>; caches: OwnedRecordCache[]; close(): void } {
  const where = w.selectors.find(({ by }) => by === 'where');
  const mode = w.selectors.find(({ by }) => by === 'mode');
  const n = {
    kind: 'number', name: 'N', description: '', default: defaultOf(w), clearable: w.clearable, ...(w.auto ? { auto: w.auto } : {}),
    ...(w.holders ? { layers: w.holders } : {}), ...(w.defaultScope ? { defaultScope: w.defaultScope } : {}),
    scopes: w.selectors.map((s) => ({ selector: s.by, ...overridesOf(s) })),
  };
  const schema = {
    name: 'S', ...(where ? { admits: ['where'] } : {}),
    children: {
      ...(mode ? { mode: enumLeaf(mode) } : {}), old: enumLeaf(OLD),
      g: { name: 'G', children: { n, m: { kind: 'number', name: 'M', description: '', default: defaultOf(w), clearable: w.clearable } } },
    },
  } as unknown as PrefGroup;
  const caches = bare ? [bare] : w.layers.map(({ records }) => createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: Object.entries(records) }));
  const given = bare ?? { layers: w.layers.map(({ name, readOnly, canLock }, i) => ({ name, readOnly, canLock, cache: caches[i]! })), ...(w.writes ? { writes: w.writes } : {}) };
  const store = createPrefsStore(schema, given, undefined, undefined, 0, undefined, where && { where: (id) => where.parents.get(id) }) as PrefsStore<PrefGroup>;
  return { store, caches, close: () => {
    for (const cache of caches) cache.stopWriting();
    void store.close();
  } };
}

/* ---- The reference ---- */

export const NONE = Symbol('none');
const isMark = (record: unknown, mark: string): boolean => typeof record === 'object' && record !== null && Object.hasOwn(record, mark);
export const unstamped = (record: unknown): unknown => (isMark(record, '$at') && isMark(record, 'value') ? (record as { value: unknown }).value : record);
const canAuto = (w: World): boolean => w.auto !== undefined;

/** Whether `g.n`, or one option of it, can be held empty. */
export const canBeEmpty = (w: World): boolean => w.clearable || w.noDefault;
const fits = (w: World, v: unknown): boolean => typeof v === 'number' || (canBeEmpty(w) && v === null);
const membersOf = (scope: PrefScope): unknown[] => [...Object.values(scope.$in), ...(Object.hasOwn(scope, PREF_ELSE) ? [scope[PREF_ELSE]] : [])];
const isListed = (s: Selector, id: string): boolean => !s.list || s.list.has(id);
const selectorIn = (w: World, by: string): Selector | undefined => selectorsOf(w).find((s) => s.by === by);
const canHold = (w: World, by: string, id: string): boolean => {
  const s = selectorIn(w, by)!;
  return isListed(s, id) && (by === 'where' || s.ids.includes(id));
};
const holdsAnything = (v: unknown): boolean => (isScope(v) ? membersOf(v).some(holdsAnything) : true);
/** Whether `v` is split by selectors the schema has, none twice on the way to a value an option can hold. */
export const isReadable = (w: World, v: unknown, met: readonly string[] = []): boolean =>
  !isScope(v) || (selectorIn(w, v.$by) !== undefined && !met.includes(v.$by)
    && [...Object.entries(v.$in).filter(([id]) => canHold(w, v.$by, id)).map(([, member]) => member), v[PREF_ELSE]].every((each) => isReadable(w, each, [...met, v.$by])));

/** `v` without what a layer reads as not there; `NONE` where that is all of it. */
function pruned(w: World, v: unknown): unknown {
  if (!isScope(v)) return fits(w, v) ? v : NONE;
  const $in = own(Object.entries(v.$in).filter(([id]) => canHold(w, v.$by, id)).map(([id, member]) => [id, pruned(w, member)] as const).filter(([, member]) => member !== NONE));
  const rest = Object.hasOwn(v, PREF_ELSE) ? pruned(w, v[PREF_ELSE]) : NONE;
  const left = { $by: v.$by, $in, ...(rest === NONE ? {} : { [PREF_ELSE]: rest }) };
  return holdsAnything(left) || !holdsAnything(v) ? left : NONE;
}

/** What a layer holds for `g.n`: a mark, `NONE`, or a value with what does not fit left out. */
export function heldBy(w: World, record: unknown): 'auto' | 'empty' | typeof NONE | { value: unknown } {
  if (record === undefined) return NONE;
  if (isMark(record, '$auto')) return canAuto(w) ? 'auto' : NONE;
  if (isMark(record, '$empty')) return canBeEmpty(w) ? 'empty' : NONE;
  const v = unstamped(record);
  if (!isReadable(w, v)) return NONE;
  const left = pruned(w, v);
  return left === NONE || !holdsAnything(left) ? NONE : { value: left };
}

/** Where `v` holds a split inside another that has no value a layer reads. */
export function emptySplitsIn(w: World, v: unknown, path = ''): string[] {
  if (!isScope(v)) return [];
  const left = pruned(w, v);
  if (path !== '' && (left === NONE || !holdsAnything(left))) return [path];
  return [...Object.entries(v.$in), [PREF_ELSE, v[PREF_ELSE]] as const].flatMap(([id, member]) => emptySplitsIn(w, member, `${path}/${v.$by} ${id}`));
}

/** Whether `v` holds something for an option its selector's list leaves out. */
export const holdsUnlisted = (w: World, v: unknown): boolean => isScope(v)
  && (Object.keys(v.$in).some((id) => !isListed(selectorIn(w, v.$by)!, id)) || membersOf(v).some((member) => holdsUnlisted(w, member)));

export function chainOf(s: Selector, id: string): string[] {
  const out: string[] = [];
  for (let each: string | undefined = id; each !== undefined; each = s.parents.get(each)) out.push(each);
  return out;
}

/** Where a walk ended: what it read, `NONE` for nothing, and the option taken of each selector on the way. */
export interface Walk {
  value: unknown;
  place: readonly (readonly [string, string])[];
  /** The selectors the schema met on its way to each option that stopped a layer's walk, with the options it took. */
  because: readonly (readonly [string, string])[];
}

/** Walks `v` at `at`. Given no `schema`, it is the schema's own walk, which takes what a list proposes; a layer stops there, and at each option the walk of
 *  the `schema` took. */
export function walk(w: World, v: unknown, at: PrefSelection, schema: Walk | undefined): Walk {
  const place: [string, string][] = [];
  const because: (readonly [string, string])[] = [];
  while (isScope(v)) {
    const scope: PrefScope = v;
    const s = selectorIn(w, scope.$by)!;
    const asked = at[s.by];
    let next: unknown = Object.hasOwn(scope, PREF_ELSE) ? scope[PREF_ELSE] : NONE;
    let taken = PREF_ELSE as string;
    for (const id of asked === undefined || asked === PREF_ELSE ? [] : chainOf(s, asked)) {
      if (!canHold(w, s.by, id)) continue;
      const proposed = s.list?.get(id);
      const isStop = schema !== undefined && (proposed !== undefined || schema.place.some(([by, option]) => by === s.by && option === id));
      if (Object.hasOwn(scope.$in, id)) next = scope.$in[id];
      else if (isStop) {
        next = NONE;
        because.push(...schema.place.slice(0, schema.place.findIndex(([by, option]) => by === s.by && option === id) + 1));
      }
      else if (proposed !== undefined) next = proposed;
      else continue;
      taken = id;
      break;
    }
    place.push([s.by, taken]);
    v = next;
  }
  return { value: v, place, because };
}

/** `v`, which the schema gives, without the options that can hold nothing. */
const given = (w: World, v: unknown): unknown => (!isScope(v) ? v : {
  $by: v.$by, $in: own(Object.entries(v.$in).filter(([id]) => canHold(w, v.$by, id)).map(([id, member]) => [id, given(w, member)] as const)),
  ...(Object.hasOwn(v, PREF_ELSE) ? { [PREF_ELSE]: given(w, v[PREF_ELSE]) } : {}),
});
/** What the schema splits `g.n` into with nothing stored. */
export function schemaScope(w: World): unknown {
  if (w.defaultScope) return given(w, w.defaultScope);
  return [...w.selectors].reverse().reduce<unknown>((inner, { by }) => ({ $by: by, $in: {}, ...(inner === undefined ? {} : { [PREF_ELSE]: inner }) }), undefined);
}

/** The records of every layer now, nearest first. */
export type Now = Records[];
export const locksOf = (w: World, now: Now, i: number): string[] => {
  const held = unstamped(now[i]![LOCKS_RECORD]);
  return w.layers[i]!.canLock && Array.isArray(held) ? held : [];
};
export const mayHold = (w: World, path: string, name: string): boolean => path !== 'g.n' || !w.holders || w.holders.includes(name);
/** The farthest layer locking the leaf, or -1. */
export const lockerOf = (w: World, now: Now, path: string): number =>
  w.layers.reduce((far, { name }, i) => (mayHold(w, path, name) && locksOf(w, now, i).some((lock) => lock === '' || lock === path || path.startsWith(`${lock}.`)) ? i : far), -1);

const asked = (w: World, now: Now, path: string, from: number): number[] =>
  w.layers.map((_, i) => i).filter((i) => i >= Math.max(from, lockerOf(w, now, path)) && mayHold(w, path, w.layers[i]!.name));

/** What an enum selector is set to, read from the layer at `from` on. */
export function optionOf(w: World, now: Now, by: string, from = 0): string {
  const { ids, options } = selectorIn(w, by)!;
  const held = asked(w, now, by, from).map((i) => unstamped(now[i]![by])).find((v) => ids.slice(0, options).includes(v as string));
  return (held as string | undefined) ?? ids[0]!;
}
/** The option every selector is read at. */
export const selected = (w: World, now: Now, at: PrefSelection = {}): PrefSelection => own(selectorsOf(w).map(({ by, ids }): [string, string] => {
  const named = at[by];
  if (by === 'where') return [by, named ?? PREF_ELSE];
  return [by, named !== undefined && (named === PREF_ELSE || ids.includes(named)) ? named : optionOf(w, now, by)];
}));

export interface Reading {
  value: unknown;
  isAuto: boolean;
  /** The index of the layer that answered, or marks the leaf auto. */
  layer: number | undefined;
}
/** What `g.n` reads from the layer at `from` on. */
export function readingOf(w: World, now: Now, at: PrefSelection, from = 0): Reading {
  const held = asked(w, now, 'g.n', from).map((i) => ({ i, held: heldBy(w, now[i]!['g.n']) })).filter((each) => each.held !== NONE);
  const nearest = held[0];
  const read = (v: unknown): unknown => (v === NONE ? defaultOf(w) : v === null ? undefined : v);
  if (nearest ? nearest.held === 'auto' : w.auto?.on) {
    const value = w.auto!.value === undefined ? NONE : walk(w, given(w, w.auto!.value), at, undefined).value;
    return { value: value === NONE ? undefined : read(value), isAuto: true, layer: nearest?.i };
  }
  const schema = walk(w, schemaScope(w), at, undefined);
  for (const each of held) {
    if (each.held === 'auto') continue;
    if (each.held === 'empty') return { value: undefined, isAuto: false, layer: each.i };
    const { value: answer } = walk(w, (each.held as { value: unknown }).value, at, schema);
    if (answer !== NONE) return { value: read(answer), isAuto: false, layer: each.i };
  }
  return { value: read(schema.value), isAuto: false, layer: undefined };
}

/** The layer a write goes to, by its index, or why it is refused. */
export function targetOf(w: World, now: Now, path: string, layer: string | undefined): { index: number; why?: string; by?: string } {
  const at = (name: string | undefined): number => w.layers.findIndex((each) => each.name === name);
  const listed = path === 'g.n' ? w.holders?.find((name) => at(name) >= 0 && !w.layers[at(name)]!.readOnly) : undefined;
  const index = at(layer ?? listed ?? w.writes);
  if (index < 0) return { index, why: layer === undefined ? 'readOnly' : 'layer' };
  if (!mayHold(w, path, w.layers[index]!.name)) return { index, why: 'layer' };
  if (w.layers[index]!.readOnly) return { index, why: 'readOnly' };
  const locker = lockerOf(w, now, path);
  return locker < 0 || locker === index ? { index } : { index, why: 'locked', by: w.layers[locker]!.name };
}
