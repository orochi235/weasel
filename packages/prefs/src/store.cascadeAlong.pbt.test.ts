/**
 * Property test of a reset that cascades along some of the selectors it names, over the random stores of
 * `store.layers.fixture.ts`. What every option then reads of the layer it goes to is compared with a walk that leaves out
 * each value the reset reaches: one at the very option named, of every selector left out of the list, and at that option or
 * one below it, of every selector in it.
 */
import * as fc from 'fast-check';
import { afterEach, expect, it, vi } from 'vitest';
import { type PrefScope, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import {
  chainOf, defaultOf, emptySplitsIn, heldBy, isScope, NONE, type Now, own, schemaScope, selectorsOf, storeOf, targetOf, unstamped, walk, type World, world,
} from './store.layers.fixture';

const t = tally();
type Place = Readonly<Record<string, string>>;
interface Along { at: PrefSelection; cascade: string[]; layer: string | undefined }
/** A reset, and other options to read at once it is made. */
type Asked = Along & { readAt: PrefSelection };

/** Every combination of the options of the selectors `g.n` declares. */
const gridOf = (w: World): PrefSelection[] => w.selectors.reduce<PrefSelection[]>((all, s) => all.flatMap((at) => [...s.ids, PREF_ELSE].map((id) => ({ ...at, [s.by]: id }))), [{ old: 'x' }]);
const chainIn = (w: World, by: string, id: string): string[] => (id === PREF_ELSE ? [] : chainOf(selectorsOf(w).find((s) => s.by === by)!, id));

/** Whether the reset reaches the value held at the options `place` names. */
const reachOf = (w: World, { at: top, cascade }: Along) => (place: Place): boolean => w.selectors.every(({ by }) =>
  place[by] === top[by] || (cascade.includes(by) && (top[by] === PREF_ELSE || chainIn(w, by, place[by]!).includes(top[by]!))));

/** Reads what a layer held for `g.n`, `alone` in its store or not, less what the reset reaches. */
function leftReader(w: World, along: Along, alone: boolean) {
  const { at: top, cascade } = along;
  const isReached = reachOf(w, along);
  const proposalOf = (by: string, id: string): unknown => w.selectors.find((s) => s.by === by)!.list?.get(id);
  /** Whether a store of one layer keeps a split by `by` at `place` that is left holding nothing. At the options named it does
   *  where an option of `by` is named too, whose others go on reading what they did. Below them it does only where a list
   *  proposes a value for one out of reach. */
  const isKeptEmpty = (by: string, place: Place): boolean => {
    if (Object.entries(place).every(([met, id]) => top[met] === id)) return top[by] !== PREF_ELSE;
    return (top[by] !== PREF_ELSE || !cascade.includes(by)) && w.selectors.some((s) => s.by === by && [...(s.list?.values() ?? [])].some((proposed) => proposed !== undefined));
  };
  const isGivenAt = (by: string, id: string, at: PrefSelection): boolean => proposalOf(by, id) !== undefined
    || (!alone && walk(w, schemaScope(w), at, undefined).place.some(([met, option]) => met === by && option === id));
  /** `v`, with a value no selector splits split by the next one: each option the schema gives a value keeps the one it read. */
  const splitOf = (v: unknown, place: Place): PrefScope | undefined => {
    if (isScope(v)) return v;
    const next = w.selectors.find(({ by }) => place[by] === undefined);
    const here = gridOf(w).filter((at) => Object.entries(place).every(([by, id]) => at[by] === id));
    return next && { $by: next.by, $in: own(next.ids.filter((id) => here.some((at) => isGivenAt(next.by, id, at))).map((id) => [id, v] as const)), [PREF_ELSE]: v };
  };
  const remains = (v: unknown, place: Place): boolean => {
    const split = splitOf(v, place);
    if (!split) return !isReached(place);
    if (alone && isScope(v) && isKeptEmpty(v.$by, place)) return true;
    return Object.entries(split.$in).some(([id, member]) => remains(member, { ...place, [split.$by]: id })) || (Object.hasOwn(split, PREF_ELSE) && remains(split[PREF_ELSE], { ...place, [split.$by]: PREF_ELSE }));
  };
  const read = (v: unknown, at: PrefSelection, place: Place = {}): unknown => {
    const split = splitOf(v, place);
    if (!split) return isReached(place) ? NONE : v;
    const by = split.$by;
    for (const id of chainIn(w, by, at[by]!)) {
      if (Object.hasOwn(split.$in, id) && remains(split.$in[id], { ...place, [by]: id })) return read(split.$in[id], at, { ...place, [by]: id });
      if (isGivenAt(by, id, at)) return alone ? proposalOf(by, id) : NONE;
    }
    return Object.hasOwn(split, PREF_ELSE) ? read(split[PREF_ELSE], at, { ...place, [by]: PREF_ELSE }) : NONE;
  };
  return read;
}

/** Whether `v` is split by the selector no longer declared. Once its current option holds nothing, another is read there, and
 *  a second reset has that to take. */
const isByOld = (v: unknown): boolean => JSON.stringify(v ?? null).includes('"$by":"old"');
/** Whether the reference reads `v` as a store does: split by the selectors `g.n` declares, with no empty split. */
const isPlainly = (w: World, v: unknown): boolean => !isByOld(v) && emptySplitsIn(w, v).length === 0;

function check(w: World, { readAt, ...asked }: Asked): void {
  const { store, caches, close } = storeOf(w);
  try {
    const nowIn = (): Now => caches.map((cache) => own(cache.entries()));
    const before = nowIn();
    const { index, why } = targetOf(w, before, 'g.n', asked.layer);
    const wasAtReset = store.isAtReset('g.n', asked);
    const expected = store.resetReading('g.n', asked);
    const elsewhere = store.resetReading('g.n', { ...asked, readAt });
    store.reset('g.n', asked);
    const after = nowIn();
    const say = JSON.stringify({ asked, before, after });
    expect({ value: store.get('g.n', asked), origin: store.origin('g.n', asked) }, say).toEqual(expected);
    const there = { at: readAt, layer: asked.layer };
    expect({ value: store.get('g.n', there), origin: store.origin('g.n', there) }, `${say} ${JSON.stringify(readAt)}`).toEqual(elsewhere);
    expect(isByOld(before[index]?.['g.n']) || store.isAtReset('g.n', asked), say).toBe(true);
    before.forEach((records, i) => { if (i !== index || why !== undefined) expect(after[i], say).toEqual(records); });
    if (why !== undefined) return;
    const [was, is] = [before, after].map((now) => heldBy(w, now[index]!['g.n']));
    expect(wasAtReset, say).toBe(JSON.stringify(was) === JSON.stringify(is) && typeof was === typeof is);
    if (typeof was !== 'object' || !isPlainly(w, was.value)) return;
    const read = leftReader(w, asked, false);
    for (const at of gridOf(w)) {
      const reads = typeof is === 'object' ? walk(w, is.value, at, walk(w, schemaScope(w), at, undefined)).value : NONE;
      expect(String(reads), `${JSON.stringify(at)} ${say}`).toBe(String(read(was.value, at)));
    }
    t.count(wasAtReset ? 'nothing to reset' : 'reset in a layer');
  } finally {
    close();
  }
}

/** The same of a store of one layer, whose schema gives nothing back but what a list proposes. */
function checkAlone(w: World, { readAt, ...asked }: Asked): void {
  const { store, caches, close } = storeOf(w);
  try {
    const stored = unstamped(own(caches[0]!.entries())['g.n']);
    const held = heldBy(w, stored);
    const isPinned = !store.isAuto('g.n');
    const wasAtReset = store.isAtReset('g.n', asked);
    const expected = store.resetReading('g.n', asked);
    const elsewhere = store.resetReading('g.n', { ...asked, readAt });
    store.reset('g.n', asked);
    const say = JSON.stringify({ asked, stored });
    expect({ value: store.get('g.n', asked), origin: store.origin('g.n', asked) }, say).toEqual(expected);
    const there = { at: readAt, layer: asked.layer };
    expect({ value: store.get('g.n', there), origin: store.origin('g.n', there) }, `${say} ${JSON.stringify(readAt)}`).toEqual(elsewhere);
    expect(isByOld(stored) || store.isAtReset('g.n', asked), say).toBe(true);
    if (!isPinned || typeof held !== 'object' || /"x"|null/.test(JSON.stringify(stored)) || !isPlainly(w, stored)) return;
    const read = leftReader(w, asked, true);
    for (const at of gridOf(w)) {
      const reads = read(held.value, at);
      expect(store.get('g.n', { at }), `${JSON.stringify(at)} ${say}`).toBe(reads === NONE ? defaultOf(w) : reads);
    }
    t.count(wasAtReset ? 'nothing to reset alone' : 'reset alone');
  } finally {
    close();
  }
}

/** In a store of one layer, an option that doesn't follow the one named reads what it did, unless the reset takes the value that
 *  supplies it. */
function checkOthers(w: World, asked: Asked): void {
  const { store, caches, close } = storeOf(w);
  try {
    const stored = unstamped(own(caches[0]!.entries())['g.n']);
    if (isByOld(stored) || store.isAuto('g.n')) return;
    const isReached = reachOf(w, asked);
    const follows = reachOf(w, { ...asked, cascade: w.selectors.map(({ by }) => by) });
    const others = gridOf(w).filter((at) => !follows(at as Place) && !isReached(store.origin('g.n', { at }).at as Place));
    const before = others.map((at) => store.get('g.n', { at }));
    store.reset('g.n', { at: asked.at, cascade: asked.cascade });
    others.forEach((at, i) => expect(store.get('g.n', { at }), JSON.stringify({ at, asked, stored, given: w.defaultScope })).toBe(before[i]));
    if (others.length > 0) t.count(w.defaultScope ? 'others, with defaultScope' : 'others');
  } finally {
    close();
  }
}

afterEach(() => vi.restoreAllMocks());

it('a reset cascading along some selectors takes what the walk leaves out, and no more', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const asked = (w: World): fc.Arbitrary<Asked> => fc.record({
    readAt: fc.constantFrom(...gridOf(w)),
    at: fc.tuple(...w.selectors.map((s) => fc.constantFrom(...s.ids, PREF_ELSE, PREF_ELSE).map((id) => [s.by, id] as const))).map((pairs) => own<string>(pairs)),
    cascade: fc.subarray(w.selectors.map(({ by }) => by), { minLength: 1 }),
    layer: fc.constantFrom(undefined, ...w.layers.map(({ name }) => name)),
  });
  await fc.assert(fc.property(world.chain((w) => fc.tuple(fc.constant(w), asked(w))), ([w, along]) => {
    if (w.layers.length > 1) check(w, along);
    else if (!w.layers[0]!.readOnly) {
      checkAlone({ ...w, defaultScope: undefined }, along);
      checkOthers(w, along);
    }
  }), runs(1500));
  for (const what of ['reset in a layer', 'nothing to reset', 'reset alone', 'nothing to reset alone', 'others', 'others, with defaultScope']) t.atLeast(what, 30);
}, timeoutFor(1500, 60));
