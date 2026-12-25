import { describe, expect, it } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import type { PathDrawCommand } from '@weasel-js/core/renderer';
import { createWindow } from './window';
import { windowLayoutFor } from './windowLayout';
import { GRIP_DOTS_HEIGHT } from './windowFrame';

const ctx = { dims: { width: 800, height: 600 }, defaultFont: 'D', color: () => '#000000', tokens: resolveTheme(weaselTheme, { mode: 'dark' }) };
const bare = { round: false, titlebar: false, passing: true };

describe('windowLayoutFor', () => {
  it('keeps a move strip below the north band of a grip no deeper than the band', () => {
    const l = windowLayoutFor({ ...bare, metrics: { edge: 10, grip: 10 } });
    const b = { x: 0, y: 0, width: 200, height: 150 };
    expect(l.shape.m.grip).toBe(10 + GRIP_DOTS_HEIGHT);
    expect(l.zoneAt(b, 100, 12)).toBe('title');
  });

  it('leaves the default grip as it was', () => {
    expect(windowLayoutFor(bare).shape.m).toMatchObject({ titleH: 14, grip: 14, edge: 6 });
  });

  it('draws the grip\'s dots inside the move strip', () => {
    const win = createWindow({ id: 'w', x: 0, y: 0, width: 200, height: 150, title: 'W', titlebar: false, interior: 'pass', metrics: { grip: 10 } });
    const dots = win.draw(ctx).find((c): c is PathDrawCommand => c.kind === 'path' && c.fill !== undefined && c.path.kind !== 'rect')!;
    expect(dots).toBeDefined();
    // The dots' top and bottom rows are both presses on the strip.
    const cy = (6 + 6 + GRIP_DOTS_HEIGHT) / 2;
    expect(win.cursorAt!(100, cy + GRIP_DOTS_HEIGHT / 2 - 0.01)).toBe('move');
    expect(win.cursorAt!(100, cy - GRIP_DOTS_HEIGHT / 2)).toBe('move');
  });

  it('keeps a titlebar strip below the north band when the titlebar is no deeper than it', () => {
    const l = windowLayoutFor({ round: false, titlebar: true, passing: false, metrics: { titleH: 4, edge: 6 } });
    expect(l.zoneAt({ x: 0, y: 0, width: 200, height: 150 }, 50, 6)).toBe('title');
  });

  it('never lets a minimum leave a rect window without an interior', () => {
    const l = windowLayoutFor({ ...bare, minWidth: 40, minHeight: 30, metrics: { edge: 16, grip: 18 } });
    const b = l.clampSize({ x: 0, y: 0, width: 40, height: 30 });
    const c = l.contentRect(b);
    expect(c.width).toBeGreaterThan(0);
    expect(c.height).toBeGreaterThan(0);
  });

  it('fits a titled window\'s close box across at its smallest', () => {
    const l = windowLayoutFor({ round: false, titlebar: true, passing: false, minWidth: 0, metrics: { edge: 6, closeSize: 14 } });
    expect(l.minW).toBe(26);
  });

  it('never lets a minimum leave a round window without an interior', () => {
    const l = windowLayoutFor({ round: true, titlebar: false, passing: true, minWidth: 20, metrics: { edge: 6, grip: 14 } });
    expect(l.contentRect(l.clampSize({ x: 0, y: 0, width: 20, height: 20 })).width).toBeGreaterThan(0);
  });

  it('holds a round window to the larger of its minima, both ways', () => {
    const l = windowLayoutFor({ round: true, titlebar: false, passing: false, minWidth: 80, minHeight: 160 });
    expect(l).toMatchObject({ minW: 160, minH: 160 });
    expect(windowLayoutFor({ round: true, titlebar: false, passing: false, minWidth: 80 })).toMatchObject({ minW: 80, minH: 80 });
  });

  it('holds a round window to its minimum height through construction, setBounds and a rim drag', () => {
    const win = createWindow({ id: 'w', title: 'W', shape: 'round', x: 0, y: 0, width: 100, height: 100, minWidth: 80, minHeight: 160 });
    expect(win.bounds.width).toBe(160);
    win.setBounds({ x: 0, y: 0, width: 100, height: 100 });
    expect(win.bounds).toMatchObject({ width: 160, height: 160 });
    win.onPointer({ type: 'down', x: 158, y: 80, native: null });
    win.onPointer({ type: 'move', x: 60, y: 80, native: null });
    expect(win.bounds).toMatchObject({ width: 160, height: 160 });
  });
});
