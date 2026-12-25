/**
 * HUD widgets draw each part in the face ui-logic's metrics measured it in: its weight and style as well as its size,
 * so what is drawn is what was fitted.
 */
import { describe, expect, it } from 'vitest';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/core/renderer';
import { cachedFontVariant } from '@weasel-js/font';
import { resolveTheme, weaselTheme, type ResolvedTheme } from '@weasel-js/theme';
import { createButton } from './button';
import { createList } from './list/list';
import { hudMeasureEnv } from '../measureEnv';
import { textWidth } from '../menu/textWidth';

const base = resolveTheme(weaselTheme, { mode: 'dark' });
const ctxOf = (over: Record<string, string> = {}) => ({
  dims: { width: 400, height: 400 }, defaultFont: 'D', color: () => '#000000', tokens: { ...base, ...over } as ResolvedTheme,
});
const textsOf = (cmds: DrawCommand[]): TextDrawCommand[] => cmds.flatMap((c) =>
  c.kind === 'text' ? [c] : c.kind === 'group' ? textsOf(c.children) : []);

describe('HUD faces', () => {
  it('measures text in the weight and style the spec asks for', () => {
    const env = hudMeasureEnv(ctxOf());
    expect(env.text('Save', { size: 13, weight: 700, style: 'italic' }).width).toBe(textWidth('Save', 13, 'D', 700, 'italic'));
  });

  it('draws a button label in the weight its theme measures it in', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 120, height: 24, label: 'Save' });
    const [label] = textsOf(b.draw(ctxOf({ '--wzl-button-font-weight': '700' })));
    expect(label!.style.fontWeight).toBe(700);
  });

  it('draws rows and heads in the theme\'s weight, and the empty message in italic', () => {
    const ctx = ctxOf({ '--wzl-font-weight-normal': '600' });
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows: [{ id: 'a', label: 'A' }], groupLabel: () => 'Head' });
    const drawn = textsOf(l.draw(ctx));
    expect(drawn.map((c) => c.style.fontWeight)).toEqual([600, 600]);
    const empty = createList({ id: 'e', x: 0, y: 0, width: 200, rows: [], empty: 'Nothing' });
    const [message] = textsOf(empty.draw(ctx));
    expect(message!.style).toMatchObject({ fontStyle: 'italic', fontWeight: 600 });
  });

  it('draws a cut label in --wzl-cut-weight where a theme sets it, else the list\'s weight', () => {
    const rows = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];
    const label = (over: Record<string, string>) => {
      const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows, cuts: ['b'], cutLabel: () => 'Cut' });
      return textsOf(l.draw(ctxOf(over))).find((c) => c.runs[0]!.text === 'Cut')!;
    };
    expect(label({ '--wzl-cut-weight': '700' }).style.fontWeight).toBe(700);
    expect(label({ '--wzl-font-weight-normal': '350' }).style.fontWeight).toBe(350);
  });

  it('asks a single-face family for no synthetic bold under the built-in theme', () => {
    const l = createList({ id: 'l', x: 0, y: 0, width: 200, rows: [{ id: 'a', label: 'A' }], groupLabel: () => 'Head' });
    const b = createButton({ id: 'b', x: 0, y: 0, width: 120, height: 24, label: 'Save' });
    const drawn = [...textsOf(l.draw(ctxOf())), ...textsOf(b.draw(ctxOf()))];
    for (const c of drawn) {
      const weight = Number(c.style.fontWeight);
      expect(weight).toBeLessThanOrEqual(400);
      expect(cachedFontVariant('D', weight, 'normal').synthetic.bold).toBe(false);
    }
  });
});
