import { describe, expect, it, vi } from 'vitest';
import { createMenuController } from './controller';
import type { MenuColorEntry, MenuEntry, MenuNumberEntry, MenuTextEntry } from './entries';
import { keyStep } from './keys';
import { menuNumberText } from './numberText';
import { menuNumberCanStep } from './numberValues';

function setup(value: number | undefined | null = 8, extra: Partial<MenuNumberEntry> = {}) {
  const set = vi.fn();
  const zoom: MenuNumberEntry = { kind: 'number', key: 'zoom', label: 'Zoom', value: value ?? undefined, min: 2, max: 16, step: 1, set, ...extra };
  const entries: MenuEntry[] = [
    { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
    zoom,
    { kind: 'color', key: 'color', label: 'Color', value: '#336699' },
  ];
  const onClose = vi.fn();
  const c = createMenuController({ entries, onClose });
  return { c, zoom, set, onClose, entries };
}

describe('a number row', () => {
  it('reports no step for a disabled row, as spin takes none', () => {
    const { c, zoom } = setup(5, { disabled: true, min: 0, max: 10 });
    expect(menuNumberCanStep(zoom, 5, 1)).toBe(false);
    expect(menuNumberCanStep(zoom, 5, -1)).toBe(false);
    expect(c.spin(zoom, 'ArrowUp')).toBe(false);
    expect(menuNumberCanStep({ ...zoom, disabled: false }, 5, 1)).toBe(true);
  });

  it('reports a step for a blank row whenever the step lands on a number, as spin then writes one', () => {
    const { c, zoom, set } = setup(null, { min: undefined, max: 0 });
    expect(menuNumberCanStep(zoom, undefined, 1)).toBe(true);
    expect(c.spin(zoom, 'ArrowUp')).toBe(true);
    expect(set).toHaveBeenCalledWith(0);
    expect(c.numberValue(zoom)).toBe(0);
    expect(menuNumberCanStep(zoom, 0, 1)).toBe(false);
  });
  it('is a row the highlight lands on, and so is a color row', () => {
    const { c } = setup();
    c.key('ArrowDown');
    c.key('ArrowDown');
    expect(c.stack()).toEqual([1]);
    c.key('ArrowDown');
    expect(c.stack()).toEqual([2]);
  });

  it('steps with + and - while highlighted, writes each value, and stays open', () => {
    const { c, zoom, set, onClose } = setup();
    c.hover(0, 1);
    expect(c.key('+')).toBe(true);
    expect(c.key('+')).toBe(true);
    expect(set.mock.calls).toEqual([[9], [10]]);
    expect(c.numberValue(zoom)).toBe(10);
    expect(c.key('-')).toBe(true);
    expect(c.numberValue(zoom)).toBe(9);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('holds a value within its bounds, and writes nothing when a step goes nowhere', () => {
    const { c, zoom, set } = setup(16);
    c.hover(0, 1);
    c.key('=');
    expect(set).not.toHaveBeenCalled();
    c.setNumber(zoom, 40);
    expect(set).not.toHaveBeenCalled();
    c.setNumber(zoom, 0);
    expect(set).toHaveBeenLastCalledWith(2);
    expect(c.numberValue(zoom)).toBe(2);
  });

  it('tells subscribers when a value changes', () => {
    const { c, zoom } = setup();
    const heard = vi.fn();
    c.subscribe(heard);
    c.setNumber(zoom, 12);
    expect(heard).toHaveBeenCalled();
  });

  it('steps by the spin keys a field steps by', () => {
    const { c, zoom } = setup();
    expect(c.spin(zoom, 'PageUp')).toBe(true);
    expect(c.numberValue(zoom)).toBe(16);
    expect(c.spin(zoom, 'Home')).toBe(true);
    expect(c.numberValue(zoom)).toBe(2);
    expect(c.spin(zoom, 'x')).toBe(false);
  });

  it('does not step while disabled, and leaves + to typeahead off a number row', () => {
    const { c, set } = setup(8, { disabled: true });
    c.hover(0, 1);
    c.key('+');
    expect(set).not.toHaveBeenCalled();
    expect(keyStep(setup().entries, [0], '+').handled).toBe(false);
  });

  it('reports a spin key as not taken while disabled or once the menu has closed', () => {
    const off = setup(8, { disabled: true });
    expect(off.c.spin(off.zoom, 'ArrowUp')).toBe(false);
    const { c, zoom } = setup();
    expect(c.spin(zoom, 'ArrowUp')).toBe(true);
    c.key('Escape');
    expect(c.spin(zoom, 'ArrowUp')).toBe(false);
  });

  it('chooses nothing on Enter, and closes on nothing but a dismissal', () => {
    const { c, set, onClose } = setup();
    c.hover(0, 1);
    c.key('Enter');
    c.press(0, 1);
    c.press(0, 2);
    expect(onClose).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it('lands an unknown value on its lower bound at the first step either way', () => {
    const { c, zoom } = setup(null);
    expect(c.numberValue(zoom)).toBeUndefined();
    c.spin(zoom, 'ArrowUp');
    expect(c.numberValue(zoom)).toBe(2);
    const down = setup(null);
    down.c.spin(down.zoom, 'ArrowDown');
    expect(down.c.numberValue(down.zoom)).toBe(2);
  });
});

describe('an endless number row', () => {
  it('keeps the infinity its endless end stands for, and steps one past its bound to reach it', () => {
    const { c, zoom, set } = setup(16, { endless: 'max' });
    c.setNumber(zoom, Infinity);
    expect(set).toHaveBeenLastCalledWith(Infinity);
    c.spin(zoom, 'ArrowDown');
    expect(c.numberValue(zoom)).toBe(16);
    c.spin(zoom, 'ArrowUp');
    expect(c.numberValue(zoom)).toBe(Infinity);
  });
});

describe('menuNumberText', () => {
  it('reads infinity as the row\'s word for it, with no unit after it', () => {
    expect(menuNumberText(Infinity, { suffix: 'ms', infinity: 'never' })).toBe('never');
    expect(menuNumberText(Infinity, { suffix: 'ms' })).toBe('∞');
  });

  it('reads a value with its unit, and a dash for none', () => {
    expect(menuNumberText(8, { suffix: '×' })).toBe('8×');
    expect(menuNumberText(0.25)).toBe('0.25');
    expect(menuNumberText(undefined, { suffix: '×' })).toBe('—');
  });

  it('writes the value in the locale it is given, en-US by default', () => {
    expect(menuNumberText(1234.5, { suffix: 'ms' }, 'de-DE')).toBe('1234,5ms');
    expect(menuNumberText(0.25, {}, 'ar-EG')).toBe('٠٫٢٥');
    expect(menuNumberText(0.25, {}, 'not a locale!')).toBe('0.25');
  });
});

describe('a text row', () => {
  function text(extra: Partial<MenuTextEntry> = {}) {
    const set = vi.fn();
    const name: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set, ...extra };
    const onClose = vi.fn();
    const c = createMenuController({ entries: [{ kind: 'item', key: 'cut', label: 'Cut', run: () => {} }, name], onClose });
    return { c, name, set, onClose };
  }

  it('cuts what it holds to a maxLength a redraw shortens, and still writes that cut text', () => {
    const { c, name, set } = text({ value: '', maxLength: 12 });
    c.setText(name, 'abcdef');
    const tighter: MenuTextEntry = { ...name, maxLength: 3 };
    c.setEntries([tighter]);
    expect(c.textValue(tighter)).toBe('abc');
    expect(set).toHaveBeenCalledTimes(1);
    c.setText(tighter, 'abc');
    expect(set).toHaveBeenLastCalledWith('abc');
    c.setText(tighter, 'abc');
    expect(set).toHaveBeenCalledTimes(2);
  });
  it('is a row the highlight lands on, and Enter on it neither chooses nor closes', () => {
    const { c, onClose } = text();
    c.key('ArrowDown');
    c.key('ArrowDown');
    expect(c.stack()).toEqual([1]);
    c.key('Enter');
    c.press(0, 1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('holds what was set while the menu is open, writes it once, and tells subscribers', () => {
    const { c, name, set } = text();
    const heard = vi.fn();
    c.subscribe(heard);
    expect(c.textValue(name)).toBe('Layer 1');
    c.setText(name, 'Layer 2');
    c.setText(name, 'Layer 2');
    expect(set.mock.calls).toEqual([['Layer 2']]);
    expect(c.textValue(name)).toBe('Layer 2');
    expect(heard).toHaveBeenCalledOnce();
  });

  it('reads no value as an empty field: writing an empty string over none is no change, over a value it is', () => {
    const none = text({ value: undefined });
    none.c.setText(none.name, '');
    expect(none.set).not.toHaveBeenCalled();
    expect(none.c.textValue(none.name)).toBeUndefined();
    const { c, name, set } = text();
    c.setText(name, '');
    expect(set.mock.calls).toEqual([['']]);
  });

  it('writes nothing while disabled or once the menu has closed', () => {
    const off = text({ disabled: true });
    off.c.setText(off.name, 'x');
    expect(off.set).not.toHaveBeenCalled();
    const { c, name, set } = text();
    c.key('Escape');
    c.setText(name, 'x');
    expect(set).not.toHaveBeenCalled();
  });
});

describe('a value row whose setter throws', () => {
  it('keeps the value it held, and passes a retry of the same value to the setter', () => {
    let refuse = true;
    const set = vi.fn((v: string) => { if (refuse) throw new Error(`no ${v}`); });
    const name: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: 'a', set };
    const c = createMenuController({ entries: [name], onClose: () => {} });
    expect(() => c.setText(name, 'b')).toThrow('no b');
    expect(c.textValue(name)).toBe('a');
    refuse = false;
    c.setText(name, 'b');
    expect(set).toHaveBeenCalledTimes(2);
    expect(c.textValue(name)).toBe('b');
  });
});

describe('a color row', () => {
  function color(extra: Partial<MenuColorEntry> = {}) {
    const set = vi.fn();
    const fill: MenuColorEntry = { kind: 'color', key: 'fill', label: 'Fill', value: '#336699', set, ...extra };
    const onClose = vi.fn();
    const c = createMenuController({ entries: [{ kind: 'item', key: 'cut', label: 'Cut', run: () => {} }, fill], onClose });
    return { c, fill, set, onClose };
  }

  it('holds what was set while the menu is open, writes it once, and tells subscribers', () => {
    const { c, fill, set, onClose } = color();
    const heard = vi.fn();
    c.subscribe(heard);
    expect(c.colorValue(fill)).toBe('#336699');
    c.setColor(fill, '#ff0000');
    c.setColor(fill, '#ff0000');
    expect(set.mock.calls).toEqual([['#ff0000']]);
    expect(c.colorValue(fill)).toBe('#ff0000');
    expect(heard).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('writes nothing without a set, while disabled, or once the menu has closed', () => {
    const readOnly = color({ set: undefined });
    readOnly.c.setColor(readOnly.fill, '#ff0000');
    expect(readOnly.c.colorValue(readOnly.fill)).toBe('#336699');
    const off = color({ disabled: true });
    off.c.setColor(off.fill, '#ff0000');
    expect(off.set).not.toHaveBeenCalled();
    const { c, fill, set } = color();
    c.key('Escape');
    c.setColor(fill, '#ff0000');
    expect(set).not.toHaveBeenCalled();
  });
});

describe("a value row's access letter", () => {
  it('highlights the row, where a number, text or color row has nothing to run', () => {
    const entries: MenuEntry[] = [
      { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
      { kind: 'number', key: 'zoom', label: 'Zoom', access: 'z', value: 8, set: () => {} },
      { kind: 'text', key: 'name', label: 'Name', access: 'n', value: 'a', set: () => {} },
      { kind: 'color', key: 'fill', label: 'Fill', access: 'f', value: '#336699' },
    ];
    const onClose = vi.fn();
    const c = createMenuController({ entries, onClose });
    expect(c.key('z')).toBe(true);
    expect(c.stack()).toEqual([1]);
    c.key('n');
    expect(c.stack()).toEqual([2]);
    c.key('F');
    expect(c.stack()).toEqual([3]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves a disabled one alone, as a disabled item', () => {
    const entries: MenuEntry[] = [
      { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
      { kind: 'number', key: 'zoom', label: 'Zoom', access: 'z', value: 8, disabled: true, set: () => {} },
    ];
    const c = createMenuController({ entries, onClose: () => {}, highlightFirst: true });
    c.key('z');
    expect(c.stack()).toEqual([0]);
  });
});

describe('Enter and Space on a color row', () => {
  it('ask to edit it only when it has a set', () => {
    const onEdit = vi.fn();
    const entries: MenuEntry[] = [
      { kind: 'color', key: 'ro', label: 'Read-only', value: '#000000' },
      { kind: 'color', key: 'rw', label: 'Ink', value: '#000000', set: () => {} },
    ];
    const c = createMenuController({ entries, onClose: () => {}, onEdit, highlightFirst: true });
    expect(c.key('Enter')).toBe(true);
    expect(c.key(' ')).toBe(true);
    expect(onEdit).not.toHaveBeenCalled();
    c.key('ArrowDown');
    c.key('Enter');
    expect(onEdit).toHaveBeenCalledWith(0, 1);
  });
});

describe('beforeClose', () => {
  it('runs before a chosen item, while a value row still takes a write', () => {
    const calls: string[] = [];
    const name: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: 'a', set: (v) => { calls.push(`set ${v}`); } };
    const entries: MenuEntry[] = [name, { kind: 'item', key: 'go', label: 'Go', run: () => { calls.push('go'); } }];
    const c = createMenuController({ entries, onClose: () => calls.push('close'), beforeClose: () => c.setText(name, 'b') });
    c.press(0, 1);
    expect(calls).toEqual(['set b', 'close', 'go']);
  });

  it('closes once when the write it makes leads a subscriber to dismiss the menu again', () => {
    const calls: string[] = [];
    const name: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: 'a', set: (v) => { calls.push(`set ${v}`); } };
    const go: MenuEntry = { kind: 'item', key: 'go', label: 'Go', run: () => { calls.push('go'); } };
    const c = createMenuController({
      entries: [name, go], onClose: () => calls.push('close'),
      beforeClose: () => { calls.push('before'); c.setText(name, 'b'); },
    });
    let forwarded = false;
    c.subscribe(() => {
      if (forwarded) return;
      forwarded = true;
      expect(c.key('Tab')).toBe(false);
      c.press(0, 1);
      c.hover(0, 0);
    });
    c.key('Escape');
    expect(calls).toEqual(['before', 'set b', 'close']);
  });

  it('can be closed again when beforeClose throws', () => {
    let fail = true;
    const onClose = vi.fn();
    const c = createMenuController({
      entries: [{ kind: 'item', key: 'go', label: 'Go', run: () => {} }], onClose,
      beforeClose: () => { if (fail) throw new Error('no'); },
    });
    expect(() => c.key('Escape')).toThrow('no');
    expect(onClose).not.toHaveBeenCalled();
    fail = false;
    c.key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('collapse', () => {
  it('closes the panels past a level and keeps its highlight', () => {
    const entries: MenuEntry[] = [
      { kind: 'submenu', key: 'more', label: 'More', entries: [
        { kind: 'submenu', key: 'deep', label: 'Deep', entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }] },
      ] },
    ];
    const c = createMenuController({ entries, onClose: () => {} });
    c.key('ArrowDown');
    c.key('ArrowRight');
    c.key('ArrowRight');
    expect(c.stack()).toEqual([0, 0, 0]);
    c.collapse(1);
    expect(c.stack()).toEqual([0, 0]);
    c.collapse(0);
    expect(c.stack()).toEqual([0]);
    c.collapse(0);
    expect(c.stack()).toEqual([0]);
  });
});

describe('a number row that can be cleared', () => {
  it('is left with no value by clearNumber, and by Backspace or Delete while highlighted', () => {
    const clear = vi.fn();
    const { c, zoom, onClose } = setup(8, { clear });
    c.hover(0, 1);
    expect(c.key('Backspace')).toBe(true);
    expect(c.numberValue(zoom)).toBeUndefined();
    c.setNumber(zoom, 5);
    expect(c.key('Delete')).toBe(true);
    expect(c.clearNumber(zoom)).toBe(true);
    expect(clear).toHaveBeenCalledTimes(2);
    expect(c.numberValue(zoom)).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stays cleared through a redraw that brings the value it opened with', () => {
    const { c, zoom, entries } = setup(8, { clear: () => {} });
    c.clearNumber(zoom);
    const next = { ...zoom };
    c.setEntries([entries[0]!, next, entries[2]!]);
    expect(c.numberValue(next)).toBeUndefined();
  });

  it('refuses while disabled, without a clear, and once the menu has closed', () => {
    const clear = vi.fn();
    const off = setup(8, { clear, disabled: true });
    expect(off.c.clearNumber(off.zoom)).toBe(false);
    const plain = setup(8);
    plain.c.hover(0, 1);
    expect(plain.c.key('Backspace')).toBe(false);
    expect(plain.c.numberValue(plain.zoom)).toBe(8);
    const closed = setup(8, { clear });
    closed.c.key('Escape');
    expect(closed.c.clearNumber(closed.zoom)).toBe(false);
    expect(clear).not.toHaveBeenCalled();
  });
});

it('a text row holds what it wrote, cut to its maxLength', () => {
  const set = vi.fn();
  const name: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: 'abc', maxLength: 4, set };
  const c = createMenuController({ entries: [name], onClose: () => {} });
  c.setText(name, 'abc😀');
  expect(set).not.toHaveBeenCalled();
  c.setText(name, 'vwxyz');
  expect(set).toHaveBeenCalledExactlyOnceWith('vwxy');
  expect(c.textValue(name)).toBe('vwxy');
});
