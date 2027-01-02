import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createCursorSink, createPaintedCursorState, type CursorSink, type CursorSpec } from '@weasel-js/cursor';
import type { ToolsApi } from '../../tools/overlayBinding';
import { useToolCursor } from './useToolCursor';

const toolsWith = (cursor: CursorSpec): ToolsApi =>
  ({ active: 'brush', routed: 'brush', hotkeyEngaged: null, registry: { brush: { id: 'brush', cursor } } }) as unknown as ToolsApi;

describe('useToolCursor', () => {
  it('reapplies the current cursor when the element or painted tier changes', () => {
    const first = document.createElement('canvas');
    const second = document.createElement('canvas');
    const element = { current: first };
    const store = createPaintedCursorState();
    let paint = true;
    const sink = createCursorSink({ element: () => element.current, painted: () => paint ? store : undefined });
    const tools = toolsWith({ glyph: 'brush', worldRadius: 8, fallback: 'crosshair' });
    const { rerender } = renderHook(() => useToolCursor(sink, tools, element, undefined, paint));
    expect(first.style.cursor).toBe('none');
    paint = false;
    rerender();
    expect(first.style.cursor).toBe('crosshair');
    sink.setOverride({ kind: 'css', css: 'grab' });
    element.current = second;
    rerender();
    expect(second.style.cursor).toBe('grab');
    sink.setOverride(null);
    expect(second.style.cursor).toBe('crosshair');
    paint = true;
    rerender();
    expect(second.style.cursor).toBe('none');
  });

  it('restores the detached input cursor whenever the tool supplies none', () => {
    const input = document.createElement('div');
    input.style.cursor = 'text';
    const element = { current: document.createElement('canvas') as HTMLElement };
    const sink = createCursorSink({ element: () => element.current, painted: () => undefined });
    const state: { tools?: ToolsApi; rest: string | null } = { rest: 'crosshair' };
    const { rerender } = renderHook(() => useToolCursor(sink, state.tools, element, state.rest));
    expect(element.current.style.cursor).toBe('crosshair');

    element.current = input;
    state.rest = null;
    rerender();
    expect(input.style.cursor).toBe('text');

    state.tools = toolsWith('grab');
    rerender();
    expect(input.style.cursor).toBe('grab');

    state.tools = undefined;
    rerender();
    expect(input.style.cursor).toBe('text');
  });

  it('writes the base again when only a painted cursor\'s mark changes', () => {
    const setBase = vi.fn();
    const sink: CursorSink = { setBase, setOverride: vi.fn() };
    const { rerender } = renderHook(({ tools }) => useToolCursor(sink, tools, null, undefined), {
      initialProps: { tools: toolsWith({ glyph: 'crosshair', mark: 'add', worldRadius: 4 }) },
    });
    rerender({ tools: toolsWith({ glyph: 'crosshair', mark: 'remove', worldRadius: 4 }) });
    expect(setBase.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'painted', mark: 'remove' });
  });

  it('releases the base on unmount and not between tool changes', () => {
    const release = vi.fn();
    const sink: CursorSink = { setBase: vi.fn(), setOverride: vi.fn(), release };
    const { rerender, unmount } = renderHook(({ tools }) => useToolCursor(sink, tools, null, undefined), {
      initialProps: { tools: toolsWith('crosshair') },
    });
    rerender({ tools: toolsWith('grab') });
    expect(release).not.toHaveBeenCalled();
    unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('writes no tool cursor when input routes to no tool', () => {
    const setBase = vi.fn();
    const sink: CursorSink = { setBase, setOverride: vi.fn() };
    const tools = { ...toolsWith('crosshair'), routed: null } as ToolsApi;
    renderHook(() => useToolCursor(sink, tools, null, 'default'));
    expect(setBase).toHaveBeenLastCalledWith(null, 'default');
  });

  it('logs a throwing cursor() once per tool and writes no tool cursor', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const setBase = vi.fn();
      const sink: CursorSink = { setBase, setOverride: vi.fn() };
      const tools = toolsWith((() => { throw new Error('no mode'); }) as unknown as CursorSpec);
      const { rerender } = renderHook(({ rest }) => useToolCursor(sink, tools, null, rest), { initialProps: { rest: 'default' } });
      rerender({ rest: 'auto' });
      expect(setBase).toHaveBeenLastCalledWith(null, 'auto');
      expect(error).toHaveBeenCalledTimes(1);
      expect(String(error.mock.calls[0]![0])).toContain('"brush"');
    } finally {
      error.mockRestore();
    }
  });

  it('logs a static cursor resolveCursor rejects once per tool, as a throwing cursor(), and writes no tool cursor', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const setBase = vi.fn();
      const sink: CursorSink = { setBase, setOverride: vi.fn() };
      const tools = toolsWith({ glyph: 'crosshair', size: Infinity });
      const { rerender } = renderHook(({ rest }) => useToolCursor(sink, tools, null, rest), { initialProps: { rest: 'default' } });
      rerender({ rest: 'auto' });
      expect(setBase).toHaveBeenLastCalledWith(null, 'auto');
      expect(error).toHaveBeenCalledTimes(1);
      expect(String(error.mock.calls[0]![0])).toContain('"brush"');
    } finally {
      error.mockRestore();
    }
  });
});
