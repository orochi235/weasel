import { describe, expect, it } from 'vitest';
import type { OpenMenu } from '@weasel-js/core';
import type { MenuEntry } from '@weasel-js/menu';
import type { HudKeyEvent } from '../widget';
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
      measure: (t) => t.length * 7, onChange: () => {},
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
