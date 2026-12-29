import { describe, it, expect, vi, beforeAll } from 'vitest';
import { createButton, hudButton } from './button';
import { IDLE_PRESS } from '@weasel-js/ui-input';
import { textWidth } from '../menu/textWidth';
import { layoutRuns, resolveTextStyle, verticalAlignOffset } from '@weasel-js/text';
import { registerDefaultFont, DEFAULT_FONT_FAMILY } from '../fonts/registerDefaultFont';
import { resolveFontVariant } from '@weasel-js/font';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/core/renderer';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { solidFill } from '@weasel-js/paint';

const DEFAULT_RESOLVED_TOKENS = resolveTheme(weaselTheme, { mode: 'dark' });
const ctx = { dims: { width: 100, height: 100 }, defaultFont: 'D', color: () => '#000000', tokens: DEFAULT_RESOLVED_TOKENS };

describe('button widget', () => {
  it('draws a body rect and a label', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'Save' });
    const cmds = b.draw(ctx);
    expect(cmds.length).toBeGreaterThanOrEqual(2);   // body + text
    expect(cmds.some(c => c.kind === 'path')).toBe(true);
    expect(cmds.some(c => c.kind === 'text')).toBe(true);
  });

  it('draws the label it measured, its white space collapsed, untruncated where the collapsed text fits', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 400, height: 24, label: 'Save      copy' });
    const label = b.draw(ctx).find((c): c is TextDrawCommand => c.kind === 'text')!;
    expect(label.runs.map((r) => r.text).join('')).toBe('Save copy');
  });

  it('hitTest is bounds-rectangular', () => {
    const b = createButton({ id: 'b', x: 10, y: 10, width: 80, height: 24, label: 'x' });
    expect(b.hitTest(20, 20)).toBe(true);
    expect(b.hitTest(0, 0)).toBe(false);
  });

  it('answers a pointer cursor inside its bounds', () => {
    const b = createButton({ id: 'b', x: 10, y: 10, width: 80, height: 24, label: 'x' });
    expect(b.cursorAt!(20, 20)).toBe('pointer');
  });

  it('takes a cursor override', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x', cursor: 'help' });
    expect(b.cursorAt!(5, 5)).toBe('help');
  });

  it('answers the default cursor while hidden', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    b.setHidden(true);
    expect(b.cursorAt!(5, 5)).toBe('default');
  });

  it('press event fires on down then up inside bounds', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    b.subscribe('press', press);

    b.onPointer({ type: 'down', x: 5, y: 5, native: null });
    b.onPointer({ type: 'up', x: 5, y: 5, native: null });
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('onChange fires when state mutates (used by Hud to trigger redraws)', () => {
    const onChange = vi.fn();
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x', onChange });
    onChange.mockClear();
    b.setLabel('y');
    expect(onChange).toHaveBeenCalled();
  });

  it('press event does NOT fire on down then up-outside', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    b.subscribe('press', press);

    b.onPointer({ type: 'down', x: 5, y: 5, native: null });
    b.onPointer({ type: 'up', x: 200, y: 200, native: null });
    expect(press).not.toHaveBeenCalled();
  });

  it('cancel rolls back press state without firing press', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    b.subscribe('press', press);

    b.onPointer({ type: 'down', x: 5, y: 5, native: null });
    b.onPointer({ type: 'cancel', native: null });
    b.onPointer({ type: 'up', x: 5, y: 5, native: null });
    expect(press).not.toHaveBeenCalled();
  });

  it('setLabel mutates the rendered text', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'a' });
    b.setLabel('b');
    const cmds = b.draw(ctx);
    const txt = cmds.find(c => c.kind === 'text') as { runs: Array<{ text: string }> };
    expect(txt.runs[0].text).toBe('b');
  });

  it('the unsubscribe subscribe returns removes a handler', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    const off = b.subscribe('press', press);
    off();
    b.onPointer({ type: 'down', x: 5, y: 5, native: null });
    b.onPointer({ type: 'up', x: 5, y: 5, native: null });
    expect(press).not.toHaveBeenCalled();
  });

  it('throws on setter after dispose', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    b.dispose();
    expect(() => b.setLabel('y')).toThrow();
    expect(() => b.setBounds({ x: 0, y: 0, width: 10, height: 10 })).toThrow();
    expect(() => b.setHidden(true)).toThrow();
    expect(() => b.subscribe('press', () => {})).toThrow();
  });

  it('dispose() calls removeFromHud', () => {
    const removeFromHud = vi.fn();
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x', removeFromHud });
    b.dispose();
    expect(removeFromHud).toHaveBeenCalledTimes(1);
    // second dispose should not call it again
    b.dispose();
    expect(removeFromHud).toHaveBeenCalledTimes(1);
  });

  it('hover event fires on hovermove transition', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const hover = vi.fn();
    const leave = vi.fn();
    b.subscribe('hover', hover);
    b.subscribe('leave', leave);

    b.onPointer({ type: 'hovermove', x: 5, y: 5, native: null });
    expect(hover).toHaveBeenCalledTimes(1);
    b.onPointer({ type: 'hovermove', x: 6, y: 6, native: null });
    expect(hover).toHaveBeenCalledTimes(1);  // no re-fire while hovering
    b.onPointer({ type: 'hoverleave', native: null });
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('uses ctx.tokens.--wzl-surface-raised when opts.fill is omitted', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const customCtx = { ...ctx, tokens: { ...ctx.tokens, '--wzl-surface-raised': '#abcdef' } };
    const cmds = b.draw(customCtx);
    const body = cmds.find(c => c.kind === 'path') as { fill: { paint: { color: string } } };
    expect(body.fill.paint.color).toBe('#abcdef');
  });

  it('respects opts.fill when supplied (theme overridden)', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x', fill: '#ff0000' });
    const customCtx = { ...ctx, tokens: { ...ctx.tokens, '--wzl-surface-raised': '#abcdef' } };
    const cmds = b.draw(customCtx);
    const body = cmds.find(c => c.kind === 'path') as { fill: { paint: { color: string } } };
    expect(body.fill.paint.color).toBe('#ff0000');
  });

  it('uses ctx.tokens.--wzl-surface-hover when hovering and opts.hoverFill is omitted', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    b.onPointer({ type: 'hovermove', x: 5, y: 5, native: null });
    const customCtx = { ...ctx, tokens: { ...ctx.tokens, '--wzl-surface-hover': '#cafe00' } };
    const cmds = b.draw(customCtx);
    const body = cmds.find(c => c.kind === 'path') as { fill: { paint: { color: string } } };
    expect(body.fill.paint.color).toBe('#cafe00');
  });

  it('uses ctx.tokens.--wzl-surface-pressed when pressed and opts.pressedFill is omitted', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    b.onPointer({ type: 'down', x: 5, y: 5, native: null });
    const customCtx = { ...ctx, tokens: { ...ctx.tokens, '--wzl-surface-pressed': '#beadc0' } };
    const cmds = b.draw(customCtx);
    const body = cmds.find(c => c.kind === 'path') as { fill: { paint: { color: string } } };
    expect(body.fill.paint.color).toBe('#beadc0');
  });

  it('uses ctx.tokens.--wzl-fg when opts.textColor is omitted', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const customCtx = { ...ctx, tokens: { ...ctx.tokens, '--wzl-fg': '#decade' } };
    const cmds = b.draw(customCtx);
    const text = cmds.find(c => c.kind === 'text') as TextDrawCommand;
    expect(text.runs[0].fill).toEqual({ paint: { kind: 'solid', color: '#decade' } });
  });
});

describe('button label placement', () => {
  beforeAll(async () => {
    const interJson = await import('../fonts/inter.json');
    const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    global.fetch = vi.fn(async (url: string) => {
      if (url.endsWith('.json')) {
        const data = interJson.default ?? interJson;
        return new Response(JSON.stringify({ ...data, faceMetrics: { ...data.faceMetrics, capHeight: 0.65 } }));
      }
      if (url.endsWith('.png')) return new Response(fakePng);
      throw new Error('unexpected url ' + url);
    }) as never;
    global.createImageBitmap = vi.fn().mockResolvedValue(
      { width: 512, height: 256, close: vi.fn() } as unknown as ImageBitmap,
    );
    const landed = registerDefaultFont();
    resolveFontVariant(DEFAULT_FONT_FAMILY, 400, 'normal');
    await landed;
  });

  // Where the renderer puts the line box (draw.ts drawText): the layout from
  // the command's origin, shifted by the verticalAlign slack.
  const baselineOf = (cmd: TextDrawCommand): number => {
    const style = resolveTextStyle(cmd.style);
    const laid = layoutRuns(cmd.runs, {
      maxWidth: cmd.maxWidth ?? Infinity, lineHeight: style.lineHeight, align: cmd.align ?? style.align,
    });
    const line = laid.lines[0]!;
    const dy = cmd.y + verticalAlignOffset(cmd.verticalAlign, cmd.height, laid.bounds.height);
    return dy + line.baselineY;
  };

  it.each([
    { y: 0, h: 24, fontSize: 13 },
    { y: 40, h: 32, fontSize: 18 },
  ])('centers the cap box in a $h px button at $fontSize px', ({ y, h, fontSize }) => {
    const b = createButton({ id: 'b', x: 0, y, width: 120, height: h, label: 'SHAPE', fontSize });
    const text = b.draw({ ...ctx, defaultFont: DEFAULT_FONT_FAMILY })
      .find((c): c is TextDrawCommand => c.kind === 'text')!;
    const cap = 0.65 * fontSize;
    expect(baselineOf(text) - cap / 2).toBeCloseTo(y + h / 2);
  });
});

describe('button keyboard', () => {
  const k = (key: string, type: 'keydown' | 'keyup' = 'keydown') => ({
    type, key, code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    repeat: false, native: null,
  });

  it.each(['release', 'blur'] as const)('draws the Space press until %s', (end) => {
    const onChange = vi.fn();
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'Save', onChange });
    const resting = b.draw(ctx)[0];
    b.onKey!(k(' '));
    expect(b.draw(ctx)[0]).toMatchObject({ fill: solidFill(ctx.tokens['--wzl-surface-pressed']) });
    expect(onChange).toHaveBeenCalledTimes(1);
    b.onKey!({ ...k(' '), repeat: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    if (end === 'release') b.onKey!(k(' ', 'keyup'));
    else b.onFocusChange!(false);
    expect(b.draw(ctx)[0]).toEqual(resting);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('is focusable by default, and named by its label', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'Save' });
    expect(b.focusable).toBe(true);
    expect(b.accessibleName).toBe('Save');
    b.setLabel('Saved');
    expect(b.accessibleName).toBe('Saved');
  });

  it('opts out with focusable: false and takes a tab order', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x', focusable: false, tabOrder: 3 });
    expect(b.focusable).toBe(false);
    expect(b.tabOrder).toBe(3);
  });

  it('Enter presses it on keydown, and Space on keyup, and say so', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    b.subscribe('press', press);
    expect(b.onKey!(k('Enter'))).toBe(true);
    expect(press).toHaveBeenCalledTimes(1);
    expect(b.onKey!(k(' '))).toBe(true);
    expect(press).toHaveBeenCalledTimes(1);
    expect(b.onKey!(k(' ', 'keyup'))).toBe(true);
    expect(press).toHaveBeenCalledTimes(2);
  });

  it('presses once for a held Space, as a native button does', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    b.subscribe('press', press);
    b.onKey!(k(' '));
    for (let i = 0; i < 30; i++) expect(b.onKey!({ ...k(' '), repeat: true })).toBe(true);
    expect(press).not.toHaveBeenCalled();
    b.onKey!(k(' ', 'keyup'));
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('does not press for a Space whose keydown it never heard, or that focus left before release', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    b.subscribe('press', press);
    expect(b.onKey!(k(' ', 'keyup'))).toBe(false);
    b.onKey!(k(' '));
    b.onFocusChange!(false);
    expect(b.onKey!(k(' ', 'keyup'))).toBe(false);
    expect(press).not.toHaveBeenCalled();
  });

  it('leaves every other key for the canvas', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 80, height: 24, label: 'x' });
    const press = vi.fn();
    b.subscribe('press', press);
    expect(b.onKey!(k('Delete'))).toBe(false);
    expect(b.onKey!(k('Enter', 'keyup'))).toBe(false);
    expect(press).not.toHaveBeenCalled();
  });
});

describe('button label', () => {

  it.each(['rtl', undefined] as const)('sets the paragraph direction from the HUD (%s)', (direction) => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 120, height: 24, label: 'Export!' });
    expect(b.draw({ ...ctx, direction }).find((c) => c.kind === 'text')?.direction).toBe(direction ?? 'ltr');
  });
  it('ends a label wider than the button with an ellipsis, inside the button', () => {
    const b = createButton({ id: 'b', x: 0, y: 0, width: 60, height: 28, label: 'Export settings', fontSize: 13 });
    const text = b.draw(ctx).find((c): c is TextDrawCommand => c.kind === 'text')!;
    const label = text.runs.map((r) => r.text).join('');
    expect(label).toMatch(/…$/);
    expect(text.x + textWidth(label, 13, 'D')).toBeLessThanOrEqual(60);
  });
});

describe('hudButton parts', () => {

  it('clips fixed parts to a narrow button', () => {
    const narrow = { ...bounds, width: 12 };
    const cmds = hudButton.draw(
      { label: 'Go', leadingIcon: 'test:star', trailingIcon: 'test:star', press: IDLE_PRESS },
      { bounds: narrow, ctx, icons },
    );
    expect(cmds[1]).toMatchObject({ kind: 'group', clip: { kind: 'rect', ...narrow } });
  });
  const icons = { get: (n: string) => (n === 'test:star' ? { body: '<path d="M0 0 L10 10"/>', group: 'test', tags: [] } : undefined) };
  const bounds = { x: 10, y: 20, width: 120, height: 28 };
  // Every path drawn, those inside a glyph's group included.
  const paths = (cmds: DrawCommand[]): number => cmds.reduce((n, c) => n + (c.kind === 'path' ? 1 : c.kind === 'group' ? paths(c.children) : 0), 0);

  it('draws an icon-only button\'s glyph from its icons, in its part', () => {
    const cmds = hudButton.draw({ iconOnly: true, icon: 'test:star', press: IDLE_PRESS }, { bounds: { ...bounds, width: 28 }, ctx, icons });
    // The body, then the glyph.
    expect(paths(cmds)).toBeGreaterThan(1);
  });

  it('draws a spinner in a loading button\'s spinner slot, and its label beside it', () => {
    const cmds = hudButton.draw({ label: 'Save', loading: true, press: IDLE_PRESS }, { bounds, ctx });
    const strokes = cmds.filter((c) => c.kind === 'path' && c.stroke !== undefined);
    expect(strokes).toHaveLength(2);
    expect(cmds.some((c) => c.kind === 'text')).toBe(true);
  });

  it('draws leading and trailing icons, and nothing for a name with no source or no glyph', () => {
    const both = hudButton.draw({ label: 'Go', leadingIcon: 'test:star', trailingIcon: 'test:star', press: IDLE_PRESS }, { bounds, ctx, icons });
    const one = hudButton.draw({ label: 'Go', leadingIcon: 'test:star', trailingIcon: 'test:missing', press: IDLE_PRESS }, { bounds, ctx, icons });
    const none = hudButton.draw({ label: 'Go', leadingIcon: 'test:star', press: IDLE_PRESS }, { bounds, ctx });
    expect(paths(both)).toBeGreaterThan(paths(one));
    expect(paths(one)).toBeGreaterThan(paths(none));
    expect(paths(none)).toBe(1);
  });
});
