import { describe, expect, it } from 'vitest';
import type { OpenMenu } from '@weasel-js/routing';
import type { MenuEntry } from '@weasel-js/menu';
import { THEME_METRICS as m, measureBy } from './menu.fixture';
import { createMenuWidget } from './menuWidget';

const entries: MenuEntry[] = [
  { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
  { kind: 'item', key: 'del', label: 'Delete', run: () => {}, disabled: true },
];

function widget() {
  const open: OpenMenu = { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries };
  return createMenuWidget({
    open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
}

describe('createMenuWidget cursor', () => {
  it('shows a pointer over a row a click acts on, and the default over a disabled one', () => {
    const w = widget();
    const x = w.bounds.x + 20;
    const rowY = (i: number) => w.bounds.y + m.padY + m.rowHeight * (i + 0.5);
    expect(w.cursorAt!(x, rowY(0))).toBe('pointer');
    expect(w.cursorAt!(x, rowY(1))).toBe('default');
  });
});
