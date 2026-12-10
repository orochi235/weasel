import type { MenuColorEntry, MenuTextEntry } from './entries';

/** A row whose value the menu holds while it is open: what it opened with, and what writes it. */
interface Held<T> { value: T | undefined; disabled?: boolean; set?(value: T): void }

/** Rows that remember what was set while the menu is open: what each holds now, and how it is written. */
export function createHeld<E extends Held<T>, T>(changed: () => void, closed: () => boolean) {
  const held = new Map<E, T>();
  const valueOf = (e: E): T | undefined => (held.has(e) ? held.get(e) : e.value);
  /** Whether the row takes `value`: false while it is disabled, without a `set`, or once the menu has closed. */
  const write = (e: E, value: T): boolean => {
    if (closed() || e.disabled || !e.set) return false;
    if (value === valueOf(e)) return true;
    const had = held.has(e);
    const was = held.get(e);
    // Held before the setter runs, so a host that reads the row back from inside it sees the new value.
    held.set(e, value);
    try {
      e.set(value);
    } catch (err) {
      if (had) held.set(e, was as T);
      else held.delete(e);
      throw err;
    }
    changed();
    return true;
  };
  return { valueOf, write };
}

/** The text and color rows of one open menu: what each holds now, and how it is written. */
export interface MenuHeldValues {
  textValue(e: MenuTextEntry): string | undefined;
  setText(e: MenuTextEntry, value: string): void;
  colorValue(e: MenuColorEntry): string | undefined;
  setColor(e: MenuColorEntry, value: string): void;
}

/** Text and color rows that remember what was set while the menu is open, as a menu's number rows do. */
export function createHeldValues(changed: () => void, closed: () => boolean): MenuHeldValues {
  const text = createHeld<MenuTextEntry, string>(changed, closed);
  const color = createHeld<MenuColorEntry, string>(changed, closed);
  return {
    textValue: text.valueOf,
    setText: (e, value) => { text.write(e, value); },
    colorValue: color.valueOf,
    setColor: (e, value) => { color.write(e, value); },
  };
}
