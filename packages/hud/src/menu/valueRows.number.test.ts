import { describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import type { MenuNumberEntry } from '@weasel-js/menu';
import type { HudDrawCtx } from '../widget';
import { menuTokens, THEME_METRICS as m } from './menu.fixture';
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
      open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure, onChange: () => {},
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
