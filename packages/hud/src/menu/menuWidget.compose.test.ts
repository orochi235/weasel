import { describe, expect, it } from 'vitest';
import type { OpenMenu } from '@weasel-js/routing';
import type { MenuEntry } from '@weasel-js/menu';
import type { HudDrawCtx, HudKeyEvent } from '../widget';
import { THEME, measureBy } from './menu.fixture';
import { createMenuWidget } from './menuWidget';

const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});

describe('createMenuWidget pressing a text row mid-composition', () => {
  it('puts the caret where the press lands in the text as drawn, composition included', () => {
    const row: MenuEntry = { kind: 'text', key: 'name', label: 'N', value: 'a'.repeat(20), set: () => {} };
    const open: OpenMenu = { seq: 1, source: 'keyboard', client: { x: 100, y: 100 }, entries: [row] };
    const w = createMenuWidget({
      open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
      measure: measureBy((t) => t.length * 7), onChange: () => {},
    });
    w.onKey!(keydown('Enter'));
    for (let i = 0; i < 10; i++) w.onKey!(keydown('ArrowLeft'));
    w.textInput!.compose('XXXX');
    const before = w.textInput!.read()!.rect;
    const y = before.y + before.height / 2;
    // The middle of the composition: the caret is drawn 1px right of its end, and each character is 7px wide.
    const x = before.x - 1 - 2 * 7;
    w.onPointer({ type: 'down', x, y, native: null });
    w.onPointer({ type: 'up', x, y, native: null });
    expect(w.textInput!.read()!.rect.x).toBe(before.x);
  });
});

describe('createMenuWidget text input after a reflow', () => {
  it('tells the text input its caret moved when a draw lays the panel out again', () => {
    const row: MenuEntry = { kind: 'text', key: 'name', label: 'Name', value: 'abc', set: () => {} };
    const open: OpenMenu = { seq: 1, source: 'keyboard', client: { x: 100, y: 100 }, entries: [row] };
    const w = createMenuWidget({
      open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
      measure: measureBy((t) => t.length * 20), onChange: () => {},
    });
    w.onKey!(keydown('Enter'));
    const before = w.textInput!.read()!.rect;
    const heard: number[] = [];
    w.textInput!.subscribe(() => { heard.push(w.textInput!.read()!.rect.x); });
    w.draw({ dims: { width: 800, height: 600 }, defaultFont: 'Inter', tokens: THEME, color: () => undefined } as never as HudDrawCtx);
    const after = w.textInput!.read()!.rect;
    expect(after.x).not.toBe(before.x);
    expect(heard).toEqual([after.x]);
  });
});

it('replaces the original selection after a press elsewhere during composition', () => {
  const writes: string[] = [];
  const row: MenuEntry = { kind: 'text', key: 'name', label: 'Name', value: 'abcd', set: (text) => writes.push(text) };
  const w = createMenuWidget({
    open: { seq: 1, source: 'keyboard', client: { x: 100, y: 100 }, entries: [row] },
    close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
  w.onKey!(keydown('Enter'));
  w.onKey!({ ...keydown('ArrowLeft'), shiftKey: true });
  w.textInput!.compose('X');
  const caret = w.textInput!.read()!.rect;
  const x = caret.x - 22;
  const y = caret.y + caret.height / 2;
  w.onPointer({ type: 'down', x, y, native: null });
  w.onPointer({ type: 'up', x, y, native: null });
  w.textInput!.insert('Y');
  w.onKey!(keydown('Enter'));
  expect(writes).toEqual(['abcY']);
});
