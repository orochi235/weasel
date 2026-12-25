import { codePointFloor } from '@weasel-js/registry';
import type { MenuColorEntry, MenuTextEntry } from './entries';

/** A row whose value the menu holds while it is open: what it opened with, and what writes it. */
interface Held<T> { kind: string; value: T | undefined; disabled?: boolean; set?(value: T): void }

/** Rows that remember what was set while the menu is open: what each holds now, and how it is written. */
export function createHeld<E extends Held<T>, T>(changed: () => void, closed: () => boolean) {
  let held = new Map<E, T | undefined>();
  const heldValue = (e: E): T | undefined => (held.has(e) ? held.get(e) : e.value);
  /** Whether the row takes `value`, which `run` writes: false while it is disabled, with no `run`, or once the menu
   *  has closed. */
  const put = (e: E, value: T | undefined, run: (() => void) | undefined): boolean => {
    if (closed() || e.disabled || !run) return false;
    if (value === heldValue(e)) return true;
    const had = held.has(e);
    const was = held.get(e);
    // Held before the setter runs, so a host that reads the row back from inside it sees the new value.
    held.set(e, value);
    try {
      run();
    } catch (err) {
      if (had) held.set(e, was);
      else held.delete(e);
      throw err;
    }
    changed();
    return true;
  };
  const write = (e: E, value: T): boolean => put(e, value, e.set && (() => e.set!(value)));
  /** {@link put} of no value. */
  const clear = (e: E, run: (() => void) | undefined): boolean => put(e, undefined, run);
  /** The entries are redrawn: each held value moves to the row its own is redrawn as, unless that row is of another
   *  kind, or brings a value other than the one its own opened with, which is newer than the one held. */
  const carry = (moved: ReadonlyMap<object, object>): void => {
    const next = new Map<E, T | undefined>();
    for (const [e, v] of held) {
      const to = moved.get(e) as E | undefined;
      if (to && to.kind === e.kind && Object.is(to.value, e.value)) next.set(to, v);
    }
    held = next;
  };
  return { heldValue, write, clear, carry };
}

/** The text and color rows of one open menu: what each holds now, and how it is written. */
export interface MenuHeldValues {
  textValue(e: MenuTextEntry): string | undefined;
  setText(e: MenuTextEntry, value: string): void;
  colorValue(e: MenuColorEntry): string | undefined;
  setColor(e: MenuColorEntry, value: string): void;
}

/** Text and color rows that remember what was set while the menu is open, as a menu's number rows do. */
export function createHeldValues(
  changed: () => void, closed: () => boolean,
): MenuHeldValues & { carry(moved: ReadonlyMap<object, object>): void } {
  const text = createHeld<MenuTextEntry, string>(changed, closed);
  const color = createHeld<MenuColorEntry, string>(changed, closed);
  return {
    textValue: text.heldValue,
    setText: (e, value) => { text.write(e, e.maxLength === undefined ? value : value.slice(0, codePointFloor(value, e.maxLength))); },
    colorValue: color.heldValue,
    setColor: (e, value) => { color.write(e, value); },
    carry: (moved) => { text.carry(moved); color.carry(moved); },
  };
}
