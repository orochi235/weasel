import { describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/routing';
import type { MenuEntry } from '@weasel-js/menu';
import { createMenuWidget } from './menuWidget';
import type { HudKeyEvent } from '../widget';
import { measureBy } from './menu.fixture';

function widget(entries: MenuEntry[]) {
  const close = vi.fn();
  const open: OpenMenu = { seq: 1, source: 'keyboard', client: { x: 100, y: 100 }, entries };
  const w = createMenuWidget({
    open, close, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
  return { w, close };
}

function keydown(key: string, mods: Partial<HudKeyEvent> = {}): HudKeyEvent {
  return {
    type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    repeat: false, native: null, ...mods,
  };
}

const textRow = (set: (v: string) => void): MenuEntry => ({ kind: 'text', key: 'name', label: 'Name', value: 'abc', set });

describe('createMenuWidget keys on a text row', () => {
  it('Tab while typing keeps what was typed and closes the menu', () => {
    const set = vi.fn();
    const { w, close } = widget([textRow(set)]);
    w.onKey!(keydown('Enter'));
    w.onKey!(keydown('x'));
    w.onKey!(keydown('Tab'));
    expect(set).toHaveBeenCalledExactlyOnceWith('abcx');
    expect(close).toHaveBeenCalled();
  });

  it('Space starts typing into a highlighted text row, as Enter does', () => {
    const set = vi.fn();
    const { w } = widget([textRow(set)]);
    w.onKey!(keydown(' '));
    w.onKey!(keydown('x'));
    w.onKey!(keydown('Enter'));
    expect(set).toHaveBeenCalledExactlyOnceWith('abcx');
  });

  it('gives Space to a search that it still finds a row for, starting no edit', () => {
    const set = vi.fn(), run = vi.fn();
    const { w } = widget([
      { kind: 'text', key: 'fill', label: 'Fill color', value: '', set }, { kind: 'item', key: 'stop', label: 'F stop', run },
    ]);
    w.onKey!(keydown('f'));
    w.onKey!(keydown(' '));
    expect(w.textInput!.read()).toBeNull();
    expect(w.accessibleTree!.read().children!.map((n) => n.active ?? false)).toEqual([false, true]);
  });

  it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }])('a chord of Enter (%o) starts no edit', (mods) => {
    const set = vi.fn();
    const { w } = widget([textRow(set)]);
    w.onKey!(keydown('Enter', mods));
    expect(w.textInput!.read()).toBeNull();
  });
});

it('Backspace on a highlighted clearable number row clears it and leaves the menu open', () => {
  const clear = vi.fn();
  const { w, close } = widget([{ kind: 'number', key: 'n', label: 'N', value: 3, set: () => {}, clear }]);
  expect(w.onKey!(keydown('Backspace'))).toBe(true);
  expect(clear).toHaveBeenCalledOnce();
  expect(close).not.toHaveBeenCalled();
});
