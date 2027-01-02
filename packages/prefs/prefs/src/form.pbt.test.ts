/**
 * Property test of what `usePrefsState` binds a form to, over the random stores of `store.layers.fixture.ts`: an edit is read
 * back unless its row is held, a reset leaves what the row said it would, and neither touches another option or layer.
 */
import * as fc from 'fast-check';
import { afterEach, expect, it, vi } from 'vitest';
import { type PrefGroup, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import type { OwnedRecordCache } from '@weasel-js/storage';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { type PrefLayerRow, prefLayerRows, prefScopeRows } from './index';
import { createFormReader } from './formReader';
import type { FormChoice } from './formPlace';
import {
  apply, chainOf, defaultOf, emptySplitsIn, heldBy, isReadable, isScope, lockerOf, NONE, type Now, type Op, opOf, own, schemaScope, selected, type Selector, selectorsOf, storeOf, targetOf, unstamped, walk, type World, world,
} from './store.layers.fixture';
import { autoRecord } from './stamp';
import type { PrefsStore } from './store';

const t = tally();
/** How many cases compared an option below the form's, by what was done at All. */
const compared = new Map<string, number>();
const countCompared = (what: string): void => {
  t.count(what);
  compared.set(what, (compared.get(what) ?? 0) + 1);
};
/** How many values of a split row the form said it can edit, and can't. */
const answers = new Map<string, number>();
/** The caches of the case being checked. */
const opened: OwnedRecordCache[] = [];
const N = 'g.n';
/** A value no store of the fixture holds. */
const WRITTEN = 1234;

/** Whether `v` is split as the pref declares, from its outermost selector in: a record that isn't is made over by a write. */
const isInOrder = (w: World, v: unknown, from = 0): boolean => {
  if (!isScope(v)) return true;
  const index = w.selectors.findIndex(({ by }) => by === v.$by);
  return index === from && [...Object.values(v.$in), v[PREF_ELSE]].every((member) => isInOrder(w, member, index + 1));
};

/** `w`, its pref split by `mode` and then `where`, as a store of one layer that starts it auto and computes nothing. The schema
 *  gives the first mode a value, which hides an edit at the shared one. A state `world` all but never makes. */
const startingAuto = (w: World): World => {
  const [mode, where] = ['mode', 'where'].map((by) => w.selectors.find((s) => s.by === by)!) as [Selector, Selector];
  const { 'g.n': _, ...records } = w.layers[0]!.records;
  const given = w.defaultScope?.$by === 'mode' ? w.defaultScope : { $by: 'mode', $in: {} };
  return {
    ...w, selectors: [mode, where], clearable: false, noDefault: false, auto: { on: true }, holders: undefined, writes: 'l0',
    layers: [{ ...w.layers[0]!, readOnly: false, records }], defaultScope: { ...given, $in: { [mode.ids[0]!]: 41, ...given.$in } },
  };
};

/** `w` with its pref auto from the layer at `index` on: by that layer's mark, or since it starts so and nothing is stored. */
const autoIn = (w: World, index: number, isMarked: boolean): World => ({
  ...w, auto: { ...w.auto, on: true },
  layers: w.layers.map(({ records: { 'g.n': held, ...records }, ...l }, i) => {
    const record = !isMarked ? undefined : i === index ? autoRecord(0) : held;
    return { ...l, readOnly: l.readOnly && i !== index, records: record === undefined ? records : { ...records, 'g.n': record } };
  }),
});

type Steps = readonly (readonly [string, string])[];
/** The options that a walk of the record of the layer at `index` takes at `at`, outermost first, through splits that hold nothing too. */
const stepsOf = (w: World, now: Now, index: number, at: PrefSelection): Steps => {
  const full = selected(w, now, at);
  return walk(w, unstamped(now[index]![N]), full, w.layers.length > 1 ? walk(w, schemaScope(w), full, undefined) : undefined).place;
};

interface Case { w: World; choice: FormChoice & { selector: string }; ops: Op[] }

/** A store as `ops` leave it, and a form on it. */
function made({ w, choice, ops }: Case) {
  const { store, caches } = storeOf(w);
  opened.push(...caches);
  const reader = createFormReader(store, choice);
  const stop = reader.subscribe(() => {});
  reader.shown();
  for (const op of ops) apply(store, op);
  const now = () => caches.map((cache) => own(cache.entries()));
  const { selector, option = PREF_ELSE } = choice;
  const layer = w.layers.length > 1 ? choice.layer ?? store.writes ?? w.layers[0]!.name : undefined;
  const s = selectorsOf(w).find(({ by }) => by === selector)!;
  const isBelow = (id: string): boolean => id !== option && id !== PREF_ELSE && (option === PREF_ELSE || chainOf(s, id).includes(option));
  /** Whether an option the form's reaches has a value apart at `at`: its own in this layer or from the schema, or in an auto pref
   *  one that turning auto off keeps, where the schema has a value to give it. An edit may hide what a layer behind holds
   *  for it, as the layers spec says of a nearer shared value, so that is left out. */
  const isApart = (at: PrefSelection): boolean => {
    const origin = store.origin(N as never, { at, layer });
    const isPast = (place: Steps): boolean => place.some(([by, id]) => by === selector && isBelow(id));
    if (isBelow(origin.at[selector]!)) {
      // An option whose auto value is nothing is left so by no record of a leaf that isn't clearable, and has no default to be pinned at.
      if (origin.from === 'auto') return layer === undefined || !w.noDefault || w.clearable || store.get(N as never, { at, layer }) !== undefined;
      if (layer === undefined || origin.layer !== undefined) return origin.layer === layer;
      // The schema's value, at an option that a layer behind may be the only one to name.
      const index = w.layers.findIndex(({ name }) => name === layer);
      return isPast(walk(w, schemaScope(w), at, undefined).place) || (isReadable(w, unstamped(now()[index]![N])) && isPast(stepsOf(w, now(), index, at)));
    }
    if (origin.from !== 'auto') return false;
    if (layer !== undefined) return isPast(walk(w, schemaScope(w), at, undefined).place);
    // One layer's first write keeps a plain auto value only at an option a list proposes one for.
    return w.auto!.value !== undefined && !isScope(w.auto!.value) && isBelow(at[selector]!) && chainOf(s, at[selector]!).some((id) => isBelow(id) && s.list?.get(id) !== undefined);
  };
  const others = w.selectors.filter(({ by }) => by !== selector);
  /** The options of `each` that an op of the case can store a value for: one of `where` needs no declaring. */
  const optionsOf = ({ by, ids }: Selector): string[] => [...ids, ...(by === 'where' ? ['stray'] : []), PREF_ELSE];
  const grid = others.reduce<PrefSelection[]>((all, each) => all.flatMap((at) => optionsOf(each).map((id) => ({ ...at, [each.by]: id }))), [{}]);
  const ats = grid.flatMap((rest) => optionsOf(s).map((id): PrefSelection => ({ ...rest, [selector]: id })));
  const apart = ats.filter((at) => at[selector] !== option && (!isBelow(at[selector]!) || isApart(at)));
  const readsAt = (places: readonly PrefSelection[]) => (): Record<string, unknown> => own(places.map((at): [string, unknown] => [JSON.stringify(at), store.get(N as never, { at, layer })]));
  /** What the layer reads at every option the form's does not supply. */
  const elsewhere = readsAt(apart);
  /** The same, under each option of a selector the pref has dropped too, where a record is still split by it. */
  const old = selectorsOf(w).at(-1)!;
  const isSplitByOld = now().some((records) => JSON.stringify(records[N] ?? null).includes(`"$by":"${old.by}"`));
  const everywhere = readsAt(!isSplitByOld ? apart : ats.flatMap((at) => [...old.ids, PREF_ELSE].map((id): PrefSelection => ({ ...at, [old.by]: id })))
    .filter((at) => at[selector] !== option && (!isBelow(at[selector]!) || isApart(at))));
  return { store, reader, stop, now, layer, s, grid, ats, isBelow, elsewhere, everywhere, ownBelow: apart.filter((at) => isBelow(at[selector]!)).length, read: { at: { [selector]: selector === 'where' || s.ids.includes(option) ? option : PREF_ELSE }, layer } };
}

/** What the row of the form's layer says, against what the store answers. */
function checkLayerRow({ w, ...each }: Case, { store, row, value, isAsked, isHolding, isReset, isExcused, isHeldBySelector, layer, at, now }: {
  store: PrefsStore<PrefGroup>; row: PrefLayerRow; value: unknown; isAsked: boolean; isHolding: boolean; isReset: boolean; isExcused: boolean; isHeldBySelector: boolean; layer: string; at: PrefSelection; now: Now;
}): void {
  const say = JSON.stringify({ w, ...each });
  const layers = store.layers();
  const index = layers.findIndex(({ name }) => name === layer);
  const locker = lockerOf(w, now, N);
  const isLockedOut = locker >= 0 && locker !== index;
  const origin = store.origin(N as never, isLockedOut ? { at } : { at, layer });
  expect(Object.is(store.get(N as never, isLockedOut ? { at } : { at, layer }), value), say).toBe(true);
  expect(row.afterReset !== undefined, say).toBe(isReset);
  expect(row.own, say).toBe(isHolding || (origin.layer === layer && isAsked));
  if (row.own && !isReset) expect(isExcused, say).toBe(true);
  // A row held by a selector says whose value it shows even where it holds one of its own, for another option of that selector.
  const from = layers.find(({ name }) => name === origin.layer);
  expect(row.from, say).toEqual(row.own && !isHeldBySelector || !from ? undefined : { layer: from.name, label: from.label });
  if (row.own && isHeldBySelector) t.count('held, own');
  // The value in force in place of the one shown is a nearer layer's, or a layer's behind one that only pins an auto leaf.
  const inForce = store.get(N as never, { at }) as unknown;
  const by = layers.findIndex(({ name }) => name === store.origin(N as never, { at }).layer);
  const over = by >= 0 && by < index ? by : layers.findIndex(({ name }, i) => i < index && store.isSet(N as never, { layer: name }));
  expect(row.over, say).toEqual(Object.is(inForce, value) ? undefined : { layer: layers[over]?.name, label: layers[over]?.label, value: inForce });
  if (row.over) t.count('over');
}

/**
 * What the form answers of each value a split row opens to, against the edit itself. One it can make is read back there, and
 * moves no option that doesn't follow the form's; the store's own write of one it can't would move one, or not be read back.
 * `isShut` is a row no value of which can be edited: a layer takes no write to it, or the option can hold none of its own.
 */
function checkMembers(each: Case, isShut: boolean): void {
  const say = JSON.stringify(each);
  const { grid, stop: end } = made(each);
  end();
  for (const rest of grid) {
    const { store, reader, stop, now, layer, read, everywhere } = made(each);
    const said = `${JSON.stringify(rest)} ${say}`;
    const [was, before] = [everywhere(), now()];
    const isYes = reader.canEditAt(N, rest);
    const answer = isYes ? 'yes' : isShut ? 'no, of a row held whole' : 'no';
    reader.onChangeAt(N, WRITTEN, rest);
    t.count(isYes ? 'value: yes' : 'value: no');
    answers.set(answer, (answers.get(answer) ?? 0) + 1);
    if (isShut) expect(isYes, said).toBe(false);
    if (!isYes) expect(now(), said).toEqual(before);
    if (!isYes && !isShut) {
      store.batch(() => {
        if (layer !== undefined && store.isAuto(N as never, { layer })) store.setAuto(N as never, false, { layer });
        store.set(N as never, WRITTEN as never, { at: { ...read.at, ...rest }, layer });
      });
    }
    const isRead = Object.is(store.get(N as never, { at: { ...read.at, ...rest }, layer }), WRITTEN);
    const moved = Object.entries(everywhere()).filter(([at, value]) => !Object.is(value, was[at]));
    if (isYes) expect([isRead, moved], said).toEqual([true, []]);
    else if (!isShut) expect(isRead && moved.length === 0, said).toBe(false);
    stop();
  }
}

function check(each: Case): void {
  const { w, choice } = each;
  const say = JSON.stringify(each);
  const { store, reader, stop, now, layer, s, ats, isBelow, elsewhere, ownBelow, read } = made(each);
  const shown = reader.shown();
  expect(shown, say).toEqual(createFormReader(store, choice).shown());
  expect(reader.shown(), say).toBe(shown);
  expect(prefScopeRows(store, choice), say).toEqual(shown.rows);
  expect(prefLayerRows(store, choice.layer, choice), say).toEqual(shown.layer?.rows ?? new Map());

  const row = shown.rows!.get(N)!;
  const before = now();
  const target = targetOf(w, before, N, layer);
  const isBlocked = target.why !== undefined;
  expect(shown.layer?.rows.get(N)!.held !== undefined, say).toBe(layer !== undefined && isBlocked);
  const raw = before[target.index]?.[N];
  const record = unstamped(raw);
  const isPinnedEmpty = JSON.stringify(raw ?? null).includes('"$empty"');
  const [isOrdered, isSplitEmpty] = [isInOrder(w, record), emptySplitsIn(w, record).length > 0];
  const wasElsewhere = elsewhere();
  const wasAuto = shown.auto.has(N);
  const current = store.origin(N as never, { layer });
  const wasCurrent = store.get(N as never, { layer });
  /** The store as it is, with the layer holding nothing for the leaf; pinned all the same, unless `isAuto`. */
  const without = (isAuto: boolean) => made({ ...each, ops: [], w: { ...w, auto: isAuto ? w.auto : undefined, layers: w.layers.map((l, i) => ({ ...l, records: own(Object.entries(before[i]!).filter(([p]) => i !== target.index || p !== N)) })) } });
  const locker = lockerOf(w, before, N);
  const origin = store.origin(N as never, layer !== undefined && locker >= 0 && w.layers[locker]!.name !== layer ? { at: read.at } : read);
  const valueIn = (values: Record<string, unknown>): unknown => (values.g as { n: unknown }).n;
  /** Whether an option that read as nothing now reads what it must: no record can hold nothing for one option of a pref that isn't
   *  clearable. With a default, one that was auto is pinned at that. With none, whether it was pinned empty, was auto, or shared
   *  nothing, it reads what the schema proposes, or what the layers behind have. */
  const isUnblanked = (at: string, value: unknown): boolean => {
    if (w.clearable || wasElsewhere[at] !== undefined || (layer !== undefined && !isPinnedEmpty && !wasAuto) || (!w.noDefault && !wasAuto)) return false;
    let given: unknown = defaultOf(w);
    if (w.noDefault) {
      const { store: bare, stop: end } = layer === undefined ? made({ ...each, ops: [], w: { ...w, auto: undefined, defaultScope: undefined, layers: [{ ...w.layers[0]!, records: {} }] } }) : without(false);
      given = bare.get(N as never, { at: JSON.parse(at) as PrefSelection, layer });
      end();
    }
    if (Object.is(given, value)) t.count('unblanked');
    return Object.is(given, value);
  };
  const changedFrom = (then: Record<string, unknown>) => Object.entries(then).filter(([at, value]) => !Object.is(value, wasElsewhere[at]) && !isUnblanked(at, value));
  const othersKept = (then: readonly unknown[]) => expect(then.filter((_, i) => i !== target.index), say).toEqual(before.filter((_, i) => i !== target.index));

  // Its value is stored for an option of an outer selector too, in a record split the other way round; or the layer pins the leaf
  // empty at every option, which its record can't say of only some.
  const outerBy = w.selectors.slice(0, w.selectors.findIndex(({ by }) => by === choice.selector)).map(({ by }) => by);
  const isBeyondReset = outerBy.some((by) => (origin.at[by] ?? PREF_ELSE) !== PREF_ELSE) || (isPinnedEmpty && layer !== undefined && !w.clearable);
  if (!isBlocked && !row.held) {
    const isReset = reader.isAtReset(N);
    expect([row.afterReset !== undefined, isReset || row.own], say).toEqual([!isReset, true]);
    if (row.own && isReset && origin.from !== 'proposed') {
      expect(isBeyondReset, say).toBe(true);
      t.count('own with no reset');
    }
  } else expect([reader.isAtReset(N), row.afterReset], say).toEqual([true, undefined]);
  // A held row is its own where a reset the form does not offer would take something away; at an option no value can be stored
  // for, never.
  const outerNames = new Set(outerBy);
  const isMarked = layer !== undefined && choice.option === undefined && heldBy(w, raw) === 'auto';
  const isHolding = row.afterReset !== undefined || (row.held !== undefined && row.held.why !== 'unlisted' && !store.isAtReset(N, isMarked ? { layer } : {
    at: { ...own(selectorsOf(w).map(({ by }) => [by, PREF_ELSE] as const)), ...read.at },
    cascade: selectorsOf(w).map(({ by }) => by).filter((by) => by !== choice.selector && !outerNames.has(by)), layer,
  }));
  const isAsked = row.from === (choice.option ?? PREF_ELSE);
  expect(row.own, say).toBe(isHolding || (isAsked && (origin.from === 'proposed' || (origin.from === 'value' && origin.layer === (layer ?? origin.layer)))));
  const layerRow = shown.layer?.rows.get(N);
  if (layerRow) checkLayerRow(each, { store, row: layerRow, value: valueIn(shown.values), isAsked, isHolding, isReset: row.afterReset !== undefined, isExcused: isBlocked || row.held !== undefined || isBeyondReset, isHeldBySelector: row.held?.why === 'selector', layer: layer!, at: read.at, now: before });

  reader.onReset(N);
  if (!row.afterReset) { expect(now(), say).toEqual(before); expect(reader.shown(), say).toBe(shown); }
  else {
    const then = reader.shown().rows!.get(N)!;
    expect([valueIn(reader.shown().values), then.from], say).toEqual([row.afterReset.value, row.afterReset.from]);
    expect([reader.isAtReset(N), then.afterReset], say).toEqual([true, undefined]);
    othersKept(now());
    const changed = changedFrom(elsewhere());
    const isGone = !isMarked && reader.shown().auto.has(N) !== wasAuto;
    if (isMarked) {
      // Auto is a state of the whole leaf: with the layer's mark gone, every option reads what lies behind.
      const none = without(true);
      expect(now()[target.index]![N], say).toBeUndefined();
      for (const at of ats) expect(store.get(N as never, { at, layer }), say).toBe(none.store.get(N as never, { at, layer }));
      none.stop();
      t.count('reset of a mark');
    } else if (isOrdered && !isSplitEmpty && !isGone) expect(changed, say).toEqual([]);
    else if (changed.length > 0) {
      const none = without(isGone);
      if (isGone) expect(now()[target.index]![N], say).toBeUndefined();
      for (const [at, value] of changed) {
        const place = JSON.parse(at) as PrefSelection;
        // With the last of a layer's record, every option reads as the leaf does with none, auto where that is how it starts.
        if (isGone) expect(value, `${at} ${say}`).toBe(none.store.get(N as never, { at: place, layer }));
        else {
          // A split left holding nothing goes. The option it was of then has what the schema gives it, in one layer, or follows
          // the next one up.
          const [then, is] = [before, now()].map((records) => stepsOf(w, records, target.index, place)) as [Steps, Steps];
          const from = then.findIndex((step, i) => JSON.stringify(step) !== JSON.stringify(is[i]));
          const [by, option] = then.slice(0, from < 0 ? then.length : from + 1).filter(([, id]) => id !== PREF_ELSE).at(-1) ?? [];
          expect(option, `${at} ${say}`).toBeDefined();
          const emptied = selectorsOf(w).find((one) => one.by === by)!;
          const given = walk(w, schemaScope(w), selected(w, now(), place), undefined);
          const isGiven = layer === undefined && given.value !== NONE && given.place.some((step) => step[0] === by && step[1] === option);
          const proposed = layer === undefined ? emptied.list?.get(option!) : undefined;
          expect(value, `${at} ${say}`).toBe(isGiven ? given.value : proposed ?? store.get(N as never, { at: { ...place, [by!]: chainOf(emptied, option!)[1] ?? PREF_ELSE }, layer }));
        }
      }
      none.stop();
      t.count('reset that empties a split');
    }
    if (choice.option === undefined && ownBelow > 0) countCompared('compared after a reset at All');
    t.count(layer === undefined ? 'reset alone' : 'reset in a layer');
  }
  stop();

  const edited = made(each);
  edited.reader.onChange(N, WRITTEN);
  if (row.held || isBlocked) expect(edited.now(), say).toEqual(before);
  else {
    expect(valueIn(edited.reader.shown().values), say).toBe(WRITTEN);
    othersKept(edited.now());
    const changed = changedFrom(edited.elsewhere());
    if (isOrdered) expect(changed, say).toEqual([]);
    else if (changed.length > 0) {
      // The write makes the record over in the declared order, keeping what it read under the current options for every other:
      // nothing, where the layer read nothing there. One below the form's follows the edit instead, but where the schema stops it.
      const none = without(false);
      const isKept = layer === undefined || current.layer === layer;
      for (const [at, value] of changed) {
        const place = JSON.parse(at) as PrefSelection;
        if (value === WRITTEN) {
          const asked = place[choice.selector]!;
          expect(isBelow(asked), `${at} ${say}`).toBe(true);
          // In one layer only a list stops an option: the record made over holds nothing the schema's split gave.
          const isGiven = layer !== undefined && walk(w, schemaScope(w), selected(w, before, place), undefined).place.some(([by, id]) => by === choice.selector && isBelow(id));
          expect(isGiven || chainOf(s, asked).some((id) => isBelow(id) && s.list?.get(id) !== undefined), `${at} ${say}`).toBe(false);
        }
        else expect(value, `${at} ${say}`).toBe(isKept ? wasCurrent : none.store.get(N as never, { at: place, layer }));
      }
      none.stop();
      t.count('edit that makes a record over');
    }
    if (choice.option === undefined && ownBelow > 0) countCompared(wasAuto ? 'compared after an edit at All, auto' : 'compared after an edit at All');
    t.count(layer === undefined ? 'edit alone' : 'edit in a layer');
  }
  edited.stop();
  checkMembers(each, isBlocked || (row.held !== undefined && row.held.why !== 'selector'));
  if (isPinnedEmpty) t.count('pinned empty');

  if (row.held?.why === 'selector' && !isBlocked) {
    const { store: hidden } = made(each);
    const outer = w.selectors.slice(0, w.selectors.findIndex(({ by }) => by === choice.selector)).map(({ by }) => [by, PREF_ELSE] as const);
    hidden.batch(() => {
      if (wasAuto && layer !== undefined && read.at[choice.selector] === PREF_ELSE) hidden.setAuto(N as never, false, { layer });
      hidden.set(N as never, WRITTEN as never, { at: { ...read.at, ...own(outer) }, layer });
    });
    expect(hidden.get(N as never, read), say).not.toBe(WRITTEN);
    t.count(layer === undefined ? 'held alone' : 'held in a layer');
    if (wasAuto && read.at[choice.selector] === PREF_ELSE) t.count(layer === undefined ? 'held while auto' : 'held in a layer while auto');
  }
}

afterEach(() => vi.restoreAllMocks());

it('an edit is read back unless the row is held, and a reset leaves what the row said', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const caseOf = (w: World, ops: fc.Arbitrary<Op[]>, shared = 1): fc.Arbitrary<Case> => fc.record({
    w: fc.constant(w), ops,
    choice: fc.constantFrom(...w.selectors).chain((s) => fc.record({
      selector: fc.constant(s.by), option: fc.oneof({ weight: shared, arbitrary: fc.constant(undefined) }, { weight: 2 * s.ids.length + 1, arbitrary: fc.constantFrom(...s.ids, ...s.ids, 'stray') }),
      layer: fc.constantFrom(undefined, ...w.layers.map(({ name }) => name)),
    })),
  });
  const cases = fc.oneof(
    { weight: 7, arbitrary: world.chain((w) => caseOf(w, fc.array(opOf(w), { maxLength: 3 }))) },
    { weight: 1, arbitrary: world.filter(({ selectors }) => selectors.length > 1).chain((w) => caseOf(startingAuto(w), fc.constant([]), 8)) },
    { weight: 1, arbitrary: world.filter(({ layers, auto }) => layers.length > 1 && auto?.value !== undefined).chain((w) =>
      fc.tuple(fc.nat(w.layers.length - 1), fc.boolean()).chain(([index, isMarked]) =>
        caseOf(autoIn(w, index, isMarked), fc.constant([]), 8).map((each) => ({ ...each, choice: { ...each.choice, layer: w.layers[index]!.name } })))) },
  );
  const plain = (by: string): Selector => ({ by, ids: ['a', 'b'], parents: new Map(), list: undefined, options: 2 });
  const known = (...held: unknown[]): Case => ({
    w: { selectors: [plain('mode'), plain('where')], defaultScope: undefined, clearable: false, noDefault: false, auto: undefined, holders: undefined, writes: 'l0',
      layers: held.map((record, i) => ({ name: `l${i}`, readOnly: false, canLock: false, records: { [N]: record } })) },
    choice: { selector: 'where', option: 'a', layer: undefined }, ops: [],
  });
  const byMode = (first: string, member: unknown, shared: unknown) => ({ $by: 'mode', $in: { [first]: member }, [PREF_ELSE]: { $by: 'where', $in: { a: 5 }, ...(shared === undefined ? {} : { [PREF_ELSE]: shared }) } });
  const examples: [Case][] = [
    // Its value for one option of an outer selector is split no further, so an edit there at the form's option would be every option's.
    [known(byMode('b', 9, 40))],
    // The layer's own value for the form's option is hidden, and the one shown is the layer's behind.
    [known(byMode('a', { $by: 'where', $in: { b: 3 } }, undefined), 9)],
    // An edit at All for one option of the outer selector would replace the value of an option that only the app names.
    [{ ...known({ $by: 'mode', $in: {}, [PREF_ELSE]: { $by: 'where', $in: { stray: 3 } } }), choice: { selector: 'where', option: undefined, layer: undefined } }],
    // The form's layer splits an option by one selector twice, which reads as nothing: the option has no value apart there.
    [{ ...known({ $by: 'mode', $in: { a: { $by: 'mode', $in: {}, [PREF_ELSE]: 4 } } }, { $by: 'mode', $in: { a: { $by: 'where', $in: { a: 0 } } } }), choice: { selector: 'mode', option: undefined, layer: 'l0' } }],
  ];
  let ran = 0;
  await fc.assert(fc.asyncProperty(cases, async (each) => {
    ran++;
    try { check(each); } finally {
      warn.mockClear();
      // An open cache listens to the window, which holds it: thousands left open fill the memory.
      await Promise.all(opened.splice(0).map((cache) => cache.close()));
    }
  }), { ...runs(1000), examples });
  for (const what of ['reset alone', 'reset in a layer', 'edit alone', 'edit in a layer', 'held alone', 'held in a layer', 'held while auto', 'pinned empty', 'over', 'reset of a mark', 'compared after an edit at All', 'compared after an edit at All, auto', 'compared after a reset at All', 'value: yes', 'value: no']) t.atLeast(what, 5);
  t.atLeast('held, own', 1);
  // eslint-disable-next-line no-console -- how much a deep run compared is known only from its log
  console.log(`[form.pbt] ran ${ran} cases; ${[...compared, ...[...answers].map(([what, n]) => [`values answered ${what}`, n] as const)].map(([what, n]) => `${what}: ${n}`).join('; ')}`);
}, timeoutFor(1000, 60));
