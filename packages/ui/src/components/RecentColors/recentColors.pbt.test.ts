/**
 * Stateful property test of the recent-colors store: two stores on one storage and key, one subscribed and one
 * not, each with its own limit, recording single colors and gradients' runs in every spelling, clearing, reopening at
 * another limit, over storage that refuses writes on command. Checked against a model of what each store holds and
 * what storage holds: every step checks each list, that the subscribed store's unchanged list is the same array and
 * emits nothing, what storage holds, and that it never outgrows the largest limit asked for.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally, timeoutFor } from '../../pbt.fixture';
import { createRecentColorsStore, normalizeRecentColor, type RecentColorsStore } from './recentColors';

const RUNS = 150;
const KEY = 'recent';

/** One spelling of the model's: hex of any length to lowercase `#rrggbbaa`, anything else trimmed. */
function spelling(raw: string): string | null {
  const s = raw.trim();
  if (s === '') return null;
  if (!s.startsWith('#')) return s;
  const h = s.slice(1);
  if (!/^[0-9a-f]+$/i.test(h) || ![3, 4, 6, 8].includes(h.length)) return s.toLowerCase();
  const full = h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
  return `#${full.length === 6 ? `${full}ff` : full}`.toLowerCase();
}

const hexDigit = fc.constantFrom(...'0123456789abcdefABCDEF');
const color = fc.oneof(
  fc.constantFrom(3, 4, 6, 8).chain((n) => fc.array(hexDigit, { minLength: n, maxLength: n })).map((d) => `#${d.join('')}`),
  fc.constantFrom('#fff', '#FFFFFF', '#ffffffff', '#f00', '#ff0000', ' #f00 ', '#F00F'),
  fc.constantFrom('red', 'Red', ' red', 'rgb(0 0 0)', '', '   ', '#zz', '#12345', 'transparent', '__proto__'),
);

/** Which store a command acts on: 0 is subscribed, 1 is not. */
type Who = 0 | 1;
interface Held { held: string[]; unsaved: boolean; limit: number }
interface Model { stores: [Held, Held]; stored: string | null; refuse: boolean; widest: number }
interface Fake { text: string | null; refuse: boolean; getItem(k: string): string | null; setItem(k: string, v: string): void }
interface Real { stores: [RecentColorsStore, RecentColorsStore]; storage: Fake; emits: number; off: () => void }

const tl = tally();

function fake(): Fake {
  return {
    text: null,
    refuse: false,
    getItem(k) { return k === KEY ? this.text : null; },
    setItem(k, v) { if (this.refuse) throw new Error('quota'); if (k === KEY) this.text = v; },
  };
}

function headOf(colors: readonly string[], rest: readonly string[], limit: number): string[] {
  const out: string[] = [];
  for (const c of [...colors, ...rest]) {
    if (out.length >= limit) break;
    const s = spelling(c);
    if (s !== null && !out.includes(s)) out.push(s);
  }
  return out;
}

function storedList(m: Model): string[] {
  try {
    const p: unknown = m.stored === null ? [] : JSON.parse(m.stored);
    return Array.isArray(p) ? headOf(p.filter((c): c is string => typeof c === 'string'), [], Infinity) : [];
  } catch { return []; }
}

/** What a store builds on: storage's list, unless a failed write left it colors storage lacks. */
const freshOf = (m: Model, h: Held): string[] => (h.unsaved ? h.held : storedList(m));
const shown = (h: Held): string[] => h.held.slice(0, h.limit);
const same = (a: readonly string[], b: readonly string[]): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Run `act` on the real stores and `step` on the model, then check every shared fact. */
function settle(m: Model, r: Real, step: () => void, act: () => void): void {
  const was = r.stores[0].get();
  const wasShown = shown(m.stores[0]);
  const emits = r.emits;
  step();
  act();
  // The subscribed store follows every write; the other catches up when read.
  for (const h of m.stores) h.held = freshOf(m, h);
  const changed = !same(shown(m.stores[0]), wasShown);
  expect(r.stores[0].get()).toEqual(shown(m.stores[0]));
  expect(r.emits - emits).toBe(changed ? 1 : 0);
  if (!changed) expect(r.stores[0].get()).toBe(was);
  expect(r.stores[1].get()).toEqual(shown(m.stores[1]));
  expect(r.storage.text).toBe(m.stored);
  expect(storedList(m).length).toBeLessThanOrEqual(m.widest);
}

/** The model's write by store `h`: tried when storage's list differs, or after a failed write. */
function write(m: Model, h: Held, next: string[]): void {
  if (h.unsaved || !same(storedList(m), next)) {
    if (m.refuse) { h.unsaved = true; tl.count('refused write'); }
    else { m.stored = JSON.stringify(next); h.unsaved = false; tl.count('write'); }
  } else tl.count('unwritten');
  h.held = next;
}

class Record implements fc.Command<Model, Real> {
  constructor(readonly who: Who, readonly colors: string | string[]) {}
  check = () => true;
  run(m: Model, r: Real): void {
    const list = typeof this.colors === 'string' ? [this.colors] : this.colors;
    if (list.length > 1) tl.count('run');
    const h = m.stores[this.who];
    settle(m, r, () => {
      const base = freshOf(m, h);
      write(m, h, headOf(list, base, Math.max(h.limit, base.length)));
    }, () => r.stores[this.who].record(this.colors));
    if (shown(h).length === h.limit) tl.count('full');
    if (m.stores[0].limit !== m.stores[1].limit && storedList(m).length > Math.min(m.stores[0].limit, m.stores[1].limit)) tl.count('kept past a limit');
  }
  toString = () => `record(${this.who}, ${JSON.stringify(this.colors)})`;
}

class Clear implements fc.Command<Model, Real> {
  constructor(readonly who: Who) {}
  check = () => true;
  run(m: Model, r: Real): void {
    settle(m, r, () => write(m, m.stores[this.who], []), () => r.stores[this.who].clear());
  }
  toString = () => `clear(${this.who})`;
}

class Refuse implements fc.Command<Model, Real> {
  constructor(readonly on: boolean) {}
  check = () => true;
  run(m: Model, r: Real): void { m.refuse = this.on; r.storage.refuse = this.on; }
  toString = () => `refuse(${this.on})`;
}

class Reopen implements fc.Command<Model, Real> {
  constructor(readonly who: Who, readonly limit: number) {}
  check = () => true;
  run(m: Model, r: Real): void {
    const store = createRecentColorsStore({ storage: r.storage, key: KEY, limit: this.limit });
    if (this.who === 0) {
      r.off();
      r.off = store.subscribe(() => { r.emits++; });
    }
    r.stores[this.who] = store;
    m.stores[this.who] = { held: storedList(m), unsaved: false, limit: this.limit };
    m.widest = Math.max(m.widest, this.limit);
    expect(store.get()).toEqual(shown(m.stores[this.who]));
    tl.count('reopen');
  }
  toString = () => `reopen(${this.who}, ${this.limit})`;
}

describe('recent colors store', () => {
  it('matches a model of two stores on one key and their storage', async () => {
    const who = fc.constantFrom<Who>(0, 1);
    const commands = fc.commands([
      fc.tuple(who, color).map(([w, c]) => new Record(w, c)),
      fc.tuple(who, fc.array(color, { maxLength: 5 })).map(([w, cs]) => new Record(w, cs)),
      who.map((w) => new Clear(w)),
      fc.boolean().map((on) => new Refuse(on)),
      fc.tuple(who, fc.integer({ min: 1, max: 6 })).map(([w, n]) => new Reopen(w, n)),
    ], { maxCommands: 40 });
    const limit = fc.integer({ min: 1, max: 6 });
    await fc.assert(fc.property(limit, limit, commands, (la, lb, cmds) => {
      const storage = fake();
      const real: Real = {
        stores: [createRecentColorsStore({ storage, key: KEY, limit: la }), createRecentColorsStore({ storage, key: KEY, limit: lb })],
        storage,
        emits: 0,
        off: () => {},
      };
      real.off = real.stores[0].subscribe(() => { real.emits++; });
      const model: Model = {
        stores: [{ held: [], unsaved: false, limit: la }, { held: [], unsaved: false, limit: lb }],
        stored: null,
        refuse: false,
        widest: Math.max(la, lb),
      };
      fc.modelRun(() => ({ model, real }), cmds);
      real.off();
    }), runs(RUNS));
    for (const k of ['write', 'refused write', 'unwritten', 'reopen', 'full', 'run', 'kept past a limit']) tl.atLeast(k, 30);
  }, timeoutFor(RUNS, 10));

  it('spells a color the way the model does', async () => {
    await fc.assert(fc.property(color, (c) => { expect(normalizeRecentColor(c)).toBe(spelling(c)); }), runs(300));
  }, timeoutFor(300, 1));
});

describe('recent colors store over foreign storage', () => {
  it('reads whatever storage holds without throwing, keeping its strings', async () => {
    const anything = fc.oneof(fc.json(), fc.string(), fc.array(fc.oneof(color, fc.integer(), fc.constant(null))).map((a) => JSON.stringify(a)));
    await fc.assert(fc.property(anything, fc.integer({ min: 1, max: 6 }), (text, limit) => {
      const storage = fake();
      storage.text = text;
      const store = createRecentColorsStore({ storage, key: KEY, limit });
      let held: unknown;
      try { held = JSON.parse(text); } catch { held = null; }
      const want = Array.isArray(held) ? headOf(held.filter((c): c is string => typeof c === 'string'), [], limit) : [];
      expect(store.get()).toEqual(want);
    }), runs(300));
  }, timeoutFor(300, 1));
});
