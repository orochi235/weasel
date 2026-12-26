import { codePointFloor } from '@weasel-js/registry';
import type { MenuColorEntry, MenuTextEntry } from './entries';

/** A row whose value the menu holds while it is open: what it opened with, and what writes it. */
interface Held<T> { kind: string; value: T | undefined; disabled?: boolean; set?(value: T): void }

/** Rows that remember what was set while the menu is open: what each holds now, and how it is written. A row is
 *  named by the entry a caller captured, which a redraw may since have replaced: each of these acts on the row that
 *  entry is now, followed through every redraw, or on the entry itself where its row is gone. */
export function createHeld<E extends Held<T>, T>(
  changed: () => void, closed: () => boolean, fit?: (row: E, value: T | undefined) => T | undefined,
  /** Whether two values read as one on the row, so writing one over the other is no change. Default `===`. */
  same: (a: T | undefined, b: T | undefined) => boolean = (a, b) => a === b,
) {
  let held = new Map<E, T | undefined>();
  /** Rows whose held value the host was never told, since `fit` changed it in a redraw: a write of it still runs. */
  let untold = new Set<E>();
  /** Each replaced row to the row a redraw put in its place, of the same kind. */
  const forward = new WeakMap<E, E>();
  /** The row `e` is now. */
  const live = (e: E): E => {
    let at = e;
    const seen = new Set<E>();
    for (let next = forward.get(at); next !== undefined && !seen.has(next); next = forward.get(at)) {
      seen.add(at);
      at = next;
    }
    return at;
  };
  const heldValue = (e: E): T | undefined => {
    const at = live(e);
    return held.has(at) ? held.get(at) : at.value;
  };
  /** Whether the row takes `value`, which `run` writes to the row as it is now: false while it is disabled, with no
   *  `run`, or once the menu has closed. */
  const put = (e: E, value: T | undefined, run: (at: E) => (() => void) | undefined): boolean => {
    const at = live(e);
    const write = run(at);
    if (closed() || at.disabled || !write) return false;
    if (same(value, heldValue(at)) && !untold.has(at)) return true;
    const had = held.has(at);
    const was = held.get(at);
    // Held before the setter runs, so a host that reads the row back from inside it sees the new value.
    held.set(at, value);
    try {
      write();
    } catch (err) {
      // The setter may have redrawn the menu: undo on the row that holds the value now, if it still holds this one.
      const now = live(at);
      if (held.has(now) && Object.is(held.get(now), value)) {
        if (had) held.set(now, was);
        else held.delete(now);
      }
      throw err;
    }
    untold.delete(at);
    changed();
    return true;
  };
  const write = (e: E, value: T): boolean => put(e, value, (at) => at.set && (() => at.set!(value)));
  /** {@link put} of no value. */
  const clear = (e: E, run: (at: E) => (() => void) | undefined): boolean => put(e, undefined, run);
  /** The entries are redrawn: each held value moves to the row its own is redrawn as, unless that row is of another
   *  kind, or brings a value other than the one its own opened with, which is newer than the one held. A moved value is
   *  `fit` to its new row; one that changes is not yet the host's, so its next write still reaches `set`. */
  const carry = (moved: ReadonlyMap<object, object>): void => {
    for (const to of moved.values()) forward.delete(to as E);
    for (const [from, to] of moved) {
      if (from !== to && (to as E).kind === (from as E).kind) forward.set(from as E, to as E);
    }
    const next = new Map<E, T | undefined>();
    const nextUntold = new Set<E>();
    for (const [e, v] of held) {
      const to = moved.get(e) as E | undefined;
      if (!to || to.kind !== e.kind || !Object.is(to.value, e.value)) continue;
      const fitted = fit ? fit(to, v) : v;
      next.set(to, fitted);
      if (untold.has(e) || !Object.is(fitted, v)) nextUntold.add(to);
    }
    held = next;
    untold = nextUntold;
  };
  return { heldValue, write, clear, carry, live };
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
): MenuHeldValues & { carry(moved: ReadonlyMap<object, object>): void } {
  // A text row holding no value shows an empty field, so '' over none is no change; over a real value it is a write.
  // A redraw that shortens its maxLength cuts what it holds as a write would, without writing it.
  const text = createHeld<MenuTextEntry, string>(changed, closed, fitText, (a, b) => (a ?? '') === (b ?? ''));
  const color = createHeld<MenuColorEntry, string>(changed, closed);
  return {
    textValue: text.heldValue,
    setText: (e, value) => { text.write(e, fitText(text.live(e), value)); },
    colorValue: color.heldValue,
    setColor: (e, value) => { color.write(e, value); },
    carry: (moved) => { text.carry(moved); color.carry(moved); },
  };
}
