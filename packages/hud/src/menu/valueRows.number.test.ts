import { describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import type { MenuNumberEntry } from '@weasel-js/menu';
import type { HudDrawCtx } from '../widget';
import { menuTokens, THEME_METRICS as m, measureBy } from './menu.fixture';
import { createMenuWidget } from './menuWidget';
import { numberCell, numberChips } from './valueRows';

const ctx = { dims: { width: 800, height: 600 }, defaultFont: 'Inter', tokens: menuTokens(), color: () => undefined } as never as HudDrawCtx;
const measure = (t: string) => t.length * 7;

describe('a number row with a long suffix', () => {
  it('draws its value inside a cell wide enough for it, clear of both chips, which still step it', () => {
    const row: MenuNumberEntry = {
      kind: 'number', key: 'rate', label: 'Rate', value: 16, min: 1, max: 100, step: 1, suffix: ' milliseconds per frame', set: vi.fn(),
    };
    const open: OpenMenu = { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries: [row] };
    const w = createMenuWidget({
      open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: measureBy(measure), onChange: () => {},
    });
    const cmds = w.draw(ctx) as DrawCommand[];
    const p = w.bounds;
    const chips = numberChips(p.width, m, numberCell(row, m, measure));
    const value = cmds.find((c): c is Extract<DrawCommand, { kind: 'text' }> => c.kind === 'text' && c.runs.some((r) => r.text.includes('milliseconds')))!;
    const text = value.runs.map((r) => r.text).join('');
    expect(text).toBe('16 milliseconds per frame');
    expect(measure('100 milliseconds per frame')).toBeLessThanOrEqual(chips.value.width);
    expect(value.x).toBe(p.x + chips.value.x);
    expect(value.width).toBe(chips.value.width);
    expect(chips.minus.x + chips.minus.width).toBeLessThanOrEqual(chips.value.x);
    expect(chips.value.x + chips.value.width).toBeLessThanOrEqual(chips.plus.x);
    const y = p.y + m.padY + m.rowHeight / 2;
    w.onPointer({ type: 'down', x: p.x + chips.minus.x + chips.minus.width / 2, y, native: null });
    w.onPointer({ type: 'up', x: p.x + chips.minus.x + chips.minus.width / 2, y, native: null });
    expect(row.set).toHaveBeenLastCalledWith(15);
  });
});

it.each(['ltr', 'rtl'] as const)('keeps both number chips reachable in a narrow %s menu', (direction) => {
  const row: MenuNumberEntry = { kind: 'number', key: 'n', label: 'Long label '.repeat(20), value: 10, set: vi.fn() };
  const width = 180;
  const w = createMenuWidget({
    open: { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries: [row] },
    close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width, height: 600 }), measure: measureBy(measure), onChange: () => {},
  });
  const commands = w.draw({ ...ctx, direction }) as DrawCommand[];
  const texts = commands.filter((c): c is Extract<DrawCommand, { kind: 'text' }> => c.kind === 'text');
  expect(texts[0]!.runs[0]!.text).toMatch(/…$/);
  const value = texts[1]!;
  const panel = w.bounds;
  expect(panel.x + panel.width).toBeLessThanOrEqual(width);
  const outer = direction === 'rtl' ? panel.x + m.padX : panel.x + panel.width - m.padX;
  const chipWidth = direction === 'rtl' ? value.x - outer : outer - value.x - value.width!;
  const y = panel.y + m.padY + m.rowHeight / 2;
  const press = (x: number) => {
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(width);
    w.onPointer({ type: 'down', x, y, native: null });
    w.onPointer({ type: 'up', x, y, native: null });
  };
  press(direction === 'rtl' ? outer + chipWidth / 2 : outer - chipWidth / 2);
  expect(row.set).toHaveBeenLastCalledWith(11);
  press(direction === 'rtl' ? value.x + value.width! + chipWidth / 2 : value.x - chipWidth / 2);
  expect(row.set).toHaveBeenLastCalledWith(10);
});

it('uses the custom text measure when truncating live values', () => {
  const row: MenuNumberEntry = { kind: 'number', key: 'n', label: 'Rate', value: 9, set: vi.fn() };
  const wide = (s: string) => s.includes('0') ? 120 : measure(s);
  const w = createMenuWidget({
    open: { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries: [row] },
    close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: measureBy(wide), onChange: () => {},
  });
  w.draw(ctx);
  const p = w.bounds;
  const x = p.x + p.width - m.padX - m.rowHeight / 2;
  const y = p.y + m.padY + m.rowHeight / 2;
  w.onPointer({ type: 'down', x, y, native: null });
  w.onPointer({ type: 'up', x, y, native: null });
  expect(row.set).toHaveBeenLastCalledWith(10);
  const value = (w.draw(ctx) as DrawCommand[]).filter((c) => c.kind === 'text')[1]!;
  const shown = value.runs.map((r) => r.text).join('');
  expect(shown).toMatch(/…$/);
  expect(wide(shown)).toBeLessThanOrEqual(value.width!);
});

it('reserves space for bounds measured in the displayed locale', () => {
  const row: MenuNumberEntry = { kind: 'number', key: 'n', label: 'Rate', value: 1234.5, max: 1234.6, step: 0.1, set: vi.fn() };
  const localized = (s: string) => s.includes(',') ? 130 : measure(s);
  const w = createMenuWidget({
    open: { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries: [row] },
    close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    locale: 'de-DE', measure: measureBy(localized), onChange: () => {},
  });
  const value = (w.draw(ctx) as DrawCommand[]).filter((c) => c.kind === 'text')[1]!;
  const shown = value.runs.map((r) => r.text).join('');
  expect(shown).toMatch(/,5$/);
  expect(value.width).toBeGreaterThanOrEqual(localized(shown));
});
