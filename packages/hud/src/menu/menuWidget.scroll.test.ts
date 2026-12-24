import { describe, expect, it, vi } from 'vitest';
import type { MenuColorEntry, MenuEntry } from '@weasel-js/menu';
import type { HudDrawCtx, HudKeyEvent } from '../widget';
import { scrollMark } from './menuScroll';
import { createMenuWidget } from './menuWidget';
import { THEME_METRICS as m, measureBy, menuTokens } from './menu.fixture';

/** A menu taller than its canvas: the default 12-swatch color picker, opened on a canvas 240 px tall. */

const CANVAS = { width: 800, height: 240 };
const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});
const ctx = {
  dims: CANVAS, defaultFont: 'Inter', color: () => undefined,
  tokens: menuTokens({ '--wzl-surface-popover': '#222', '--wzl-fg': '#eee', '--wzl-fg-muted': '#888', '--wzl-border': '#444' }),
} as never as HudDrawCtx;

function openPicker() {
  const row: MenuColorEntry = { kind: 'color', key: 'fill', label: 'Fill', value: '#336699', set: vi.fn() };
  const w = createMenuWidget({
    open: { seq: 1, source: 'pointer', client: { x: 100, y: 20 }, entries: [row] }, close: vi.fn(),
    toCanvas: (p) => p, canvasSize: () => CANVAS, measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
  const type = (keys: readonly string[]) => { for (const k of keys) w.onKey!(keydown(k)); };
  w.draw(ctx);
  type(['ArrowDown', 'ArrowRight']);
  w.draw(ctx);
  return { w, type };
}

/** A menu opened by keyboard whose one command lies below more separators than the canvas is tall. */
function openBelowRules() {
  const rules = Array.from({ length: 60 }, (_, i): MenuEntry => ({ kind: 'separator', key: `s${i}` }));
  return createMenuWidget({
    open: { seq: 1, source: 'keyboard', client: { x: 100, y: 20 }, entries: [...rules, { kind: 'item', key: 'cut', label: 'Cut', run: vi.fn() }] },
    close: vi.fn(), toCanvas: (p) => p, canvasSize: () => CANVAS, measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
}

/** Where the hex row's caret is, once typing into it has started: on the canvas, below the swatches. */
function expectHexOnCanvas(w: ReturnType<typeof openPicker>['w']): void {
  const typed = w.textInput!.read()!;
  expect(typed.label).toBe('Hex');
  expect(typed.rect.y).toBeGreaterThanOrEqual(0);
  expect(typed.rect.y + typed.rect.height).toBeLessThanOrEqual(CANVAS.height);
}

describe('a HUD menu taller than its canvas', () => {
  it('is held to the canvas', () => {
    const { w } = openPicker();
    expect(w.bounds.y).toBeGreaterThanOrEqual(0);
    expect(w.bounds.y + w.bounds.height).toBeLessThanOrEqual(CANVAS.height);
  });

  it('scrolls its lower rows into view as the arrow keys reach them', () => {
    const { w, type } = openPicker();
    // Twelve swatches, then the separator, which the keys skip, then the hex row.
    type(Array.from({ length: 12 }, () => 'ArrowDown'));
    type(['Enter']);
    expectHexOnCanvas(w);
  });

  it('scrolls its rows by the wheel, so a press lands on the row drawn under it', () => {
    const { w } = openPicker();
    const x = w.bounds.x + w.bounds.width - 20;
    w.onPointer({ type: 'wheel', x, y: 100, deltaX: 0, deltaY: 1000, native: null });
    w.draw(ctx);
    // Scrolled to its end, the picker's last row, the hex row, sits on its foot.
    const y = CANVAS.height - m.padY - m.rowHeight / 2;
    w.onPointer({ type: 'down', x, y, native: null });
    w.onPointer({ type: 'up', x, y, native: null });
    expectHexOnCanvas(w);
  });

  it('keeps the text input at the edge of the rows shown once its row is scrolled out of them', () => {
    const { w, type } = openPicker();
    type(['End', 'Enter']);
    const label = w.textInput!.read()!.label;
    const x = w.bounds.x + w.bounds.width - 20;
    const heard = vi.fn();
    w.textInput!.subscribe(heard);
    w.onPointer({ type: 'wheel', x, y: 100, deltaX: 0, deltaY: -1000, native: null });
    expect(heard).toHaveBeenCalled();
    const { rect, label: still } = w.textInput!.read()!;
    expect(still).toBe(label);
    expect(rect).toMatchObject({ y: CANVAS.height - scrollMark({ rect: w.bounds }, m) - 1, height: 1 });
  });

  it('shows the first row from the start when opened by keyboard, and leaves a later wheel scroll be', () => {
    const w = openBelowRules();
    const at = { x: 120, y: CANVAS.height - m.padY - m.rowHeight / 2 };
    expect(w.cursorAt!(at.x, at.y)).toBe('pointer');
    w.draw(ctx);
    expect(w.cursorAt!(at.x, at.y)).toBe('pointer');
    w.onPointer({ type: 'wheel', ...at, deltaX: 0, deltaY: -1000, native: null });
    w.draw(ctx);
    expect(w.cursorAt!(at.x, at.y)).toBe('default');
  });

  it('shows the first row in the theme it is first drawn in', () => {
    const w = openBelowRules();
    w.draw({ ...ctx, tokens: menuTokens({ '--wzl-control-h-sm': '80px' }) });
    expect(w.cursorAt!(120, CANVAS.height - m.padY - 70)).toBe('pointer');
  });

  it('keeps a row under the pointer, and the one a key highlights, on a canvas shorter than a row', () => {
    const short = { width: 800, height: 20 };
    const w = createMenuWidget({
      open: {
        seq: 1, source: 'pointer', client: { x: 100, y: 0 },
        entries: Array.from({ length: 10 }, (_, i): MenuEntry => ({ kind: 'item', key: `i${i}`, label: `i${i}`, run: () => {} })),
      },
      close: vi.fn(), toCanvas: (p) => p, canvasSize: () => short, measure: measureBy((t) => t.length * 7), onChange: () => {},
    });
    const draw = () => w.draw({ ...ctx, dims: short });
    const rowsShown = () => {
      const clip = draw().flatMap((d) => (d.kind === 'group' && d.clip?.kind === 'rect' ? [d.clip] : []))[0]!;
      expect(clip.height).toBeGreaterThanOrEqual(short.height / 2);
      return clip;
    };
    draw();
    w.onPointer({ type: 'wheel', x: 120, y: 10, deltaX: 0, deltaY: 3 * m.rowHeight, native: null });
    rowsShown();
    expect(w.cursorAt!(120, 10)).toBe('pointer');
    for (let i = 0; i < 4; i++) w.onKey!(keydown('ArrowDown'));
    const clip = rowsShown();
    const labels = draw().flatMap((d) => (d.kind === 'group' ? d.children : [])).flatMap((d) => (d.kind === 'text' ? [d] : []));
    const active = w.accessibleTree!.read().children!.find((n) => n.active)!;
    const label = labels.find((d) => d.runs.map((r) => r.text).join('') === active.label)!;
    expect(label.y + m.rowHeight / 2).toBeCloseTo(clip.y + clip.height / 2);
  });

  describe('with a submenu open', () => {
    const items = (key: string, n: number): MenuEntry[] =>
      Array.from({ length: n }, (_, i) => ({ kind: 'item', key: `${key}${i}`, label: `${key}${i}`, run: () => {} }));
    const more = (set: (v: string) => void): MenuEntry =>
      ({ kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'text', key: 'name', label: 'Name', value: 'abc', set }] });
    function openMore() {
      const set = vi.fn();
      const w = createMenuWidget({
        open: { seq: 1, source: 'keyboard', client: { x: 100, y: 20 }, entries: [more(set), ...items('i', 30)] }, close: vi.fn(),
        toCanvas: (p) => p, canvasSize: () => CANVAS, measure: measureBy((t) => t.length * 7), onChange: () => {},
      });
      const type = (...keys: string[]) => { for (const k of keys) w.onKey!(keydown(k)); };
      w.draw(ctx);
      type('ArrowRight');
      const wheel = (deltaY: number) => w.onPointer({ type: 'wheel', x: 120, y: 200, deltaX: 0, deltaY, native: null });
      const expanded = () => w.accessibleTree!.read().children!.find((n) => n.key === 'more')!.expanded;
      return { w, set, type, wheel, expanded };
    }

    it('closes it once its row is scrolled wholly out of sight, keeping what was typed in it', () => {
      const { w, set, type, wheel, expanded } = openMore();
      type('Enter', 'x');
      wheel(m.rowHeight / 4);
      expect(expanded()).toBe(true);
      wheel(200);
      expect(expanded()).toBe(false);
      expect(w.bounds.width).toBeLessThan(300);
      expect(set).toHaveBeenCalledExactlyOnceWith('abcx');
    });

    it('closes it when a redraw moves its row out of sight', () => {
      const { w, set, expanded } = openMore();
      w.setEntries([...items('new', 30), more(set)]);
      expect(expanded()).toBe(false);
    });

    it('scrolls its row back into sight when a key opens it', () => {
      const { w, type, wheel, expanded } = openMore();
      type('ArrowLeft');
      wheel(200);
      type('ArrowRight');
      w.draw(ctx);
      expect(expanded()).toBe(true);
    });
  });
});
