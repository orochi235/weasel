import { describe, expect, it, vi } from 'vitest';
import { createMenuController } from './controller';
import type { MenuColorEntry, MenuEntry, MenuNumberEntry, MenuSubmenuEntry, MenuTextEntry } from './entries';

const item = (key: string, run = () => {}): MenuEntry => ({ kind: 'item', key, label: key, run });
const sub = (key: string, entries: MenuEntry[]): MenuEntry => ({ kind: 'submenu', key, label: key, entries });

function setup(entries: MenuEntry[]) {
  const onClose = vi.fn();
  const c = createMenuController({ entries, onClose });
  return { c, onClose };
}

describe('setEntries', () => {
  it('drops a typeahead search when the redraw removes the row it highlighted', () => {
    const { c } = setup([item('save'), item('cut')]);
    c.key('s');
    expect(c.stack()).toEqual([0]);
    c.setEntries([item('open'), item('settings')]);
    expect(c.stack()).toEqual([null]);
    c.key('o');
    expect(c.stack()).toEqual([0]);
  });

  it('keeps a typeahead search when the row it highlighted survives the redraw', () => {
    const { c } = setup([item('save'), item('sort'), item('cut')]);
    c.key('s');
    c.setEntries([item('new'), item('save'), item('sort'), item('cut')]);
    expect(c.stack()).toEqual([1]);
    c.key('o');
    expect(c.stack()).toEqual([2]);
  });

  it('keeps the highlight on its row when rows are added above it', () => {
    const { c } = setup([item('a'), item('b')]);
    c.hover(0, 1);
    c.setEntries([item('new'), item('a'), item('b')]);
    expect(c.stack()).toEqual([2]);
    expect(c.entriesAt(0).map((e) => e.key)).toEqual(['new', 'a', 'b']);
  });

  it('keeps an open submenu and its highlight where their rows still exist', () => {
    const { c } = setup([item('a'), sub('arr', [item('x'), item('y')])]);
    c.press(0, 1);
    c.key('ArrowDown');
    c.key('ArrowDown');
    expect(c.stack()).toEqual([1, 1]);
    c.setEntries([sub('arr', [item('w'), item('x'), item('y')]), item('a')]);
    expect(c.stack()).toEqual([0, 2]);
    expect(c.entriesAt(1).map((e) => e.key)).toEqual(['w', 'x', 'y']);
  });

  it('falls back to the parent row when the highlighted submenu row is gone', () => {
    const { c } = setup([item('a'), sub('arr', [item('x'), item('y')])]);
    c.press(0, 1);
    c.key('ArrowDown');
    c.key('ArrowDown');
    c.setEntries([item('a'), sub('arr', [item('x')])]);
    expect(c.stack()).toEqual([1]);
  });

  it('closes a submenu whose row is gone, and drops a top-level highlight whose row is gone', () => {
    const { c } = setup([item('a'), sub('arr', [item('x')])]);
    c.press(0, 1);
    c.setEntries([item('a')]);
    expect(c.stack()).toEqual([null]);
  });

  it('closes a submenu whose row is now disabled, keeping the row highlighted', () => {
    const { c } = setup([item('a'), sub('arr', [item('x')])]);
    c.press(0, 1);
    c.setEntries([item('a'), { kind: 'submenu', key: 'arr', label: 'arr', disabled: true, entries: [item('x')] }]);
    expect(c.stack()).toEqual([1]);
  });

  it('chooses from the new entries afterward', () => {
    const ran: string[] = [];
    const { c, onClose } = setup([item('a', () => ran.push('old'))]);
    c.hover(0, 0);
    c.setEntries([item('a', () => ran.push('new'))]);
    c.key('Enter');
    expect(ran).toEqual(['new']);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('tells subscribers, and does nothing once the menu is closed', () => {
    const { c } = setup([item('a')]);
    const heard = vi.fn();
    c.subscribe(heard);
    c.setEntries([item('a'), item('b')]);
    expect(heard).toHaveBeenCalledTimes(1);
    c.key('Escape');
    c.setEntries([item('z')]);
    expect(c.entriesAt(0).map((e) => e.key)).toEqual(['a', 'b']);
  });

  it('keeps the values set while the menu is open on their rows', () => {
    const set = vi.fn();
    const zoom = (): MenuNumberEntry => ({ kind: 'number', key: 'zoom', label: 'Zoom', value: 8, set });
    const name = (): MenuTextEntry => ({ kind: 'text', key: 'name', label: 'Name', value: 'a', set: () => {} });
    const opened = name();
    const { c } = setup([zoom(), sub('more', [opened])]);
    c.key('ArrowDown');
    c.key('+');
    c.key('+');
    c.setText(opened, 'b');
    const redrawn = [zoom(), name()] as const;
    c.setEntries([redrawn[0], sub('more', [redrawn[1]])]);
    expect(c.numberValue(redrawn[0])).toBe(10);
    expect(c.textValue(redrawn[1])).toBe('b');
    c.key('+');
    expect(set).toHaveBeenLastCalledWith(11);
  });

  it('takes a redrawn row\'s own value over a held one when it differs from what the row opened with', () => {
    const zoom = (value: number): MenuNumberEntry => ({ kind: 'number', key: 'zoom', label: 'Zoom', value, set: () => {} });
    const opened = zoom(8);
    const { c } = setup([opened]);
    c.setNumber(opened, 10);
    const redrawn = zoom(12);
    c.setEntries([redrawn]);
    expect(c.numberValue(redrawn)).toBe(12);
  });

  it('hands onCarry each row that is still there, by submenu, before any subscriber hears the redraw', () => {
    const rows = () => [sub('a', [item('x')]), sub('b', [item('x'), item('gone')])];
    const before = rows(), after = rows().map((e) => (e.kind === 'submenu' ? { ...e, entries: e.entries.slice(0, 1) } : e));
    const heard: unknown[] = [];
    const c = createMenuController({ entries: before, onClose: () => {}, onCarry: (carried) => heard.push(carried) });
    c.subscribe(() => heard.push('redrawn'));
    c.setEntries(after);
    const inside = (es: MenuEntry[], i: number) => (es[i] as MenuSubmenuEntry).entries[0]!;
    expect(heard).toEqual([new Map([
      [before[0], after[0]], [inside(before, 0), inside(after, 0)], [before[1], after[1]], [inside(before, 1), inside(after, 1)],
    ]), 'redrawn']);
    expect((heard[0] as Map<MenuEntry, MenuEntry>).get(inside(before, 1))).toBe(inside(after, 1));
  });

  it('holds an edited number within the bounds a redraw narrows, and writes that value when the host asks for it', () => {
    const set = vi.fn();
    const zoom = (max: number): MenuNumberEntry => ({ kind: 'number', key: 'zoom', label: 'Zoom', value: 10, max, set });
    const opened = zoom(100);
    const { c } = setup([opened]);
    c.setNumber(opened, 80);
    const narrowed = zoom(50);
    c.setEntries([narrowed]);
    expect(c.numberValue(narrowed)).toBe(50);
    expect(set.mock.calls).toEqual([[80]]);
    c.setNumber(narrowed, 50);
    expect(set.mock.calls).toEqual([[80], [50]]);
    c.setNumber(narrowed, 50);
    expect(set).toHaveBeenCalledTimes(2);
  });

  it('keeps an endless infinity the redrawn row still allows', () => {
    const zoom = (max: number): MenuNumberEntry => ({ kind: 'number', key: 'zoom', label: 'Zoom', value: 10, max, endless: 'max', set: () => {} });
    const opened = zoom(100);
    const { c } = setup([opened]);
    c.setNumber(opened, Infinity);
    const narrowed = zoom(50);
    c.setEntries([narrowed]);
    expect(c.numberValue(narrowed)).toBe(Infinity);
  });

  it('pairs a row redrawn as another kind by its key, as the highlight follows it, without moving a held value onto it', () => {
    const before = [item('more'), { kind: 'text', key: 'name', label: 'Name', value: undefined, set: () => {} } as MenuTextEntry];
    const heard: Map<MenuEntry, MenuEntry>[] = [];
    const c = createMenuController({ entries: before, onClose: () => {}, onCarry: (carried) => heard.push(new Map(carried)) });
    c.hover(0, 0);
    c.setText(before[1] as MenuTextEntry, 'typed');
    const asNumber: MenuNumberEntry = { kind: 'number', key: 'name', label: 'Name', value: undefined, set: () => {} };
    const after = [sub('more', [item('x')]), asNumber];
    c.setEntries(after);
    expect(c.stack()).toEqual([0]);
    expect(heard[0]!.get(before[0]!)).toBe(after[0]);
    expect(heard[0]!.get(before[1]!)).toBe(asNumber);
    expect(c.numberValue(asNumber)).toBeUndefined();
  });

  it('carries a held color and its live setter from a color row to the picker drawn in its place, and back', () => {
    const calls: string[] = [];
    const color = (tag: string): MenuColorEntry => ({ kind: 'color', key: 'fill', label: 'Fill', value: '#000000', set: (v) => calls.push(`${tag} ${v}`) });
    const picker = (edits: MenuColorEntry): MenuEntry => ({ kind: 'submenu', key: 'fill', label: 'Fill', edits, entries: [item('red')] });
    const opened = color('opened');
    const heard: Map<MenuEntry, MenuEntry>[] = [];
    const c = createMenuController({ entries: [opened], onClose: () => {}, onCarry: (carried) => heard.push(new Map(carried)) });
    c.setColor(opened, '#ff0000');
    const edited = color('edited');
    const drawn = picker(edited);
    c.setEntries([drawn]);
    expect(c.colorValue(edited)).toBe('#ff0000');
    expect(c.colorValue(opened)).toBe('#ff0000');
    expect(heard[0]!.get(opened)).toBe(drawn);
    c.setColor(opened, '#00ff00');
    expect(calls).toEqual(['opened #ff0000', 'edited #00ff00']);
    const plain = color('plain');
    c.setEntries([plain]);
    expect(c.colorValue(plain)).toBe('#00ff00');
    c.setColor(opened, '#0000ff');
    expect(calls.at(-1)).toBe('plain #0000ff');
  });

  it('carries the color held for a row between the row and a picker that edits it', () => {
    const color = (value: string): MenuColorEntry => ({ kind: 'color', key: 'fill', label: 'Fill', value, set: () => {} });
    const picker = (edits: MenuColorEntry): MenuEntry => ({ kind: 'submenu', key: 'fill', label: 'Fill', edits, entries: [item('red')] });
    const opened = color('#000000');
    const { c } = setup([sub('a', [picker(color('#000000'))]), sub('b', [picker(opened)])]);
    c.setColor(opened, '#ff0000');
    const again = color('#000000'), other = color('#000000');
    c.setEntries([sub('a', [picker(other)]), sub('b', [picker(again)])]);
    expect([c.colorValue(other), c.colorValue(again)]).toEqual(['#000000', '#ff0000']);
    const plain = color('#000000');
    c.setEntries([sub('b', [plain])]);
    expect(c.colorValue(plain)).toBe('#ff0000');
    const newer = color('#00ff00');
    c.setEntries([sub('b', [picker(newer)])]);
    expect(c.colorValue(newer)).toBe('#00ff00');
  });
});
