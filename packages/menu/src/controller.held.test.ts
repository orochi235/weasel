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

describe.each(kinds)('a captured $name row, across redraws that drop and bring back rows', (k) => {
  const menu = (e: MenuEntry) => createMenuController({ entries: [e], onClose: () => {} });

  it('writes through its own setter once the row it was redrawn as is removed', () => {
    const calls: string[] = [];
    const first = k.row(k.opened, () => calls.push('first'));
    const c = menu(first);
    c.setEntries([k.row(k.opened, () => calls.push('second'))]);
    c.setEntries([]);
    k.write(c, first, k.typed);
    expect(calls).toEqual(['first']);
  });

  it('is itself again once shown again after its replacement went', () => {
    const calls: string[] = [];
    const first = k.row(k.opened, () => calls.push('first'));
    const c = menu(first);
    c.setEntries([k.row(k.opened, () => calls.push('second'))]);
    c.setEntries([]);
    c.setEntries([first]);
    k.write(c, first, k.typed);
    expect(calls).toEqual(['first']);
    expect(k.read(c, first)).toBe(k.typed);
  });

  it('keeps writing through itself in one submenu when another submenu redraws the same object as a disabled row', () => {
    const set = vi.fn();
    const shared = k.row(k.opened, set);
    const sub = (key: string, e: MenuEntry): MenuEntry => ({ kind: 'submenu', key, label: key, entries: [e] });
    const c = createMenuController({ entries: [sub('a', shared), sub('b', shared)], onClose: () => {} });
    k.write(c, shared, k.typed);
    const off = k.row(k.opened, set, { disabled: true });
    c.setEntries([sub('a', shared), sub('b', off)]);
    expect(k.read(c, off)).toBe(k.typed);
    k.write(c, shared, k.opened);
    expect(set).toHaveBeenLastCalledWith(k.opened);
    expect(k.read(c, shared)).toBe(k.opened);
    expect(k.read(c, off)).toBe(k.typed);
  });

  it('follows the open submenu\'s occurrence when every occurrence was redrawn as a different row', () => {
    const calls: string[] = [];
    const shared = k.row(k.opened, () => calls.push('shared'));
    const sub = (key: string, e: MenuEntry): MenuEntry => ({ kind: 'submenu', key, label: key, entries: [e] });
    const c = createMenuController({ entries: [sub('a', shared), sub('b', shared)], onClose: () => {} });
    c.press(0, 1);
    c.setEntries([sub('a', k.row(k.opened, () => calls.push('a'))), sub('b', k.row(k.opened, () => calls.push('b')))]);
    k.write(c, shared, k.typed);
    expect(calls).toEqual(['b']);
  });
});

describe('a number row whose setter redraws', () => {
  it('holds what it held before a write its setter rejects after tightening the row\'s bounds', () => {
    let c!: MenuController;
    let redrawn: MenuNumberEntry | undefined;
    const row = (max: number, set: (v: number) => void): MenuNumberEntry => ({ kind: 'number', key: 'v', label: 'V', value: 10, min: 0, max, set });
    const first = row(100, () => {
      redrawn = row(50, () => {});
      c.setEntries([redrawn]);
      throw new Error('rejected');
    });
    c = createMenuController({ entries: [first], onClose: () => {} });
    expect(() => c.setNumber(first, 80)).toThrow('rejected');
    expect(c.numberValue(redrawn!)).toBe(10);
  });

  it('delivers a clamped value once, though its setter redraws the row unchanged', () => {
    const calls: number[] = [];
    let c!: MenuController;
    const row = (max: number): MenuNumberEntry => ({
      kind: 'number', key: 'zoom', label: 'Zoom', value: 10, min: 0, max,
      set: (v) => { calls.push(v); c.setEntries([row(max)]); },
    });
    const opened = row(100);
    c = createMenuController({ entries: [opened], onClose: () => {} });
    c.setNumber(opened, 80);
    const narrowed = row(50);
    c.setEntries([narrowed]);
    expect(c.numberValue(narrowed)).toBe(50);
    c.setNumber(narrowed, 50);
    c.setNumber(narrowed, 50);
    expect(calls).toEqual([80, 50]);
  });
});
