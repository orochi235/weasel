import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MenuEntry } from '@weasel-js/menu';
import type { HudDrawCtx, HudKeyEvent } from '../widget';
import { THEME, THEME_METRICS as m, measureBy } from './menu.fixture';
import { createMenuWidget, type MenuWidget } from './menuWidget';
import { numberChips } from './valueRows';

const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});
const type = (w: MenuWidget, ...keys: string[]) => { for (const k of keys) w.onKey!(keydown(k)); };
const item = (key: string, run: () => void = () => {}): MenuEntry => ({ kind: 'item', key, label: key, run });
const text = (key: string, set: (v: string) => void): MenuEntry => ({ kind: 'text', key, label: key, value: 'abc', set });
const sub = (key: string, entries: MenuEntry[]): MenuEntry => ({ kind: 'submenu', key, label: key, entries });

function widget(entries: MenuEntry[], height = 600) {
  return createMenuWidget({
    open: { seq: 1, source: 'keyboard', client: { x: 100, y: 0 }, entries }, close: () => {},
    toCanvas: (p) => p, canvasSize: () => ({ width: 800, height }), measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
}

/** Press and release row `index` of the first panel, whose rows are all one height. */
function click(w: MenuWidget, index: number): void {
  const at = { x: w.bounds.x + 20, y: w.bounds.y + m.padY + m.rowHeight * (index + 0.5) };
  w.onPointer({ type: 'down', ...at, native: null });
  w.onPointer({ type: 'up', ...at, native: null });
}

const ctx = { dims: { width: 800, height: 600 }, defaultFont: 'Inter', tokens: THEME, color: () => undefined } as never as HudDrawCtx;

afterEach(() => { vi.useRealTimers(); });

describe('a HUD menu redrawn while one of its rows is in use', () => {
  it('keeps a draft in its own submenu when a sibling holds a row of the same key', () => {
    const first = vi.fn(), second = vi.fn();
    const entries = () => [sub('a', [text('name', first)]), sub('b', [text('name', second)])];
    const w = widget(entries());
    type(w, 'ArrowDown', 'ArrowRight', 'Enter', 'x');
    w.setEntries(entries());
    expect(first).not.toHaveBeenCalled();
    type(w, 'y', 'Enter');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledExactlyOnceWith('abcxy');
  });

  it('ends a chip hold when a sibling submenu puts a row of the same key under the pointer', () => {
    vi.useFakeTimers();
    const opacity = (set: (v: number) => void): MenuEntry => ({ kind: 'number', key: 'opacity', label: 'Opacity', value: 5, set });
    const a = vi.fn(), b = vi.fn();
    // Each submenu is as tall as the canvas, so both sit at its top.
    const rest = () => Array.from({ length: 20 }, (_, i) => item(`i${i}`));
    const w = widget([sub('a', [opacity(a), ...rest()]), sub('b', [opacity(b), ...rest()])], 240);
    const top = w.bounds;
    type(w, 'ArrowRight');
    const x = top.x + top.width, width = w.bounds.x + w.bounds.width - x;
    const plus = numberChips(width, m).plus;
    w.onPointer({ type: 'down', x: x + plus.x + plus.width / 2, y: m.padY + m.rowHeight / 2, native: null });
    expect(a).toHaveBeenCalledTimes(1);
    type(w, 'ArrowLeft', 'ArrowDown', 'ArrowRight');
    vi.advanceTimersByTime(2000);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
  });

  it('keeps a chip hold on its redrawn row', () => {
    vi.useFakeTimers();
    const before = vi.fn(), after = vi.fn();
    const zoom = (set: (v: number) => void): MenuEntry => ({ kind: 'number', key: 'zoom', label: 'Zoom', value: 5, set });
    const w = widget([zoom(before)]);
    const plus = numberChips(w.bounds.width, m).plus;
    w.onPointer({ type: 'down', x: w.bounds.x + plus.x + plus.width / 2, y: m.padY + m.rowHeight / 2, native: null });
    w.setEntries([zoom(after)]);
    vi.advanceTimersByTime(2000);
    expect(before).toHaveBeenCalledTimes(1);
    expect(after.mock.calls[0]).toEqual([7]);
  });

  it('chooses the row pressed when the edit it ends inserts a row above it', () => {
    const wrong = vi.fn(), right = vi.fn(), after = vi.fn();
    let w: MenuWidget;
    const redrawn = () => [text('name', after), item('new', wrong), item('cut', right)];
    w = widget([text('name', () => w.setEntries(redrawn())), item('cut', right)]);
    type(w, 'Enter', 'x');
    click(w, 1);
    expect(wrong).not.toHaveBeenCalled();
    expect(right).toHaveBeenCalledTimes(1);
  });

  it('types into the text row pressed when the edit it ends redraws the menu', () => {
    const title = vi.fn();
    let w: MenuWidget;
    w = widget([text('name', () => w.setEntries([text('name', () => {}), item('new'), text('title', title)])), text('title', () => {})]);
    type(w, 'Enter', 'x');
    click(w, 1);
    expect(w.textInput!.read()).toMatchObject({ label: 'title', rect: { y: m.padY + 2 * m.rowHeight } });
    type(w, 'End', 'z', 'Enter');
    expect(title).toHaveBeenCalledExactlyOnceWith('abcz');
  });

  it.each([
    ['takes the pressed row away', (w: MenuWidget) => w.setEntries([text('name', () => {}), item('other')])],
    ['closes the menu', (w: MenuWidget) => w.dispose()],
  ])('presses nothing when the edit it ends %s', (_, redraw) => {
    let w: MenuWidget;
    w = widget([text('name', () => redraw(w)), text('title', () => {})]);
    type(w, 'Enter', 'x');
    click(w, 1);
    expect(w.textInput!.read()).toBeNull();
  });

  it('draws the redrawn rows when the edit they end throws from its setter', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const w = widget([text('name', () => { throw new Error('rejected'); }), item('cut')]);
    type(w, 'Enter', 'x');
    const revision = w.deps!(ctx)[0];
    w.setEntries([item('a'), item('b'), item('c'), item('d')]);
    expect(w.bounds.height).toBe(2 * m.padY + 4 * m.rowHeight);
    expect(w.deps!(ctx)[0]).not.toBe(revision);
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
  });

  it('asks for a redraw when Enter commits to a setter that throws', () => {
    const w = widget([text('name', () => { throw new Error('rejected'); })]);
    type(w, 'Enter', 'x');
    const revision = w.deps!(ctx)[0];
    expect(() => type(w, 'Enter')).toThrow('rejected');
    expect(w.deps!(ctx)[0]).not.toBe(revision);
  });
});
