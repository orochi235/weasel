/**
 * Property test of a store over one to four layers, each with its own records, some fixed, some able to lock, under random
 * schemas and lineages as `store.lineage.pbt.test.ts` has them. After each random write, reset, auto switch, or lock, every
 * option is read from every layer on and compared with a reference that asks each layer in turn, and the records are
 * compared with what they were: of the layer written, and of every other.
 */
import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter, createRecordCache, type OwnedRecordCache } from '@weasel-js/storage';
import { type PrefGroup, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { LOCKS_RECORD } from './layers';
import type { PrefChange, PrefsStore } from './store';
import {
  canBeEmpty, chainOf, defaultOf, emptySplitsIn, heldBy, holdsUnlisted, isScope, locksOf, mayHold, NONE, type Now, type Op, opOf, optionOf, own, PATHS, type Reading, readingOf, schemaScope, selected, selectorsOf, storeOf,
  targetOf, unstamped, walk, type Walk, type World, world,
} from './store.layers.fixture';

const t = tally();
const nowIn = (caches: readonly OwnedRecordCache[]): Now => caches.map((cache) => own(cache.entries()));
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Every combination of options a read could name. */
const gridOf = (w: World): PrefSelection[] => selectorsOf(w).reduce<PrefSelection[]>(
  (all, s) => all.flatMap((at) => [...s.ids, PREF_ELSE, ...(s.by === 'where' ? ['stray'] : [])].map((id) => ({ ...at, [s.by]: id }))), [{}]);

/** What the layer at `index` alone reads at `at`, and by which options. */
function ownWalk(w: World, now: Now, index: number, at: PrefSelection): Walk | undefined {
  const held = heldBy(w, now[index]!['g.n']);
  return typeof held === 'object' ? walk(w, held.value, at, walk(w, schemaScope(w), at, undefined)) : undefined;
}

/** Whether a walk at `at` ends at the very option asked of `selector`, in a layer asked up to the one that answers, or in the
 *  schema where none does, or where what it gives there is what stopped a layer's. */
function endsAt(w: World, now: Now, at: PrefSelection, from: number, answered: number | undefined, selector: string): boolean {
  const walks = now.map((_, i) => (i >= from && i <= (answered ?? now.length) ? ownWalk(w, now, i, at) : undefined));
  if (answered === undefined) walks.push(walk(w, schemaScope(w), at, undefined));
  return walks.some((each) => [...(each?.place ?? []), ...(each?.because ?? [])].some(([by, option]) => by === selector && option === at[selector]));
}

/** Whether `held` is split in the order the pref declares. */
const isInOrder = (held: unknown, [first, ...rest]: readonly string[]): boolean =>
  !isScope(held) || (held.$by === first && [...Object.values(held.$in), held[PREF_ELSE]].every((member) => isInOrder(member, rest)));

/** Each option's reading from the layer at `from` on, by the reference. */
const viewOf = (w: World, now: Now, grid: readonly PrefSelection[], from: number): Reading[] => grid.map((at) => readingOf(w, now, at, from));

function readsAsAsked(w: World, store: PrefsStore<PrefGroup>, now: Now, grid: readonly PrefSelection[]): void {
  for (const [i, layer] of [undefined, ...w.layers.map(({ name }) => name)].entries()) {
    const from = Math.max(0, i - 1);
    for (const at of grid) {
      const got = store.get('g.n', { at, layer });
      const want = readingOf(w, now, at, from);
      if (!Object.is(got, want.value)) expect({ got, at, layer, now }).toEqual({ got: want.value, at, layer, now });
    }
    expect(store.get('g.n', { layer })).toBe(readingOf(w, now, selected(w, now), from).value);
    expect(store.isAuto('g.n', { layer })).toBe(readingOf(w, now, {}, from).isAuto);
    for (const { by } of selectorsOf(w)) if (by !== 'where') expect(store.get(by, { layer })).toBe(optionOf(w, now, by, from));
    if (layer !== undefined) {
      expect(store.isSet('g.n', { layer })).toBe(targetOf(w, now, 'g.n', layer).why !== 'layer' && heldBy(w, now[from]!['g.n']) !== NONE);
      expect(store.layers()[from]!.locks).toEqual(locksOf(w, now, from));
    }
  }
}

/** Everything a store says of a value, told apart from nothing: `get`, `values`, `origin`, `holding`, and `overrides`. */
function agrees(w: World, store: PrefsStore<PrefGroup>, now: Now, grid: readonly PrefSelection[]): void {
  for (const [i, layer] of [undefined, ...w.layers.map(({ name }) => name)].entries()) {
    const from = Math.max(0, i - 1);
    for (const at of grid) {
      const say = JSON.stringify({ at, layer, now });
      const { value, isAuto, layer: by } = readingOf(w, now, at, from);
      expect((store.values({ at, layer }) as { g: { n: unknown } }).g.n, say).toBe(value);
      const origin = store.origin('g.n', { at, layer });
      expect([origin.layer, origin.from === 'auto', origin.from === 'value'], say).toEqual([by === undefined ? undefined : w.layers[by]!.name, isAuto, !isAuto && by !== undefined]);
      if (origin.from === 'default') expect(value, say).toBe(defaultOf(w));
      const back = { at: origin.at, layer: origin.layer ?? layer };
      expect({ value: store.get('g.n', back), origin: store.origin('g.n', back) }, say).toEqual({ value, origin });
      t.count(`${origin.from}${origin.layer ? ' by a layer' : ''} read back`);
      if (i === 0) {
        const schema = walk(w, schemaScope(w), at, undefined);
        const holding = w.layers.filter((each, index) => {
          const held = targetOf(w, now, 'g.n', each.name).why === 'layer' ? NONE : heldBy(w, now[index]!['g.n']);
          return held !== NONE && (typeof held !== 'object' || walk(w, held.value, at, schema).value !== NONE);
        });
        expect(store.holding('g.n', { at }), say).toEqual(holding.map(({ name }) => name));
      }
      for (const { by: selector } of w.selectors) {
        const option = at[selector]!;
        const listed = store.overrides('g.n', selector, { at: { ...at, [selector]: PREF_ELSE }, layer });
        // An option listed is one some layer asked holds a value or a split at, or the schema does.
        if (listed.includes(option)) expect(isAuto || !endsAt(w, now, at, from, by, selector), `${selector} listed ${say}`).toBe(false);
        // The `at` of a value no layer gave may name an option that only follows, so only a stored one's has to be listed.
        if (option === PREF_ELSE || origin.from !== 'value' || origin.at[selector] !== option) continue;
        expect(listed, `${selector} ${say}`).toContain(option);
        t.count('overrides');
      }
    }
  }
}

/** The weighted read of `weights`, each selector's adding up to 1, from the readings of each option they name. */
function weighs(w: World, store: PrefsStore<PrefGroup>, now: Now, weights: Record<string, Record<string, number>>): void {
  for (const layer of w.layers) {
    let parts: [PrefSelection, number][] = [[selected(w, now), 1]];
    for (const [by, given] of Object.entries(weights)) parts = parts.flatMap(([at, share]) => Object.entries(given).map(([id, weight]): [PrefSelection, number] => [{ ...at, [by]: id }, share * weight]));
    const read = parts.map(([at, share]) => ({ value: readingOf(w, now, at, w.layers.indexOf(layer)).value, share }));
    if (read.some(({ value }) => typeof value !== 'number')) continue;
    expect(store.get('g.n', { weights, layer: layer.name })).toBeCloseTo(read.reduce((sum, { value, share }) => sum + (value as number) * share, 0), 6);
    t.count('weighed');
  }
}

const chainIn = (w: World, by: string, id: string): string[] => (id === PREF_ELSE ? [] : chainOf(selectorsOf(w).find((each) => each.by === by)!, id));
/** The option a write at `id` lands on: a closed list may not name it. */
const landingOf = (w: World, by: string, id: string): string => {
  const list = selectorsOf(w).find((each) => each.by === by)!.list;
  return chainIn(w, by, id).find((each) => !list || list.has(each)) ?? PREF_ELSE;
};
/** Whether `id` is `top` or follows it, `top` taken where a write lands if `lands`. */
function isAtOrBelow(w: World, by: string, id: string, top: string, lands: boolean): boolean {
  const at = lands ? landingOf(w, by, top) : top;
  return at === PREF_ELSE || chainIn(w, by, id).includes(at);
}
/** The nearest option at or above the one `at` names of `by` that the schema gives a value: a layer's walk ends there. */
function stopAt(w: World, by: string, at: PrefSelection): string | undefined {
  const [, given] = walk(w, schemaScope(w), at, undefined).place.find(([met]) => met === by) ?? [];
  return chainIn(w, by, at[by]!).find((id) => id === given || selectorsOf(w).some((s) => s.by === by && s.list?.get(id) !== undefined));
}

interface Step {
  w: World;
  before: Now;
  after: Now;
  grid: readonly PrefSelection[];
  index: number;
}

/** Checks that what `op` did to `g.n` in the layer at `index` moved no reading from that layer on but those it reaches. */
function reachesNoOther({ w, before: found, after, grid, index }: Step, op: Extract<Op, { do: 'set' | 'reset' }>): void {
  // What marks a leaf empty is a value shared by every option, where a record can say it of one.
  const before = canBeEmpty(w) && heldBy(w, found[index]!['g.n']) === 'empty' ? found.map((records, i) => (i === index ? { ...records, 'g.n': null } : records)) : found;
  const was = before[index]!['g.n'];
  const held = heldBy(w, was);
  const full = selected(w, before, op.at);
  const named = selectorsOf(w).map(({ by }) => by).filter((by) => op.at?.[by] !== undefined && (by === 'where' || op.at[by] !== 'stray'));
  const isWhole = op.do === 'reset' ? !op.at : isScope(op.value);
  // A value pins a leaf for every option, and takes the place of a mark that it is empty which no one option can hold.
  if (isWhole || readingOf(w, before, full, index).isAuto || held === 'empty') return;
  // With no record left, what lies behind says whether the leaf is auto: a mark there, or the schema.
  if (!Object.hasOwn(after[index]!, 'g.n') && readingOf(w, after, full, index).isAuto) return;
  // A write makes a value split in another order over, by what it reads under the current options.
  if (op.do === 'set' && typeof held === 'object' && !isInOrder(held.value, w.selectors.map(({ by }) => by))) return;
  const [then, now] = [viewOf(w, before, grid, index), viewOf(w, after, grid, index)];
  const [wasAt, isAt] = [ownWalk(w, before, index, full), ownWalk(w, after, index, full)];
  /** The option of `by` a write reaches down from, for a reading at `at`. Of one the pref no longer declares, the one that
   *  option reads there. */
  const topOf = (by: string, at: PrefSelection): string =>
    (by === 'old' ? ownWalk(w, before, index, { ...at, old: full.old! })?.place.find(([met]) => met === by)?.[1] : undefined) ?? full[by]!;
  /** Whether `was`, a walk that came to nothing, went into an option's own split that is no longer there and that a write reaches. */
  const isFreedOf = (at: PrefSelection, was: Walk | undefined, is: Walk | undefined): boolean => {
    const gone = was?.value === NONE ? was.place.findIndex((step, i) => !same(step, is?.place[i])) : -1;
    return gone >= 0 && gone < was!.place.length - 1 && was!.place[gone]![1] !== PREF_ELSE && was!.place.slice(0, gone + 1).every(([by, option], i) =>
      same(wasAt?.place[i], [by, option]) || (op.cascade && (!named.includes(by) || isAtOrBelow(w, by, option, topOf(by, at), op.do === 'set'))));
  };
  /** Whether a plain value read at `at` is one the write splits, and must leave where the schema would else give another. */
  const isKeptAt = (at: PrefSelection, was: Walk): boolean => w.selectors.some(({ by }, i) => {
    if ((op.do === 'reset' && !named.includes(by)) || was.place.some(([met]) => met === by)) return false;
    // A reset at an option of its own leaves what every option not following it reads.
    if (op.do === 'reset' && full[by] !== PREF_ELSE && !chainIn(w, by, at[by]!).includes(full[by]!)) return true;
    // Else an option's plain value goes whole, and is not split by the selectors after.
    const isWithinOwn = op.do === 'set' ? w.selectors.slice(0, i).some((outer) => landingOf(w, outer.by, full[outer.by]!) !== PREF_ELSE)
      : was.place.some(([, option]) => option !== PREF_ELSE) || w.selectors.slice(0, i).some((outer) => full[outer.by] !== PREF_ELSE);
    if (isWithinOwn && (op.do === 'set' || full[by] === PREF_ELSE)) return false;
    const stop = stopAt(w, by, at);
    return stop !== undefined && stop !== (op.do === 'set' ? landingOf(w, by, full[by]!) : full[by]) && !(op.cascade && isAtOrBelow(w, by, stop, full[by]!, op.do === 'set'));
  });
  if (op.cascade && named.length === 1 && named[0] !== 'old') {
    const by = named[0]!;
    const top = op.do === 'set' ? landingOf(w, by, full[by]!) : full[by]!;
    for (const at of grid) {
      const [walkedWas, walksNow] = [ownWalk(w, before, index, at), ownWalk(w, after, index, at)];
      const met = walkedWas?.place.findIndex(([each]) => each === by) ?? -1;
      // Of a selector left unnamed, it reaches only the option that is at.
      if (met < 0 || walkedWas!.place.slice(0, met).some((step) => step[1] !== (op.do === 'set' ? landingOf(w, step[0], full[step[0]]!) : full[step[0]])) || walksNow === undefined || walksNow.value === NONE) continue;
      // An option whose own split went follows again, to what the write does not reach.
      if (!same(walkedWas!.place.slice(0, met), walksNow.place.slice(0, met))) continue;
      const option = walksNow.place.find(([each]) => each === by)?.[1] ?? PREF_ELSE;
      const isLeft = option !== top && option !== PREF_ELSE && isAtOrBelow(w, by, option, top, false);
      expect(isLeft, JSON.stringify({ at, op, was, is: after[index]!['g.n'] })).toBe(false);
      t.count('cascaded');
    }
  }
  grid.forEach((at, i) => {
    if (Object.is(then[i]!.value, now[i]!.value) && then[i]!.isAuto === now[i]!.isAuto) return;
    const [walkedWas, walksNow] = [ownWalk(w, before, index, at), ownWalk(w, after, index, at)];
    const isWritten = op.do === 'set' && walksNow !== undefined && walksNow.value !== NONE && same(walksNow.place, isAt?.place);
    const isTaken = walkedWas !== undefined && walkedWas.value !== NONE && same(walkedWas.place, wasAt?.place) && !isKeptAt(at, walkedWas);
    // An option reached whose own split is left holding nothing follows again, wherever a walk within it came to nothing.
    const isFreed = isFreedOf(at, walkedWas, walksNow);
    const isBelow = op.cascade && named.length > 0 && named.every((by) => (by === 'old' && !walkedWas?.place.some(([met]) => met === by)) || isAtOrBelow(w, by, at[by]!, topOf(by, at), op.do === 'set'));
    const ok = isWritten || isTaken || isFreed || isBelow;
    if (!ok) expect.fail(`a write moved a reading it does not reach: ${JSON.stringify({ at, then: then[i], now: now[i], op, was, is: after[index]!['g.n'] })}`);
    t.count(isWritten ? 'read what was written' : isBelow ? 'put back below' : 'given up');
  });
}

function check(w: World, ops: readonly Op[], weights: Record<string, Record<string, number>>): void {
  const { store, caches, close } = storeOf(w);
  try {
    const grid = gridOf(w);
    const failures: unknown[] = [];
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => {
      heard.push(changes);
      try {
        for (const { path, value } of changes) expect(value).toBe(store.get(path));
      } catch (error) {
        failures.push(error);
      }
    });
    let before = nowIn(caches);
    readsAsAsked(w, store, before, grid);
    for (const op of ops) {
      const { layer } = op;
      const say = JSON.stringify({ op, before });
      const reads = PATHS.filter((path) => path !== 'mode' || w.selectors.some(({ by }) => by === 'mode')).map((path) => [path, store.get(path)] as const);
      const target = (path: string) => targetOf(w, before, path, layer);
      for (const [path] of reads) {
        const { why, by } = target(path);
        expect(store.blocked(path, { layer }), `${path} ${say}`).toEqual(why && { why, ...(by ? { by } : {}) });
      }
      heard.length = 0;
      const read = { ...('at' in op && op.at ? { at: op.at } : {}), ...(layer ? { layer } : {}) };
      const under = 'path' in op && op.path !== undefined && op.path !== 'g' ? [op.path] : op.do === 'reset' ? reads.map(([path]) => path).filter((path) => op.path === undefined || path.startsWith('g.')) : ['g.n'];

      if (op.do === 'set') store.set(op.path, op.value, { ...read, cascade: op.cascade });
      else if (op.do === 'auto') store.setAuto('g.n', op.next, { layer });
      else if (op.do === 'reset') {
        const expected = op.path !== undefined && op.path !== 'g' ? store.resetReading(op.path, read) : undefined;
        const wasAtReset = store.isAtReset(op.path, read);
        store.reset(op.path, { ...read, cascade: op.cascade });
        const after = nowIn(caches);
        if (expected && (!op.cascade || !op.at)) expect({ value: store.get(op.path!, read), origin: store.origin(op.path!, read) }, say).toEqual(expected);
        // What a reset takes away is what fits: of the pref that is split, what the layer is read as holding.
        const isKept = under.every((path) => target(path).why !== undefined || (path === 'g.n'
          ? same(heldBy(w, before[target(path).index]![path]), heldBy(w, after[target(path).index]![path])) && typeof heldBy(w, before[target(path).index]![path]) === typeof heldBy(w, after[target(path).index]![path])
          : same(before[target(path).index]![path], after[target(path).index]![path]) || before[target(path).index]![path] === 'gone'));
        if (!op.cascade || !op.at) expect(wasAtReset, say).toBe(isKept);
        t.count(isKept ? 'reset of nothing' : 'reset');
      } else if (layer !== undefined) store[op.do](op.paths, { layer });

      const after = nowIn(caches);
      if (op.do === 'lock' || op.do === 'unlock') {
        const index = w.layers.findIndex(({ name }) => name === layer);
        const { canLock, readOnly } = w.layers[index] ?? { canLock: false, readOnly: true };
        if (canLock && !readOnly) {
          const had = locksOf(w, before, index);
          const reaching = op.paths.filter((path) => reads.some(([leaf]) => (path === '' || leaf === path || leaf.startsWith(`${path}.`)) && mayHold(w, leaf, layer!)));
          expect(new Set(locksOf(w, after, index)), say).toEqual(new Set(op.do === 'lock' ? [...had, ...reaching] : had.filter((path) => !op.paths.includes(path))));
          t.count(op.do);
        } else expect(after, say).toEqual(before);
      }
      const written = new Set(op.do === 'lock' || op.do === 'unlock' ? [`${w.layers.findIndex(({ name }) => name === layer)} ${LOCKS_RECORD}`]
        : under.filter((path) => target(path).why === undefined).map((path) => `${target(path).index} ${path}`));
      // A write changes the one record it goes to, and a refused one none.
      before.forEach((records, i) => [...new Set([...Object.keys(records), ...Object.keys(after[i]!)])].forEach((name) => {
        if (!written.has(`${i} ${name}`) && records[name] !== after[i]![name]) expect.fail(`${name} of l${i} changed: ${say}`);
      }));
      if (op.do === 'set' || op.do === 'auto') t.count(target(op.do === 'set' ? op.path : 'g.n').why ?? 'written');
      if (op.do === 'set' && target(op.path).why === undefined) {
        const { index } = target(op.path);
        const from = w.layers[index]!.name;
        if (op.path === 'g.n' && after[index]!['g.n'] !== before[index]!['g.n']) expect(holdsUnlisted(w, unstamped(after[index]!['g.n'])), say).toBe(false);
        if (isScope(op.value)) {
          // It replaces the record whole. One holding nothing leaves no record, or a mark that the leaf is empty.
          const [is, given] = [after[index]!['g.n'], heldBy(w, op.value)].map((record) => (isScope(record) ? heldBy(w, record) : record));
          if (given !== NONE) expect(heldBy(w, is), say).toEqual(given);
          else expect(['empty', NONE], say).toContain(heldBy(w, is));
        } else if (op.value !== undefined) expect(after[index]![op.path], say).not.toBe(before[index]![op.path]);
        if (!isScope(op.value) && (op.value !== undefined || canBeEmpty(w))) expect(store.get(op.path, { ...read, layer: from }), say).toBe(op.value);
        if (op.path === 'g.n') reachesNoOther({ w, before, after, grid, index }, op);
      }
      if (op.do === 'reset' && under.includes('g.n') && target('g.n').why === undefined) {
        reachesNoOther({ w, before, after, grid, index: target('g.n').index }, op);
        const { index } = target('g.n');
        if (!op.at) expect(after[index]).not.toHaveProperty(['g.n']);
        // An option's own split goes once it holds nothing more.
        const [emptyBefore, emptyAfter] = [before, after].map((now) => emptySplitsIn(w, unstamped(now[index]!['g.n'])));
        expect(emptyAfter!.filter((path) => !emptyBefore!.includes(path)), say).toEqual([]);
      }
      if (op.do === 'auto' && w.auto && target('g.n').why === undefined) {
        const { index } = target('g.n');
        const [then, now] = [viewOf(w, before, grid, index), viewOf(w, after, grid, index)];
        expect(now[0]!.isAuto, say).toBe(op.next);
        // One that can't be empty is pinned at its default where auto read nothing.
        if (!op.next) then.forEach(({ value }, i) => expect(now[i]!.value, say).toBe(value === undefined && !canBeEmpty(w) ? defaultOf(w) : value));
        t.count(op.next ? 'turned auto' : 'pinned');
      }
      readsAsAsked(w, store, after, grid);
      if (failures.length > 0) throw failures[0];
      expect(heard.length, say).toBeLessThanOrEqual(1);
      const told = new Set(heard.flat().map(({ path }) => path));
      for (const [path, value] of reads) if (!Object.is(store.get(path), value)) expect([...told], say).toContain(path);
      before = after;
    }
    agrees(w, store, before, grid);
    weighs(w, store, before, weights);
  } finally {
    close();
  }
}

/** A list of one layer, against a bare cache: the same records, readings, and notices. */
function isAsBare(w: World, ops: readonly Op[]): void {
  const cacheOf = () => createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: Object.entries(w.layers[0]!.records) });
  const sides = [storeOf(w), storeOf(w, cacheOf())];
  try {
    const heard: PrefChange[][][] = [[], []];
    sides.forEach(({ store }, i) => store.subscribe((changes) => { if (changes.length > 0) heard[i]!.push(changes); }));
    const grid = gridOf(w);
    for (const op of ops) {
      if (op.do === 'lock' || op.do === 'unlock' || op.layer === 'nope') continue;
      const said = sides.map(({ store }, i) => {
        // Naming the only layer is the same as naming none.
        const write = { ...('at' in op && op.at ? { at: op.at } : {}), ...('cascade' in op ? { cascade: op.cascade } : {}), ...(i === 0 && op.layer ? { layer: op.layer } : {}) };
        const before = op.do === 'reset' ? [store.isAtReset(op.path, write), op.path !== undefined && op.path !== 'g' && store.resetReading(op.path, write)] : [];
        if (op.do === 'set') store.set(op.path, op.value, write);
        else if (op.do === 'auto') store.setAuto('g.n', op.next, write);
        else if (op.do === 'reset') store.reset(op.path, write);
        return JSON.stringify([before, store.values(), store.scope('g.n'), grid.map((at) => [store.get('g.n', { at }), store.origin('g.n', { at })])]);
      });
      expect(said[0]).toBe(said[1]);
      expect(JSON.stringify(sides[0]!.caches[0]!.entries())).toBe(JSON.stringify(sides[1]!.caches[0]!.entries()));
      expect(heard[0]).toEqual(heard[1]);
      t.count('as a bare cache');
    }
  } finally {
    for (const side of sides) side.close();
  }
}

describe('a store over random layers', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads, writes, resets, and locks as asking each layer in turn says', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const weight = fc.integer({ min: 1, max: 5 });
    await fc.assert(
      fc.property(world.chain((w) => fc.tuple(
        fc.constant(w), fc.array(opOf(w), { maxLength: 8, size: 'max' }),
        fc.tuple(...w.selectors.map((s) => fc.tuple(...s.ids.slice(0, s.options).map((id) => fc.tuple(fc.constant(id), weight))).map((pairs) => {
          const total = pairs.reduce((sum, [, each]) => sum + each, 0);
          return [s.by, own(pairs.map(([id, each]): [string, number] => [id, each / total]))] as const;
        }))),
      )), ([w, ops, weights]) => {
        const stored = w.layers.flatMap(({ records }) => Object.keys(records));
        const has: [string, boolean][] = [
          ['defaultScope', w.defaultScope !== undefined], ['auto', w.auto !== undefined], ['starts auto', w.auto?.on === true], ['no default', w.noDefault], ['layers listed', w.holders !== undefined],
          ['selector stored', stored.includes('mode')], ['locks stored', stored.includes(LOCKS_RECORD)],
        ];
        for (const [what, isSo] of has) if (isSo) t.count(`a world with ${what}`);
        if (w.layers.length > 1) check(w, ops, own(weights));
        else if (!w.layers[0]!.readOnly) isAsBare(w, ops);
      }),
      runs(600),
    );
    for (const what of ['defaultScope', 'auto', 'starts auto', 'no default', 'layers listed', 'selector stored', 'locks stored']) t.atLeast(`a world with ${what}`, 30);
    for (const what of ['written', 'layer', 'reset of nothing', 'read what was written', 'as a bare cache', 'weighed', 'overrides', 'cascaded']) t.atLeast(what, 50);
    for (const what of ['locked', 'readOnly', 'reset', 'given up', 'put back below']) t.atLeast(what, 10);
    for (const what of ['turned auto', 'pinned', 'lock', 'unlock']) t.atLeast(what, 3);
    for (const what of ['value by a layer', 'auto', 'auto by a layer', 'proposed', 'default']) t.atLeast(`${what} read back`, 50);
  }, timeoutFor(600, 60));
});
