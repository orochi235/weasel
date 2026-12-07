import { describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/core';
import type { MenuEntry } from '@weasel-js/menu';
import { createMenuWidget } from './menuWidget';
import type { HudKeyEvent } from '../widget';

function widget(entries: MenuEntry[]) {
  const close = vi.fn();
  const open: OpenMenu = { seq: 1, source: 'keyboard', client: { x: 100, y: 100 }, entries };
  const w = createMenuWidget({
    open, close, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: (t) => t.length * 7, onChange: () => {},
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

  it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }])('a chord of Enter (%o) starts no edit', (mods) => {
    const set = vi.fn();
    const { w } = widget([textRow(set)]);
    w.onKey!(keydown('Enter', mods));
    expect(w.textInput!.read()).toBeNull();
  });
});
