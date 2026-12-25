import { describe, it, expect, vi } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createWindow } from './window';
import { DEFAULT_WINDOW_METRICS as M } from './zones';
import type { TextDrawCommand } from '@weasel-js/core/renderer';
import { textWidth } from '../../menu/textWidth';

const ctx = {
  dims: { width: 800, height: 600 },
  defaultFont: 'D', color: () => '#000000',
  tokens: resolveTheme(weaselTheme, { mode: 'dark' }),
};

const opts = { id: 'w', x: 100, y: 100, width: 200, height: 150, title: 'Loupe' };

describe('window widget', () => {
  it('cuts a title too long for its bar to one line ending in an ellipsis, short of the close box', () => {
    const win = createWindow({ ...opts, width: 160, title: 'Layer properties for the selected group' });
    const text = win.draw(ctx).find((c): c is TextDrawCommand => c.kind === 'text')!;
    const shown = text.runs.map((r) => r.text).join('');
    expect(text.maxWidth).toBeUndefined();
    expect(shown).toMatch(/…$/);
    expect(textWidth(shown, 12, ctx.defaultFont)).toBeLessThanOrEqual(160 - M.edge * 2 - M.closeSize - 4);
  });

  it('draws a title holding a line break as one line', () => {
    const win = createWindow({ ...opts, width: 400, title: 'Preview\nDetails' });
    const text = win.draw(ctx).find((c): c is TextDrawCommand => c.kind === 'text')!;
    expect(text.runs.map((r) => r.text).join('')).toBe('Preview Details');
  });

  it('draws a titlebar, a border ring, a title and a close glyph', () => {
    const win = createWindow(opts);
    const cmds = win.draw(ctx);
    const stroked = cmds.filter((c) => c.kind === 'path' && c.stroke !== undefined);
    expect(stroked.map((c) => c.kind === 'path' && c.path.kind === 'rect')).toEqual([true, false]);
    expect(cmds.filter((c) => c.kind === 'path' && c.fill !== undefined).length).toBeGreaterThanOrEqual(1);
    expect(cmds.filter((c) => c.kind === 'text')).toHaveLength(1);
  });

  it('does not fill the interior — the content hole stays open', () => {
    const win = createWindow(opts);
    const filledRects = win.draw(ctx).filter(
      (c) => c.kind === 'path' && c.path.kind === 'rect' && c.fill !== undefined,
    );
    const cr = win.contentRect;
    const cx = cr.x + cr.width / 2, cy = cr.y + cr.height / 2;
    const covers = filledRects.some((c) => {
      const p = (c as { path: { x: number; y: number; width: number; height: number } }).path;
      return cx >= p.x && cx < p.x + p.width && cy >= p.y && cy < p.y + p.height;
    });
    expect(covers).toBe(false);
  });

  it('paints the resize bands, so the scene cannot show through the border', () => {
    const win = createWindow(opts);
    const filled = win.draw(ctx).filter(
      (c) => c.kind === 'path' && c.path.kind === 'rect' && c.fill !== undefined,
    ) as Array<{ path: { x: number; y: number; width: number; height: number } }>;
    const covered = (px: number, py: number) => filled.some(
      (c) => px >= c.path.x && px < c.path.x + c.path.width
        && py >= c.path.y && py < c.path.y + c.path.height,
    );
    const cr = win.contentRect;
    expect(covered(100 + M.edge / 2, cr.y + 10)).toBe(true);        // left band
    expect(covered(300 - M.edge / 2, cr.y + 10)).toBe(true);        // right band
    expect(covered(200, 250 - M.edge / 2)).toBe(true);              // bottom band
  });

  describe('stance, grade, emphasis, and tint', () => {
    type Cmd = ReturnType<ReturnType<typeof createWindow>['draw']>[number];
    const bandColor = (cmds: Cmd[]) => {
      const c = cmds.find((c) => c.kind === 'path' && c.fill !== undefined) as { fill: { paint: { color: string } } };
      return c.fill.paint.color;
    };
    const ring = (cmds: Cmd[]) =>
      cmds.find((c) => c.kind === 'path' && c.stroke !== undefined && c.path.kind === 'rect') as
        | { stroke: { paint: { color: string }; width: number; dash?: number[] } }
        | undefined;
    const title = (cmds: Cmd[]) => JSON.stringify(cmds.find((c) => c.kind === 'text'));
    const rgb = (css: string) => css.match(/[\d.]+/g)!.slice(0, 3).map(Number);

    it('draws the base look with neither', () => {
      const cmds = createWindow(opts).draw(ctx);
      expect(bandColor(cmds)).toBe(ctx.tokens['--wzl-surface-raised']);
      expect(ring(cmds)?.stroke.paint.color).toBe(ctx.tokens['--wzl-border']);
    });

    it('draws a grade\'s color in the ring and title, and mixes it into the fill in oklab', () => {
      const cmds = createWindow({ ...opts, grade: 'danger' }).draw(ctx);
      expect(ring(cmds)?.stroke.paint.color).toBe(ctx.tokens['--wzl-danger']);
      expect(title(cmds)).toContain(ctx.tokens['--wzl-danger']);
      // Chrome's color-mix(in oklab, #d94a3f 14%, #25272c).
      expect(ctx.tokens['--wzl-surface-raised']).toBe('#25272c');
      rgb(bandColor(cmds)).forEach((v, i) => { expect(Math.abs(v - [61, 46, 48][i])).toBeLessThanOrEqual(1); });
    });

    it('draws a title that follows the text color as a concrete color, since a canvas has no currentColor', () => {
      for (const stance of [undefined, 'aside'] as const) {
        // A color function's alpha moves to the paint's opacity, so the color itself is the solid hex.
        expect(title(createWindow({ ...opts, stance }).draw(ctx))).toMatch(/"color":"#e6e7e9","opacity":0\.\d+/);
      }
    });

    it('strokes the ring inside the bounds, as a DOM border sits', () => {
      const r = ring(createWindow(opts).draw(ctx)) as unknown as { path: Record<string, number>; stroke: { width: number } };
      const half = r.stroke.width / 2;
      expect(half).toBeGreaterThan(0);
      expect(r.path).toMatchObject({ x: 100 + half, y: 100 + half, width: 200 - r.stroke.width, height: 150 - r.stroke.width });
    });

    it('drops the ring where a stance sets no border width, and dashes it where it says dashed', () => {
      expect(ring(createWindow({ ...opts, stance: 'clarify' }).draw(ctx))).toBeUndefined();
      expect(ring(createWindow({ ...opts, stance: 'debug' }).draw(ctx))?.stroke.dash?.length).toBeGreaterThan(0);
    });

    it('drops the ring where a stance sets border-style none or hidden beside a positive width, rect and round', () => {
      const stroked = (cmds: Cmd[]) => cmds.filter((c) => c.kind === 'path' && c.stroke !== undefined && c.stroke.width === 3);
      for (const style of ['none', 'hidden']) {
        const tokens = { ...ctx.tokens, '--wzl-stance-debug-border-width': '3px', '--wzl-stance-debug-border-style': style };
        const c = { ...ctx, tokens };
        expect(stroked(createWindow({ ...opts, stance: 'debug' }).draw(c))).toHaveLength(0);
        expect(stroked(createWindow({ ...opts, stance: 'debug', shape: 'round', height: 200 }).draw(c))).toHaveLength(0);
      }
      const solid = { ...ctx, tokens: { ...ctx.tokens, '--wzl-stance-debug-border-width': '3px', '--wzl-stance-debug-border-style': 'solid' } };
      expect(stroked(createWindow({ ...opts, stance: 'debug' }).draw(solid))).toHaveLength(1);
      expect(stroked(createWindow({ ...opts, stance: 'debug', shape: 'round', height: 200 }).draw(solid))).toHaveLength(1);
    });

    it('resolves a tint through the draw context: an index as the tint ref, a color source as given', () => {
      const color = vi.fn(() => '#d94a3f');
      const indexed = bandColor(createWindow({ ...opts, tint: 3 }).draw({ ...ctx, color }));
      expect(color).toHaveBeenCalledWith({ ref: 'tint', index: 3 });
      const accent = { ref: 'accent' };
      expect(bandColor(createWindow({ ...opts, tint: accent }).draw({ ...ctx, color }))).toBe(indexed);
      expect(color).toHaveBeenLastCalledWith(accent);
      expect(indexed).not.toBe(ctx.tokens['--wzl-surface-raised']);
    });

    it('draws a tint nothing answers as no tint', () => {
      const plain = bandColor(createWindow(opts).draw(ctx));
      expect(bandColor(createWindow({ ...opts, tint: { ref: 'nope' } }).draw({ ...ctx, color: () => undefined }))).toBe(plain);
    });

    it('lets a grade outrank emphasis in the ring and title, as the generated CSS does', () => {
      const loud = createWindow({ ...opts, emphasis: 'high' }).draw(ctx);
      expect(ring(loud)?.stroke.paint.color).toBe(ctx.tokens['--wzl-accent-fg']);
      expect(title(loud)).toContain(ctx.tokens['--wzl-accent-fg']);
      const both = createWindow({ ...opts, emphasis: 'high', grade: 'danger' }).draw(ctx);
      expect(ring(both)?.stroke.paint.color).toBe(ctx.tokens['--wzl-danger']);
    });

    it('draws a low emphasis title in the muted text color, over a stance\'s', () => {
      const aside = title(createWindow({ ...opts, stance: 'aside' }).draw(ctx));
      expect(aside).not.toBe(title(createWindow(opts).draw(ctx)));
      expect(title(createWindow({ ...opts, stance: 'aside', emphasis: 'low' }).draw(ctx))).toBe(title(createWindow(opts).draw(ctx)));
    });

    it('redraws on setStance, setGrade, setEmphasis, and setTint', () => {
      const onChange = vi.fn();
      const win = createWindow({ ...opts, onChange });
      win.setStance('debug');
      win.setGrade('danger');
      win.setEmphasis('low');
      win.setTint(2);
      expect(onChange).toHaveBeenCalledTimes(4);
      expect(ring(win.draw(ctx))?.stroke.paint.color).toBe(ctx.tokens['--wzl-danger']);
    });
  });

  describe('titlebar: false', () => {
    const bare = { ...opts, titlebar: false as const };

    it('draws no title and no close glyph', () => {
      const cmds = createWindow(bare).draw(ctx);
      expect(cmds.some((c) => c.kind === 'text')).toBe(false);
      expect(cmds.some((c) => c.kind === 'path' && c.path.kind === 'polygon')).toBe(false);
    });

    it('insets the content by the resize band on all four sides', () => {
      const cr = createWindow(bare).contentRect;
      expect(cr).toEqual({
        x: 100 + M.edge, y: 100 + M.edge,
        width: 200 - M.edge * 2, height: 150 - M.edge * 2,
      });
    });

    it('moves when the interior is dragged, since there is no bar to grab', () => {
      const onMove = vi.fn();
      const win = createWindow({ ...bare, onMove });
      win.onPointer({ type: 'down', x: 200, y: 175, native: null });
      win.onPointer({ type: 'move', x: 230, y: 195, native: null });
      expect(win.bounds).toMatchObject({ x: 130, y: 120, width: 200, height: 150 });
      expect(onMove).toHaveBeenCalled();
    });

    it('still resizes from the edges', () => {
      const win = createWindow(bare);
      win.onPointer({ type: 'down', x: 299, y: 175, native: null });
      win.onPointer({ type: 'move', x: 329, y: 175, native: null });
      expect(win.bounds).toMatchObject({ width: 230 });
    });
  });

  it('hitTest covers the whole window including the interior', () => {
    const win = createWindow(opts);
    expect(win.hitTest(200, 200)).toBe(true);
    expect(win.hitTest(99, 100)).toBe(false);
  });

  it('takes the default claim set, so no press falls through to the scene', () => {
    const win = createWindow(opts);
    expect(win.claims).toBeUndefined();
  });

  it('drags the titlebar to move, and reports via onMove', () => {
    const onMove = vi.fn();
    const win = createWindow({ ...opts, onMove });
    win.onPointer({ type: 'down', x: 150, y: 100 + M.titleH / 2, native: null });
    win.onPointer({ type: 'move', x: 170, y: 100 + M.titleH / 2 + 10, native: null });
    expect(win.bounds).toMatchObject({ x: 120, y: 110, width: 200, height: 150 });
    expect(onMove).toHaveBeenCalled();
  });

  it('keeps dragging when onMove snaps the window through setBounds', () => {
    const snap = (v: number) => Math.round(v / 50) * 50;
    const win = createWindow({ ...opts, onMove: (b) => win.setBounds({ ...b, x: snap(b.x), y: snap(b.y) }) });
    const y = 100 + M.titleH / 2;
    win.onPointer({ type: 'down', x: 150, y, native: null });
    win.onPointer({ type: 'move', x: 160, y, native: null });
    expect(win.bounds).toMatchObject({ x: 100, y: 100 });
    win.onPointer({ type: 'move', x: 230, y, native: null });
    expect(win.bounds).toMatchObject({ x: 200, y: 100 });
    win.onPointer({ type: 'move', x: 290, y: y + 60, native: null });
    expect(win.bounds).toMatchObject({ x: 250, y: 150 });
  });

  it('keeps resizing when onResize constrains the window through setBounds', () => {
    const win = createWindow({ ...opts, onResize: (b) => win.setBounds({ ...b, height: b.width * 0.75 }) });
    win.onPointer({ type: 'down', x: 299, y: 175, native: null });
    win.onPointer({ type: 'move', x: 309, y: 175, native: null });
    win.onPointer({ type: 'move', x: 339, y: 175, native: null });
    expect(win.bounds).toMatchObject({ width: 240, height: 180 });
  });

  it('pulls the window back onto a host that shrank past it, and reports the move', () => {
    const onMove = vi.fn();
    const win = createWindow({ ...opts, x: 900, y: 100, onMove });
    win.draw({ ...ctx, dims: { width: 1200, height: 600 } });
    expect(onMove).not.toHaveBeenCalled();
    win.draw({ ...ctx, dims: { width: 700, height: 600 } });
    expect(win.bounds).toMatchObject({ x: 500, y: 100 });
    expect(onMove).toHaveBeenCalledWith(win.bounds);
    win.draw({ ...ctx, dims: { width: 0, height: 0 } });
    expect(win.bounds).toMatchObject({ x: 500, y: 100 });
  });

  it('drags the east edge to resize, and reports via onResize', () => {
    const onResize = vi.fn();
    const win = createWindow({ ...opts, onResize });
    win.onPointer({ type: 'down', x: 299, y: 175, native: null });
    win.onPointer({ type: 'move', x: 329, y: 175, native: null });
    expect(win.bounds).toMatchObject({ x: 100, y: 100, width: 230, height: 150 });
    expect(onResize).toHaveBeenCalled();
  });

  it('cancel restores the bounds the drag started from', () => {
    const win = createWindow(opts);
    win.onPointer({ type: 'down', x: 150, y: 100 + M.titleH / 2, native: null });
    win.onPointer({ type: 'move', x: 250, y: 300, native: null });
    win.onPointer({ type: 'cancel', native: null });
    expect(win.bounds).toMatchObject({ x: 100, y: 100, width: 200, height: 150 });
  });

  it('reports the bounds a cancel restores through the same callback the drag used', () => {
    const onMove = vi.fn();
    const onResize = vi.fn();
    const win = createWindow({ ...opts, onMove, onResize });
    win.onPointer({ type: 'down', x: 299, y: 175, native: null });
    win.onPointer({ type: 'move', x: 329, y: 175, native: null });
    win.onPointer({ type: 'cancel', native: null });
    expect(onResize).toHaveBeenLastCalledWith(expect.objectContaining({ x: 100, y: 100, width: 200, height: 150 }));

    win.onPointer({ type: 'down', x: 150, y: 100 + M.titleH / 2, native: null });
    win.onPointer({ type: 'move', x: 170, y: 100 + M.titleH / 2 + 10, native: null });
    win.onPointer({ type: 'cancel', native: null });
    expect(onMove).toHaveBeenLastCalledWith(expect.objectContaining({ x: 100, y: 100 }));
    expect(onResize).toHaveBeenCalledTimes(2);
  });

  it('a press-and-release on the close box fires onClose; a drag off it does not', () => {
    const onClose = vi.fn();
    const win = createWindow({ ...opts, onClose });
    const cx = 300 - M.edge - M.closeSize / 2, cy = 100 + M.titleH / 2;
    win.onPointer({ type: 'down', x: cx, y: cy, native: null });
    win.onPointer({ type: 'up', x: cx, y: cy, native: null });
    expect(onClose).toHaveBeenCalledTimes(1);

    win.onPointer({ type: 'down', x: cx, y: cy, native: null });
    win.onPointer({ type: 'up', x: 150, y: 200, native: null });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes from the top pixel of the close box, inside the north band', () => {
    const onClose = vi.fn(), onResize = vi.fn();
    const win = createWindow({ ...opts, onClose, onResize });
    const x = 300 - M.edge - M.closeSize / 2, y = 100 + (M.titleH - M.closeSize) / 2 + 0.5;
    win.onPointer({ type: 'down', x, y, native: null });
    win.onPointer({ type: 'up', x, y, native: null });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onResize).not.toHaveBeenCalled();
  });

  it('a press and release in the interior fires onContentClick', () => {
    const onContentClick = vi.fn();
    const win = createWindow({ ...opts, onContentClick });
    win.onPointer({ type: 'down', x: 200, y: 175, native: null });
    win.onPointer({ type: 'up', x: 200, y: 175, native: null });
    expect(onContentClick).toHaveBeenCalledWith({ x: 200, y: 175 });
  });

  it('a press that became a drag does not fire onContentClick', () => {
    const onContentClick = vi.fn();
    const win = createWindow({ ...opts, titlebar: false as const, onContentClick });
    win.onPointer({ type: 'down', x: 200, y: 175, native: null });
    win.onPointer({ type: 'move', x: 240, y: 175, native: null });
    win.onPointer({ type: 'up', x: 240, y: 175, native: null });
    expect(onContentClick).not.toHaveBeenCalled();
    expect(win.bounds).toMatchObject({ x: 140 });
  });

  it('a press in the interior released on the frame does not fire onContentClick', () => {
    const onContentClick = vi.fn();
    const win = createWindow({ ...opts, onContentClick });
    win.onPointer({ type: 'down', x: 300 - M.edge - 1, y: 175, native: null });
    win.onPointer({ type: 'up', x: 300 - M.edge + 1, y: 175, native: null });
    expect(onContentClick).not.toHaveBeenCalled();
  });

  it('any move ends the click: the dispatcher sends one only past the drag threshold', () => {
    const onContentClick = vi.fn();
    const win = createWindow({ ...opts, titlebar: false as const, onContentClick });
    win.onPointer({ type: 'down', x: 200, y: 175, native: null });
    win.onPointer({ type: 'move', x: 201, y: 175, native: null });
    win.onPointer({ type: 'up', x: 201, y: 175, native: null });
    expect(onContentClick).not.toHaveBeenCalled();
  });

  it('presses outside the interior do not fire onContentClick', () => {
    const onContentClick = vi.fn();
    const win = createWindow({ ...opts, onContentClick });
    const bar = { x: 150, y: 100 + M.titleH / 2 };
    win.onPointer({ type: 'down', ...bar, native: null });
    win.onPointer({ type: 'up', ...bar, native: null });
    win.onPointer({ type: 'down', x: 299, y: 175, native: null });
    win.onPointer({ type: 'up', x: 299, y: 175, native: null });
    expect(onContentClick).not.toHaveBeenCalled();
  });

  it('contentRect tracks a resize', () => {
    const win = createWindow(opts);
    win.onPointer({ type: 'down', x: 299, y: 175, native: null });
    win.onPointer({ type: 'move', x: 329, y: 175, native: null });
    expect(win.contentRect.width).toBe(230 - M.edge * 2);
  });

  it('setBounds mid-drag ends the drag rather than rebasing from a stale origin', () => {
    const win = createWindow(opts);
    win.onPointer({ type: 'down', x: 150, y: 100 + M.titleH / 2, native: null });
    win.setBounds({ x: 400, y: 400, width: 200, height: 150 });
    win.onPointer({ type: 'move', x: 250, y: 200, native: null });
    expect(win.bounds).toMatchObject({ x: 400, y: 400 });
  });

  it('setBounds clamps to the minimum size', () => {
    const win = createWindow({ ...opts, minWidth: 80, minHeight: 60 });
    win.setBounds({ x: 0, y: 0, width: 10, height: 10 });
    expect(win.bounds).toMatchObject({ width: 80, height: 60 });
  });
});

describe('window widget stays on the host', () => {
  const drawn = () => {
    const win = createWindow(opts);
    win.draw(ctx);
    return win;
  };
  const grabTitle = (win: ReturnType<typeof createWindow>) =>
    win.onPointer({ type: 'down', x: 150, y: 100 + M.titleH / 2, native: null });

  it('a move drag cannot push the window past the far edges', () => {
    const win = drawn();
    grabTitle(win);
    win.onPointer({ type: 'move', x: 5000, y: 5000, native: null });
    expect(win.bounds.x).toBe(600);
    expect(win.bounds.y).toBe(450);
  });

  it('a move drag cannot push the window past the near edges', () => {
    const win = drawn();
    grabTitle(win);
    win.onPointer({ type: 'move', x: -5000, y: -5000, native: null });
    expect(win.bounds.x).toBe(0);
    expect(win.bounds.y).toBe(0);
  });

  it('setBounds lands the window on the host', () => {
    const win = drawn();
    win.setBounds({ x: 5000, y: 5000, width: 200, height: 150 });
    expect(win.bounds).toEqual({ x: 600, y: 450, width: 200, height: 150 });
  });

  it('leaves position alone until a draw has reported the host size', () => {
    const win = createWindow(opts);
    win.setBounds({ x: 5000, y: 5000, width: 200, height: 150 });
    expect(win.bounds.x).toBe(5000);
  });

  it('leaves position alone after a draw at no area, then holds it at the first size with area', () => {
    const win = createWindow(opts);
    win.draw({ ...ctx, dims: { width: 0, height: 0 } });
    win.setBounds({ x: 300, y: 200, width: 200, height: 150 });
    expect(win.bounds.x).toBe(300);
    win.draw(ctx);
    expect(win.bounds).toEqual({ x: 300, y: 200, width: 200, height: 150 });
  });

  it('stops a north resize at the canvas top, its bottom held, through the release', () => {
    const onResize = vi.fn();
    const win = createWindow({ ...opts, onResize });
    win.draw(ctx);
    win.onPointer({ type: 'down', x: 200, y: 101, native: null });
    win.onPointer({ type: 'move', x: 200, y: -80, native: null });
    expect(win.bounds).toEqual({ x: 100, y: 0, width: 200, height: 250 });
    win.onPointer({ type: 'up', x: 200, y: -120, native: null });
    expect(win.bounds).toEqual({ x: 100, y: 0, width: 200, height: 250 });
    expect(onResize).toHaveBeenLastCalledWith({ x: 100, y: 0, width: 200, height: 250 });
  });

  it('stops a round window\'s north rim pull at the canvas top', () => {
    const win = createWindow({ id: 'r', title: 'R', shape: 'round', x: 100, y: 50, width: 200, height: 200 });
    win.draw(ctx);
    win.onPointer({ type: 'down', x: 200, y: 52, native: null });
    win.onPointer({ type: 'move', x: 200, y: -100, native: null });
    expect(win.bounds).toEqual({ x: 75, y: 0, width: 250, height: 250 });
  });

  it('puts a canceled move back onto a canvas that narrowed under the drag', () => {
    const onMove = vi.fn();
    const win = createWindow({ ...opts, x: 400, width: 100, onMove });
    win.draw({ ...ctx, dims: { width: 500, height: 600 } });
    win.onPointer({ type: 'down', x: 450, y: 100 + M.titleH / 2, native: null });
    win.onPointer({ type: 'move', x: 440, y: 100 + M.titleH / 2, native: null });
    win.draw({ ...ctx, dims: { width: 350, height: 600 } });
    win.onPointer({ type: 'cancel', native: null });
    expect(win.bounds).toEqual({ x: 250, y: 100, width: 100, height: 150 });
    expect(onMove).toHaveBeenLastCalledWith({ x: 250, y: 100, width: 100, height: 150 });
  });

  it('puts a canceled edge resize back onto a canvas that narrowed under the drag', () => {
    const win = createWindow({ ...opts, x: 400, width: 100 });
    win.draw({ ...ctx, dims: { width: 500, height: 600 } });
    win.onPointer({ type: 'down', x: 401, y: 175, native: null });
    win.onPointer({ type: 'move', x: 381, y: 175, native: null });
    win.draw({ ...ctx, dims: { width: 350, height: 600 } });
    win.onPointer({ type: 'cancel', native: null });
    expect(win.bounds).toEqual({ x: 250, y: 100, width: 100, height: 150 });
  });

  it('puts a canceled drag back exactly where it began on an unchanged canvas, overhang and all', () => {
    const win = drawn();
    win.onPointer({ type: 'down', x: 299, y: 175, native: null });
    win.onPointer({ type: 'move', x: 1000, y: 175, native: null });
    win.onPointer({ type: 'up', x: 1000, y: 175, native: null });
    const overhanging = win.bounds;
    expect(overhanging.x + overhanging.width).toBeGreaterThan(800);
    win.onPointer({ type: 'down', x: 150, y: 100 + M.titleH / 2, native: null });
    win.onPointer({ type: 'move', x: 160, y: 100 + M.titleH / 2, native: null });
    win.onPointer({ type: 'cancel', native: null });
    expect(win.bounds).toEqual(overhanging);
  });

  it('does not fight a resize drag that crosses the host edge', () => {
    const win = drawn();
    win.onPointer({ type: 'down', x: 299, y: 175, native: null });
    win.onPointer({ type: 'move', x: 900, y: 175, native: null });
    expect(win.bounds.x).toBe(100);
    expect(win.bounds.width).toBeGreaterThan(200);
  });
});

describe('window interior', () => {
  const at = (win: ReturnType<typeof createWindow>) => {
    const cr = win.contentRect;
    return { x: cr.x + cr.width / 2, y: cr.y + cr.height / 2 };
  };

  it('claims its interior by default', () => {
    const win = createWindow(opts);
    const p = at(win);
    expect(win.hitTest(p.x, p.y)).toBe(true);
    expect(win.passes?.(p.x, p.y)).toBe(false);
  });

  it('passes its interior on when asked, and keeps its frame', () => {
    const win = createWindow({ ...opts, interior: 'pass' });
    const p = at(win);
    expect(win.hitTest(p.x, p.y)).toBe(false);
    expect(win.passes?.(p.x, p.y)).toBe(true);
    expect(win.hitTest(150, 100 + M.titleH / 2)).toBe(true);
    expect(win.passes?.(150, 100 + M.titleH / 2)).toBe(false);
  });

  it('a bare passing interior is not a move handle', () => {
    const win = createWindow({ ...opts, titlebar: false, interior: 'pass' });
    const p = at(win);
    win.onPointer({ type: 'down', x: p.x, y: p.y, native: null });
    win.onPointer({ type: 'move', x: p.x + 30, y: p.y, native: null });
    expect(win.bounds.x).toBe(opts.x);
  });

  describe('bare and passing', () => {
    const bp = { ...opts, titlebar: false as const, interior: 'pass' as const };
    const gripY = 100 + (M.edge + M.grip) / 2;

    it('grows a grip strip across the top, and insets the content below it', () => {
      expect(createWindow(bp).contentRect).toEqual({
        x: 100 + M.edge, y: 100 + M.grip,
        width: 200 - M.edge * 2, height: 150 - M.grip - M.edge,
      });
    });

    it('moves when the grip is dragged, anywhere along it', () => {
      for (const x of [110, 200, 290]) {
        const onMove = vi.fn();
        const win = createWindow({ ...bp, onMove });
        expect(win.cursorAt?.(x, gripY)).toBe('move');
        win.onPointer({ type: 'down', x, y: gripY, native: null });
        win.onPointer({ type: 'move', x: x + 30, y: gripY + 20, native: null });
        win.onPointer({ type: 'up', x: x + 30, y: gripY + 20, native: null });
        expect(win.bounds).toEqual({ x: 130, y: 120, width: 200, height: 150 });
        expect(onMove).toHaveBeenCalled();
      }
    });

    it('never closes from the grip strip', () => {
      const onClose = vi.fn();
      const win = createWindow({ ...bp, onClose });
      win.onPointer({ type: 'down', x: 290, y: gripY, native: null });
      win.onPointer({ type: 'up', x: 290, y: gripY, native: null });
      expect(onClose).not.toHaveBeenCalled();
    });

    it('claims the grip and still passes the interior', () => {
      const win = createWindow(bp);
      expect(win.hitTest(200, gripY)).toBe(true);
      expect(win.passes?.(200, gripY)).toBe(false);
      const p = at(win);
      expect(win.hitTest(p.x, p.y)).toBe(false);
      expect(win.passes?.(p.x, p.y)).toBe(true);
    });

    it('still resizes from its top edge', () => {
      const win = createWindow(bp);
      win.onPointer({ type: 'down', x: 200, y: 101, native: null });
      win.onPointer({ type: 'move', x: 200, y: 81, native: null });
      expect(win.bounds).toMatchObject({ y: 80, height: 170 });
    });

    it('draws a grip, and no title', () => {
      const cmds = createWindow(bp).draw(ctx);
      expect(cmds.some((c) => c.kind === 'text')).toBe(false);
      expect(cmds.some((c) => c.kind === 'path' && c.path.kind === 'polygon')).toBe(true);
    });

    it('a claiming bare window grows no grip', () => {
      expect(createWindow({ ...bp, interior: 'claim' }).contentRect.y).toBe(100 + M.edge);
    });
  });

  it('a hidden window passes nothing', () => {
    const win = createWindow({ ...opts, interior: 'pass' });
    win.setHidden(true);
    const p = at(win);
    expect(win.passes?.(p.x, p.y)).toBe(false);
  });
});
