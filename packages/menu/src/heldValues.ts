import { codePointFloor } from '@weasel-js/registry';
import type { MenuColorEntry, MenuTextEntry } from './entries';

/** A row whose value the menu holds while it is open: what it opened with, and what writes it. */
interface Held<T> { kind: string; value: T | undefined; disabled?: boolean; set?(value: T): void }

/** What a row holds: a value set while the menu is open (`has`), and whether the host was never told it. */
interface HeldState<T> { has: boolean; value: T | undefined; untold: boolean }

/** A write whose setter is running: what each row it reached held before it, to restore should the setter throw. */
interface Pending<E, T> { prior: HeldState<T>; rows: Row<E, T>[] }

/** One live row: the entry drawn for it now, what it holds, and the write in flight on it, if any. Every entry that
 *  stood for the row points here, and this points only at the current entry. `gen` is the redraw it is live in. */
interface Row<E, T> extends HeldState<T> { entry: E; gen: number; pending?: Pending<E, T> }

/** A redraw as {@link createHeld}'s `carry` takes it: every occurrence of an old row paired with its new row, the row
 *  each old one means now, and every row the new entries show. */
export interface HeldCarryInput {
  pairs: readonly (readonly [object, object])[];
  resolved: ReadonlyMap<object, object>;
  shown: Iterable<object>;
}

/** A row holding nothing for `entry`, live in redraw `at`. */
function makeRow<E extends object, T>(rowOf: WeakMap<E, Row<E, T>>, entry: E, at: number): Row<E, T> {
  const row: Row<E, T> = { entry, gen: at, has: false, value: undefined, untold: false };
  rowOf.set(entry, row);
  return row;
}

/** The entries are redrawn. A row moves to the row its entry is redrawn as where that is the one its entry means
 *  now (`resolved`), and every other occurrence's replacement starts a row of its own holding the same; a shown row
 *  no row was carried to is itself, holding nothing; every other row is gone. What is held moves along unless the new
 *  row is of another kind, or brings a value other than the one its own opened with, which is newer than the one
 *  held. A moved value is `fit` to its new row; one that changes is not yet the host's, so its next write still
 *  reaches `set`. */
function carryRows<E extends Held<T>, T>(
  rowOf: WeakMap<E, Row<E, T>>, was: number, kind: E['kind'], fit: ((row: E, value: T | undefined) => T | undefined) | undefined,
  { pairs, resolved, shown }: HeldCarryInput,
): void {
  const gen = was + 1;
  const make = (entry: E, at: number) => makeRow(rowOf, entry, at);
  const mine = (e: object): e is E => (e as E).kind === kind;
  const live = (e: E): Row<E, T> | undefined => {
    const row = rowOf.get(e);
    return row && row.gen === was ? row : undefined;
  };
  // Every source read before any row moves, so a row redrawn as one that was itself redrawn reads what it held.
  const moves = pairs.flatMap(([from, to]) => {
    if (!mine(from) || !mine(to)) return [];
    const row = live(from) ?? make(from, was);
    const held: HeldState<T> & { pending?: Pending<E, T> } = { has: row.has, value: row.value, untold: row.untold, pending: row.pending };
    return [{ from, to, row, held, keeps: resolved.get(from) === to }];
  });
  // The pair a captured entry follows goes first, an entry staying where it was ahead of all, so a row moves before
  // any copy takes the new row's place.
  const rank = (m: { from: E; to: E; keeps: boolean }) => (m.keeps ? (m.from === m.to ? 2 : 1) : 0);
  moves.sort((a, b) => rank(b) - rank(a));
  const placed = new Map<E, Row<E, T>>();
  for (const { from, to, row: own, held, keeps } of moves) {
    const there = placed.get(to);
    if (there) {
      // Two rows redrawn as one entry object: the entry that meant the other now means this one.
      if (keeps) rowOf.set(from, there);
      continue;
    }
    const row = keeps && own.gen === was ? own : make(to, gen);
    placed.set(to, row);
    row.gen = gen;
    row.entry = to;
    rowOf.set(to, row);
    if (!held.has || !Object.is(to.value, from.value)) {
      row.has = false;
      row.value = undefined;
      row.untold = false;
      row.pending = undefined;
      continue;
    }
    const value = fit ? fit(to, held.value) : held.value;
    row.has = true;
    row.value = value;
    row.untold = held.untold || !Object.is(value, held.value);
    row.pending = held.pending;
    if (held.pending && row !== own) held.pending.rows.push(row);
  }
  for (const e of shown) {
    if (!mine(e) || placed.has(e)) continue;
    // Shown before as itself and carried nowhere else: still its own row. Anything else shown starts afresh.
    const row = live(e);
    if (row && row.entry === e) row.gen = gen;
    else make(e, gen);
  }
}

/** Rows that remember what was set while the menu is open, of one `kind`: what each holds now, and how it is written.
 *  A row is named by the entry a caller captured, which a redraw may since have replaced: each of these acts on the row
 *  that entry is now, followed through every redraw, or on the entry itself where its row is gone. */
export function createHeld<E extends Held<T>, T>(
  kind: E['kind'], changed: () => void, closed: () => boolean, fit?: (row: E, value: T | undefined) => T | undefined,
  /** Whether two values read as one on the row, so writing one over the other is no change. Default `===`. */
  same: (a: T | undefined, b: T | undefined) => boolean = (a, b) => a === b,
) {
  /** Each entry to the row it stands for. A row not carried into the latest redraw is gone, and an entry whose row is
   *  gone stands for a row of its own, as a captured entry of a row that is gone acts on itself. */
  const rowOf = new WeakMap<E, Row<E, T>>();
  let gen = 0;
  /** The row `e` stands for now. */
  const rowFor = (e: E): Row<E, T> => {
    const row = rowOf.get(e);
    return row && row.gen === gen ? row : makeRow(rowOf, e, gen);
  };
  const read = (row: Row<E, T>): T | undefined => (row.has ? row.value : row.entry.value);
  /** `prior` put back on `row`, its value fit to the row as it is now: a value that fit changes is still untold. */
  const restore = (row: Row<E, T>, prior: HeldState<T>): void => {
    const value = prior.has && fit ? fit(row.entry, prior.value) : prior.value;
    row.has = prior.has;
    row.value = value;
    row.untold = prior.untold || !Object.is(value, prior.value);
    row.pending = undefined;
  };
  const heldValue = (e: E): T | undefined => read(rowFor(e));
  /** Whether the row takes `value`, which `run` writes to the row as it is now: false while it is disabled, with no
   *  `run`, or once the menu has closed. */
  const put = (e: E, value: T | undefined, run: (at: E) => (() => void) | undefined): boolean => {
    const row = rowFor(e);
    const write = run(row.entry);
    if (closed() || row.entry.disabled || !write) return false;
    if (same(value, read(row)) && !row.untold) return true;
    const pending: Pending<E, T> = { prior: { has: row.has, value: row.value, untold: row.untold }, rows: [row] };
    // Held and told before the setter runs, so a host that reads the row back from inside it sees the new value, and
    // a redraw it makes carries the value as delivered.
    row.has = true;
    row.value = value;
    row.untold = false;
    row.pending = pending;
    let threw = true;
    try {
      write();
      threw = false;
    } finally {
      // Every row the write reached, a redraw inside the setter included, and still holding it rather than a nested
      // later write or a newer declared value: undone on a throw, settled otherwise.
      for (const r of pending.rows) {
        if (r.pending !== pending) continue;
        if (threw) restore(r, pending.prior);
        else r.pending = undefined;
      }
    }
    changed();
    return true;
  };
  const write = (e: E, value: T): boolean => put(e, value, (at) => at.set && (() => at.set!(value)));
  /** {@link put} of no value. */
  const clear = (e: E, run: (at: E) => (() => void) | undefined): boolean => put(e, undefined, run);
  const carry = (input: HeldCarryInput): void => { carryRows(rowOf, gen++, kind, fit, input); };
  return { heldValue, write, clear, carry, live: (e: E): E => rowFor(e).entry };
}

/** The text and color rows of one open menu: what each holds now, and how it is written. */
export interface MenuHeldValues {
  textValue(e: MenuTextEntry): string | undefined;
  setText(e: MenuTextEntry, value: string): void;
  colorValue(e: MenuColorEntry): string | undefined;
  setColor(e: MenuColorEntry, value: string): void;
}

/** `value` cut to `e`'s maxLength, on a code point boundary: how a write is cut, and a held value carried to it. */
function fitText(e: MenuTextEntry, value: string): string;
function fitText(e: MenuTextEntry, value: string | undefined): string | undefined;
function fitText(e: MenuTextEntry, value: string | undefined): string | undefined {
  return value === undefined || e.maxLength === undefined ? value : value.slice(0, codePointFloor(value, e.maxLength));
}

/** Text and color rows that remember what was set while the menu is open, as a menu's number rows do. */
export function createHeldValues(
  changed: () => void, closed: () => boolean,
): MenuHeldValues & { carry(moved: HeldCarryInput): void } {
  // A text row holding no value shows an empty field, so '' over none is no change; over a real value it is a write.
  // A redraw that shortens its maxLength cuts what it holds as a write would, without writing it.
  const text = createHeld<MenuTextEntry, string>('text', changed, closed, fitText, (a, b) => (a ?? '') === (b ?? ''));
  const color = createHeld<MenuColorEntry, string>('color', changed, closed);
  return {
    textValue: text.heldValue,
    setText: (e, value) => { text.write(e, fitText(text.live(e), value)); },
    colorValue: color.heldValue,
    setColor: (e, value) => { color.write(e, value); },
    carry: (moved) => { text.carry(moved); color.carry(moved); },
  };
}
