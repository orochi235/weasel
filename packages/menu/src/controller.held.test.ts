import { describe, expect, it, vi } from 'vitest';
import { createMenuController, type MenuController } from './controller';
import type { MenuColorEntry, MenuEntry, MenuNumberEntry, MenuTextEntry } from './entries';

/** One kind of value row, read and written through the controller as a host would. */
interface Kind<E extends MenuEntry, T> {
  name: string;
  row(value: T, set: (v: T) => void, extra?: { disabled?: true }): E;
  read(c: MenuController, e: E): T | undefined;
  write(c: MenuController, e: E, v: T): void;
  opened: T;
  typed: T;
}

const number: Kind<MenuNumberEntry, number> = {
  name: 'number',
  row: (value, set, extra) => ({ kind: 'number', key: 'v', label: 'V', value, min: 0, max: 100, set, ...extra }),
  read: (c, e) => c.numberValue(e), write: (c, e, v) => c.setNumber(e, v), opened: 10, typed: 80,
};
const text: Kind<MenuTextEntry, string> = {
  name: 'text',
  row: (value, set, extra) => ({ kind: 'text', key: 'v', label: 'V', value, set, ...extra }),
  read: (c, e) => c.textValue(e), write: (c, e, v) => c.setText(e, v), opened: 'a', typed: 'b',
};
const color: Kind<MenuColorEntry, string> = {
  name: 'color',
  row: (value, set, extra) => ({ kind: 'color', key: 'v', label: 'V', value, set, ...extra }),
  read: (c, e) => c.colorValue(e), write: (c, e, v) => c.setColor(e, v), opened: '#000000', typed: '#ff0000',
};

const kinds = [number, text, color] as unknown as Kind<MenuEntry, unknown>[];

describe.each(kinds)('a captured $name row', (k) => {
  const menu = (e: MenuEntry) => createMenuController({ entries: [e], onClose: () => {} });

  it('writes through the row two redraws put in its place', () => {
    const calls: string[] = [];
    const first = k.row(k.opened, () => calls.push('first'));
    const c = menu(first);
    const second = k.row(k.opened, () => calls.push('second'));
    c.setEntries([second]);
    const third = k.row(k.opened, (v) => calls.push(`third ${String(v)}`));
    c.setEntries([third]);
    k.write(c, first, k.typed);
    expect(calls).toEqual([`third ${String(k.typed)}`]);
    expect(k.read(c, third)).toBe(k.typed);
    expect(k.read(c, first)).toBe(k.typed);
  });

  it('takes no write once a redraw disables its row', () => {
    const set = vi.fn();
    const first = k.row(k.opened, set);
    const c = menu(first);
    const off = k.row(k.opened, set, { disabled: true });
    c.setEntries([off]);
    k.write(c, first, k.typed);
    expect(set).not.toHaveBeenCalled();
    expect(k.read(c, off)).toBe(k.opened);
  });

  it('still writes through its own setter once a redraw removes its row', () => {
    const set = vi.fn();
    const first = k.row(k.opened, set);
    const c = menu(first);
    c.setEntries([]);
    k.write(c, first, k.typed);
    expect(set).toHaveBeenCalledWith(k.typed);
  });

  it('does not keep a value its setter rejected after redrawing the row', () => {
    let c!: MenuController;
    let redrawn: MenuEntry | undefined;
    const first = k.row(k.opened, () => {
      redrawn = k.row(k.opened, () => {});
      c.setEntries([redrawn]);
      throw new Error('rejected');
    });
    c = menu(first);
    expect(() => k.write(c, first, k.typed)).toThrow('rejected');
    expect(k.read(c, redrawn!)).toBe(k.opened);
  });
});
