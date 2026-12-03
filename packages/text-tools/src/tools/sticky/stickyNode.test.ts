import { describe, it, expect, vi } from 'vitest';
import { STICKY_DEFAULTS, stickyData, stickyNodeFactory } from './stickyNode';
import { solid } from '@weasel-js/paint';
import { textEditJoin } from '../../editor/sceneTextDrafts';

describe('stickyData', () => {
  it('is an empty text node on the default paper', () => {
    expect(stickyData({})).toEqual({
      text: '',
      background: STICKY_DEFAULTS.background,
      padding: STICKY_DEFAULTS.padding,
      style: STICKY_DEFAULTS.style,
      verticalAlign: STICKY_DEFAULTS.verticalAlign,
      overflow: 'clip',
      minSize: STICKY_DEFAULTS.minSize,
      fill: { paint: { kind: 'solid', color: '#000' } },
      edge: STICKY_DEFAULTS.edge,
      shadow: STICKY_DEFAULTS.shadow,
    });
  });

  it('clips its text to the note and keeps a minimum size, by default', () => {
    expect(STICKY_DEFAULTS.overflow).toBe('clip');
    expect(STICKY_DEFAULTS.minSize.width).toBeGreaterThan(0);
    expect(STICKY_DEFAULTS.minSize.height).toBeGreaterThan(0);
  });

  it('takes every field the tool names over its default', () => {
    const background = { paint: solid('#a6e1ff') };
    const fill = { paint: solid('#202020') };
    expect(stickyData({
      background, fill, padding: 4, style: { fontSize: 12 }, verticalAlign: 'top', text: 'x',
      overflow: 'visible', minSize: { width: 30, height: 20 },
      edge: { width: 3, shade: 0.5 }, shadow: { x: 1, y: 1, blur: 0, alpha: 0.5 },
    })).toEqual({
      text: 'x', background, fill, padding: 4, style: { ...STICKY_DEFAULTS.style, fontSize: 12 }, verticalAlign: 'top',
      overflow: 'visible', minSize: { width: 30, height: 20 },
      edge: { width: 3, shade: 0.5 }, shadow: { x: 1, y: 1, blur: 0, alpha: 0.5 },
    });
  });

  it('keeps the default style fields the tool\'s style leaves out', () => {
    expect(stickyData({ style: { fontFamily: 'Inter' } }).style).toEqual({ fontSize: 18, align: 'center', wrap: true, fontFamily: 'Inter' });
  });

  it('paints a note no paper, or its text no ink, when the tool option is set to none', () => {
    const data = stickyData({ paper: null, ink: null, background: { paint: solid('#a6e1ff') } });
    expect(data.background).toBeNull();
    expect(data.fill).toBeNull();
  });

  it('carries none of the insert bookkeeping onto the node', () => {
    const data = stickyData({ kind: 'sticky', originMode: 'corner', size: { width: 1, height: 1 } } as never);
    expect(Object.keys(data).sort()).toEqual([
      'background', 'edge', 'fill', 'minSize', 'overflow', 'padding', 'shadow', 'style', 'text', 'verticalAlign',
    ]);
  });
});

describe('stickyNodeFactory', () => {
  it('mints the sticky data from the insert extras and leaves the pose to the dep', () => {
    const built = stickyNodeFactory({ x: 0, y: 0, width: 10, height: 10 }, { kind: 'sticky', padding: 3 });
    expect(built?.data).toEqual(stickyData({ padding: 3 }));
    expect(built?.pose).toBeUndefined();
  });

  it('opens an empty note for typing as one undo with its first edit, and leaves one with text alone', () => {
    const startEdit = vi.fn();
    const empty = stickyNodeFactory({ x: 0, y: 0, width: 10, height: 10 }, { kind: 'sticky' })!;
    expect(empty.batch?.('n')).toEqual(textEditJoin('n'));
    empty.inserted?.('n', { get: (name: string) => (name === 'textEdit' ? { startEdit } : undefined) } as never);
    expect(startEdit).toHaveBeenCalledWith('n', { caret: 0 });
    const full = stickyNodeFactory({ x: 0, y: 0, width: 10, height: 10 }, { kind: 'sticky', text: 'hi' })!;
    expect(full.batch).toBeUndefined();
    expect(full.inserted).toBeUndefined();
  });
});
