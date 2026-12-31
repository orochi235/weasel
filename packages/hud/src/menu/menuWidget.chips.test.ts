import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/routing';
import type { MenuEntry, MenuNumberEntry } from '@weasel-js/menu';
import { REPEAT_DELAY_MS, REPEAT_EVERY_MS } from '@weasel-js/ui-input';
import type { HudKeyEvent } from '../widget';
import { THEME_METRICS as m, measureBy } from './menu.fixture';
import { createMenuWidget } from './menuWidget';
import { numberChips } from './valueRows';

const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});

function zoomRow(extra: Partial<MenuNumberEntry> = {}): MenuNumberEntry {
  return { kind: 'number', key: 'zoom', label: 'Zoom', value: 2, min: 0, max: 100, step: 1, set: vi.fn(), ...extra };
}

function widget(entries: MenuEntry[]) {
  const open: OpenMenu = { seq: 1, source: 'keyboard', client: { x: 100, y: 100 }, entries };
  return createMenuWidget({
    open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
}

/** The middle of the plus chip of a menu's first row. */
function plusAt(w: ReturnType<typeof widget>): { x: number; y: number } {
  const p = w.bounds;
  const chips = numberChips(p.width, m);
  return { x: p.x + chips.plus.x + chips.plus.width / 2, y: p.y + m.padY + m.rowHeight / 2 };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const hold = () => vi.advanceTimersByTime(REPEAT_DELAY_MS + REPEAT_EVERY_MS * 3);

describe('createMenuWidget held number chips', () => {
  it('ends a hold once a redraw takes its row away under a still pointer', () => {
    const row = zoomRow();
    const w = widget([row]);
    const at = plusAt(w);
    w.onPointer({ type: 'down', ...at, native: null });
    expect(row.set).toHaveBeenCalledTimes(1);
    w.setEntries([{ kind: 'item', key: 'other', label: 'Other', run: () => {} }]);
    hold();
    expect(row.set).toHaveBeenCalledTimes(1);
  });

  it('ends a hold once a redraw disables its row', () => {
    const row = zoomRow();
    const w = widget([row]);
    w.onPointer({ type: 'down', ...plusAt(w), native: null });
    w.setEntries([{ ...row, disabled: true }]);
    hold();
    expect(row.set).toHaveBeenCalledTimes(1);
  });

  it('ends a hold on a second press off the chips', () => {
    const row = zoomRow();
    const w = widget([row]);
    const at = plusAt(w);
    w.onPointer({ type: 'down', ...at, native: null });
    w.onPointer({ type: 'down', x: w.bounds.x + 10, y: at.y, native: null });
    hold();
    expect(row.set).toHaveBeenCalledTimes(1);
  });

  it('ends a hold once its submenu closes under a still pointer', () => {
    const row = zoomRow();
    const w = widget([{ kind: 'submenu', key: 'more', label: 'More', entries: [row] }]);
    const top = w.bounds;
    w.onKey!(keydown('ArrowRight'));
    const both = w.bounds;
    // The submenu opens beside its row, at the right of the panel it hangs from.
    const sub = { x: top.x + top.width, width: both.x + both.width - (top.x + top.width) };
    const chips = numberChips(sub.width, m);
    const at = { x: sub.x + chips.plus.x + chips.plus.width / 2, y: top.y + m.padY + m.rowHeight / 2 };
    w.onPointer({ type: 'down', ...at, native: null });
    expect(row.set).toHaveBeenCalledTimes(1);
    w.onKey!(keydown('ArrowLeft'));
    hold();
    expect(row.set).toHaveBeenCalledTimes(1);
  });

  it('runs no row a step chip drag is released over', () => {
    const row = zoomRow();
    const run = vi.fn();
    const w = widget([row, { kind: 'item', key: 'del', label: 'Delete', run }]);
    const at = plusAt(w);
    w.onPointer({ type: 'down', ...at, native: null });
    const below = { x: w.bounds.x + 20, y: at.y + m.rowHeight };
    w.onPointer({ type: 'move', ...below, native: null });
    w.onPointer({ type: 'up', ...below, native: null });
    expect(run).not.toHaveBeenCalled();
    w.onPointer({ type: 'down', ...below, native: null });
    w.onPointer({ type: 'up', ...below, native: null });
    expect(run).toHaveBeenCalledTimes(1);
  });
});
