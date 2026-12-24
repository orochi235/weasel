import { describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/core';
import { percent } from '@weasel-js/quantity';
import { REPEAT_DELAY_MS, REPEAT_EVERY_MS } from '@weasel-js/ui-input';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/core/renderer';
import type { MenuEntry, MenuNumberEntry, MenuTextEntry } from '@weasel-js/menu';
import type { HudDrawCtx, HudKeyEvent } from '../widget';
import { panelCommands, OPENED_VALUES, measurePanel } from './panelCommands';
import { charEnv, menuTokens, THEME_METRICS as m, lineBy, measureBy } from './menu.fixture';
import { createMenuWidget } from './menuWidget';
import { caretAt, caretX, numberChips } from './valueRows';
import { clusterStops as clusterStopsOf } from './segments';
import { startEdit } from './textEdit';

const ctx = {
  dims: { width: 800, height: 600 }, defaultFont: 'Inter',
  tokens: menuTokens({
    '--wzl-surface-popover': '#222', '--wzl-surface-hover': '#333', '--wzl-fg': '#eee',
    '--wzl-fg-muted': '#888', '--wzl-border': '#444', '--wzl-shadow': '#0008', '--wzl-radius-md': '6px',
  }),
  color: () => undefined,
} as never as HudDrawCtx;

const b = { x: 100, y: 50, width: 240, height: 80 };
const measure = (t: string) => t.length * 7;
const env = charEnv(7);
/** A row's icon, gaps, and padding: everything but its label and its trailing column. */
const columns = m.padX * 2 + m.iconSize + m.gap * 2 + m.labelPad;
/** The commands, with every group's children in its place. */
const flat = (cmds: readonly DrawCommand[]): DrawCommand[] => cmds.flatMap((c) => (c.kind === 'group' ? flat(c.children) : [c]));
const textOf = (cmds: readonly DrawCommand[]) =>
  flat(cmds).flatMap((c) => (c.kind === 'text' ? [c.runs.map((r) => r.text).join('')] : []));

function zoomRow(extra: Partial<MenuNumberEntry> = {}): MenuNumberEntry {
  return { kind: 'number', key: 'zoom', label: 'Magnification', value: 8, min: 2, max: 16, step: 1, suffix: '×', set: vi.fn(), ...extra };
}
const color: MenuEntry = { kind: 'color', key: 'color', label: 'Color', value: '#336699' };
const text: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: vi.fn() };
const textRow = (extra: Partial<MenuTextEntry> = {}): MenuTextEntry => ({ ...text, set: vi.fn(), ...extra });

describe('panelCommands: value rows', () => {
  it('draws a number row as its label, its value and unit, and a step chip either side', () => {
    const cmds = panelCommands(ctx, { ...b, width: 320 }, [zoomRow()], null);
    expect(textOf(cmds)).toEqual(['Magnification', '8×']);
    const chips = numberChips(b.width, m);
    // One mark per chip: the minus and the plus.
    const marks = cmds.filter((c) => c.kind === 'path' && c.stroke && !c.fill);
    expect(marks).toHaveLength(2);
    expect(chips.minus.x + chips.minus.width).toBeLessThanOrEqual(chips.plus.x);
    expect(chips.plus.x + chips.plus.width).toBe(b.width - m.padX);
  });

  it('draws what it is given to show over what the row opened with', () => {
    expect(textOf(panelCommands(ctx, b, [zoomRow()], null, undefined, { ...OPENED_VALUES, number: () => 12 }))).toContain('12×');
    expect(textOf(panelCommands(ctx, b, [zoomRow({ value: undefined })], null))).toContain('—');
    expect(textOf(panelCommands(ctx, b, [zoomRow({ value: 0.5, suffix: undefined, display: percent() })], null))).toContain('50%');
  });

  it('draws infinity as its word with no unit, and keeps the step chip live at an endless end', () => {
    const at = (value: number) => panelCommands(ctx, b, [zoomRow({ endless: 'max', infinity: 'never' })], null, undefined, { ...OPENED_VALUES, number: () => value });
    expect(textOf(at(Infinity))).toContain('never');
    const plusColor = (cmds: readonly DrawCommand[]) => JSON.stringify(cmds.filter((c) => c.kind === 'path' && c.stroke && !c.fill).at(-1));
    expect(plusColor(at(16))).toContain('#eee');
    expect(plusColor(at(Infinity))).toContain('#888');
  });

  it('draws both chips of a blank row live, since either press lands on its minimum', () => {
    const blank = panelCommands(ctx, b, [zoomRow({ value: undefined, min: 0, max: 10 })], null, undefined, { ...OPENED_VALUES, number: () => undefined });
    const [minus, plus] = blank.filter((c) => c.kind === 'path' && c.stroke && !c.fill).slice(-2).map((c) => JSON.stringify(c));
    expect(minus).toContain('#eee');
    expect(plus).toContain('#eee');
  });

  it('draws a color row as its label, a swatch of the color in the icon column, and the hex, muted', () => {
    const cmds = panelCommands(ctx, b, [color], null);
    expect(textOf(cmds)).toEqual(['Color', '#336699']);
    expect(JSON.stringify(cmds)).toContain('"color":"#336699"');
    expect(JSON.stringify(cmds.filter((c) => c.kind === 'text')[0])).toContain('#888');
  });

  it('draws a text row as its label and its value, muted only while disabled, with room to type', () => {
    const cmds = panelCommands(ctx, b, [text], null);
    expect(textOf(cmds)).toEqual(['Name', 'Layer 1']);
    for (const c of cmds.filter((x) => x.kind === 'text')) expect(JSON.stringify(c)).toContain('#eee');
    const off = panelCommands(ctx, b, [textRow({ disabled: true })], null);
    for (const c of off.filter((x) => x.kind === 'text')) expect(JSON.stringify(c)).toContain('#888');
    const label = 'L'.repeat(30);
    expect(measurePanel([{ ...text, label } as MenuEntry], env).width).toBe(columns + label.length * 7 + m.font.size * 7);
  });

  it('clips a text row\'s resting value to its value column, as typing is', () => {
    const long = 'x'.repeat(40);
    const cmds = panelCommands(ctx, b, [text], null, undefined, { ...OPENED_VALUES, text: () => long });
    const group = cmds.find((c) => c.kind === 'group' && textOf(c.children).includes(long));
    expect(group?.kind === 'group' && group.clip?.kind === 'rect' ? group.clip.x : undefined).toBeGreaterThan(b.x + m.padX);
  });

  it('draws what is typed into a text row, and a caret after it', () => {
    const plain = panelCommands(ctx, b, [text], null);
    const typing = panelCommands(ctx, b, [text], null, undefined, { ...OPENED_VALUES, editing: startEdit(text, 'Lay') });
    expect(textOf(typing)).toEqual(['Name', 'Lay']);
    expect(flat(typing).filter((c) => c.kind === 'path').length).toBe(flat(plain).filter((c) => c.kind === 'path').length + 1);
  });

  it('widens the panel for a number row\'s chips and a color row\'s swatch and hex', () => {
    const label = 'L'.repeat(30);
    const chips = numberChips(0, m);
    expect(measurePanel([zoomRow({ label })], env).width).toBe(columns + label.length * 7 + chips.width);
    expect(measurePanel([{ ...color, label } as MenuEntry], env).width).toBe(columns + label.length * 7 + 7 * 7);
  });
});

const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});

function widget(entries: MenuEntry[]) {
  const close = vi.fn();
  const open: OpenMenu = { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries };
  const w = createMenuWidget({
    open, close, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: measureBy(measure), onChange: () => {},
  });
  const click = (x: number, y: number) => {
    w.onPointer({ type: 'down', x, y, native: null });
    w.onPointer({ type: 'up', x, y, native: null });
  };
  return { w, close, click };
}

describe('caretAt', () => {
  it('puts a click between a letter and its mark at a cluster boundary', () => {
    const measure = (text: string) => Array.from(text).length * 10;
    const draft = 'ae\u0301';
    const between = 200 - m.padX - 3 - measure('\u0301');
    expect(caretAt(draft, 200, m, between, lineBy(measure))?.at).toBe(1);
  });

  it('hangs a draft\'s trailing space past the row\'s edge, as the renderer does, so the caret after `A` is at the edge', () => {
    const edit = startEdit(text, 'A ');
    const right = 200 - m.padX - 3;
    expect(caretX({ ...edit, caret: 1, anchor: 1 }, 200, m, lineBy(measure))).toBe(right + 1);
    expect(caretAt('A ', 200, m, right - 1, lineBy(measure))?.at).toBe(1);
  });

  it('finds the nearest boundary from one layout of the draft, as a search of every boundary would', () => {
    const measure = (text: string) => text.length * 7;
    const lineOf = vi.fn(lineBy(measure));
    caretAt('x'.repeat(10_000), 400, m, 300, lineOf);
    expect(lineOf).toHaveBeenCalledTimes(1);
    const right = 400 - m.padX - 3;
    for (const draft of ['ab cd', 'ae\u0301 x', 'hello']) {
      const n = Array.from(draft).length;
      for (let x = right - n * 7; x <= right + 4; x += 1.5) {
        const xAt = (i: number) => right - (n - i) * 7;
        let best = 0;
        for (const i of clusterStopsOf(draft)) if (Math.abs(xAt(i) - x) < Math.abs(xAt(best) - x)) best = i;
        expect(caretAt(draft, 400, m, x, lineBy((t) => Array.from(t).length * 7))?.at).toBe(best);
      }
    }
  });
});

describe('createMenuWidget: value rows', () => {
  it('steps a number row from its chips, redraws the value, and stays open', () => {
    const row = zoomRow();
    const { w, close, click } = widget([row, color]);
    const p = w.bounds;
    const chips = numberChips(p.width, m);
    const y = p.y + m.padY + m.rowHeight / 2;
    click(p.x + chips.plus.x + chips.plus.width / 2, y);
    click(p.x + chips.plus.x + chips.plus.width / 2, y);
    click(p.x + chips.minus.x + chips.minus.width / 2, y);
    expect(vi.mocked(row.set).mock.calls).toEqual([[9], [10], [9]]);
    expect(textOf(w.draw(ctx) as DrawCommand[])).toContain('9×');
    click(p.x + 20, y);
    click(p.x + 20, y + m.rowHeight);
    expect(close).not.toHaveBeenCalled();
    expect(row.set).toHaveBeenCalledTimes(3);
  });

  it('repeats a held chip after the repeat delay, and stops on release or leaving the chip', () => {
    vi.useFakeTimers();
    try {
      const row = zoomRow();
      const { w } = widget([row]);
      const p = w.bounds;
      const chips = numberChips(p.width, m);
      const y = p.y + m.padY + m.rowHeight / 2;
      const plus = p.x + chips.plus.x + chips.plus.width / 2;
      w.onPointer({ type: 'down', x: plus, y, native: null });
      expect(row.set).toHaveBeenLastCalledWith(9);
      vi.advanceTimersByTime(REPEAT_DELAY_MS - 1);
      expect(row.set).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1 + REPEAT_EVERY_MS);
      expect(row.set).toHaveBeenLastCalledWith(11);
      w.onPointer({ type: 'up', x: plus, y, native: null });
      vi.advanceTimersByTime(REPEAT_DELAY_MS * 2);
      expect(row.set).toHaveBeenCalledTimes(3);

      w.onPointer({ type: 'down', x: plus, y, native: null });
      w.onPointer({ type: 'move', x: p.x + 20, y, native: null });
      vi.advanceTimersByTime(REPEAT_DELAY_MS * 2);
      expect(row.set).toHaveBeenLastCalledWith(12);
      expect(row.set).toHaveBeenCalledTimes(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ends a held chip at the bound it heads for', () => {
    vi.useFakeTimers();
    try {
      const row = zoomRow({ value: 14 });
      const { w } = widget([row]);
      const p = w.bounds;
      const chips = numberChips(p.width, m);
      const y = p.y + m.padY + m.rowHeight / 2;
      w.onPointer({ type: 'down', x: p.x + chips.plus.x + chips.plus.width / 2, y, native: null });
      vi.advanceTimersByTime(REPEAT_DELAY_MS + REPEAT_EVERY_MS * 10);
      expect(vi.mocked(row.set).mock.calls).toEqual([[15], [16]]);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('steps a highlighted number row with + and -', () => {
    const row = zoomRow();
    const { w } = widget([row]);
    w.onKey!(keydown('ArrowDown'));
    w.onKey!(keydown('+'));
    expect(row.set).toHaveBeenLastCalledWith(9);
  });

  it('names a number row and a color row by label and value in its tree', () => {
    const row = zoomRow();
    const { w } = widget([row, color]);
    w.onKey!(keydown('ArrowDown'));
    w.onKey!(keydown('-'));
    expect(w.accessibleTree!.read().children).toEqual([
      { role: 'menuitem', key: 'zoom', label: 'Magnification: 7×', active: true },
      { role: 'menuitem', key: 'color', label: 'Color: #336699', disabled: true },
    ]);
  });

  it('names a text row by label and value in its tree', () => {
    const { w } = widget([text]);
    expect(w.accessibleTree!.read().children).toEqual([
      { role: 'menuitem', key: 'name', label: 'Name: Layer 1' },
    ]);
  });

  const type = (w: ReturnType<typeof widget>['w'], keys: readonly string[]) => { for (const k of keys) w.onKey!(keydown(k)); };

  it('takes typed text on Enter, menu letters included, and writes it on Enter without closing', () => {
    const row = textRow();
    const nudge: MenuEntry = { kind: 'item', key: 'nudge', label: 'Nudge', run: vi.fn() };
    const { w, close } = widget([row, nudge]);
    type(w, ['ArrowDown', 'Enter', 'Backspace', 'Backspace', 'Backspace', 'Backspace', 'Backspace', 'Backspace', 'Backspace']);
    // `n` would move the highlight to Nudge if the menu read it.
    type(w, ['N', 'e', 's', 't', ' ', 'n']);
    expect(textOf(w.draw(ctx) as DrawCommand[])).toContain('Nest n');
    expect(row.set).not.toHaveBeenCalled();
    type(w, ['Enter']);
    expect(row.set).toHaveBeenCalledExactlyOnceWith('Nest n');
    expect(textOf(w.draw(ctx) as DrawCommand[])).toContain('Nest n');
    expect(w.accessibleTree!.read().children![0]).toMatchObject({ label: 'Name: Nest n', active: true });
    expect(close).not.toHaveBeenCalled();
  });

  it('selects all on Ctrl+A on a Russian layout, which reports the key as ф', () => {
    const row = textRow();
    const { w } = widget([row]);
    type(w, ['ArrowDown', 'Enter']);
    w.onKey!({ ...keydown('ф'), code: 'KeyA', ctrlKey: true });
    type(w, ['X', 'Enter']);
    expect(row.set).toHaveBeenCalledExactlyOnceWith('X');
  });

  it('puts the value back on Escape and stays open; a second Escape closes', () => {
    const row = textRow();
    const { w, close } = widget([row]);
    type(w, ['ArrowDown', 'Enter', 'x', 'Escape']);
    expect(row.set).not.toHaveBeenCalled();
    expect(textOf(w.draw(ctx) as DrawCommand[])).toContain('Layer 1');
    expect(close).not.toHaveBeenCalled();
    type(w, ['Escape']);
    expect(close).toHaveBeenCalled();
  });

  it('starts an edit when pressed, and keeps what was typed when another row is pressed or the menu goes', () => {
    const row = textRow();
    const other = textRow({ key: 'other', label: 'Other' });
    const { w, click } = widget([row, other]);
    const p = w.bounds;
    const y = p.y + m.padY + m.rowHeight / 2;
    click(p.x + 20, y);
    type(w, ['!']);
    click(p.x + 20, y + m.rowHeight);
    expect(row.set).toHaveBeenCalledExactlyOnceWith('Layer 1!');
    type(w, ['?']);
    w.dispose();
    expect(other.set).toHaveBeenCalledExactlyOnceWith('Layer 1?');
  });

  it('draws a text row\'s value at the same place resting and once a press starts typing into it', () => {
    const row = textRow();
    const { w, click } = widget([row]);
    const p = w.bounds;
    const y = p.y + m.padY + m.rowHeight / 2;
    const value = (cmds: readonly DrawCommand[]) =>
      flat(cmds).find((c): c is TextDrawCommand => c.kind === 'text' && c.runs.map((r) => r.text).join('') === 'Layer 1');
    const resting = value(w.draw(ctx) as DrawCommand[]);
    click(p.x + p.width - m.padX - 10, y);
    const typing = value(w.draw(ctx) as DrawCommand[]);
    expect(typing).toBeDefined();
    expect(resting).toMatchObject({ x: typing!.x, width: typing!.width });
  });

  it('puts the caret where the typed text is pressed, starting the edit or during it', () => {
    const row = textRow();
    const { w, click } = widget([row]);
    const p = w.bounds;
    const y = p.y + m.padY + m.rowHeight / 2;
    // Typed text is set right against p.w - padX - 3, 7px a character: offset i of n characters is here.
    const xAt = (i: number, n: number) => p.x + p.width - m.padX - 3 - (n - i) * 7;
    click(xAt(5, 7) + 2, y);
    type(w, ['!']);
    click(xAt(1, 8) - 2, y);
    type(w, ['_', 'Enter']);
    expect(row.set).toHaveBeenCalledExactlyOnceWith('L_ayer! 1');
  });

  it('reports the caret of a running edit as its text input, and takes composition through it', () => {
    const row = textRow();
    const { w } = widget([row]);
    const input = w.textInput!;
    const heard = vi.fn();
    input.subscribe(heard);
    expect(input.read()).toBeNull();
    type(w, ['ArrowDown', 'Enter']);
    expect(heard).toHaveBeenCalled();
    // Drawn first: until then the panel is sized from estimated text widths.
    w.draw(ctx);
    const p = w.bounds;
    expect(input.read()).toEqual({
      rect: { x: p.x + p.width - m.padX - 2, y: p.y + m.padY, width: m.padX + 2, height: m.rowHeight }, label: 'Name',
    });
    input.compose('に');
    expect(textOf(w.draw(ctx) as DrawCommand[])).toContain('Layer 1に');
    expect(input.read()!.rect.x).toBe(p.x + p.width - m.padX - 2);
    input.insert('日本');
    type(w, ['Enter']);
    expect(row.set).toHaveBeenCalledExactlyOnceWith('Layer 1日本');
  });

  it('does not edit a disabled text row', () => {
    const row = textRow({ disabled: true });
    const { w } = widget([row]);
    type(w, ['ArrowDown', 'Enter', 'x', 'Enter']);
    expect(row.set).not.toHaveBeenCalled();
  });
});
