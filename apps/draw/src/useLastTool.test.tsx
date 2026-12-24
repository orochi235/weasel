import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ToolsApi } from '@weasel-js/core';
import { createModeRegistry, DEFAULT_MODES } from '@weasel-js/modes';
import { drawPrefs } from './prefs';
import { useLastTool } from './useLastTool';

function fakeTools(active: string | null, setActive = vi.fn()): ToolsApi {
  const registry = { select: {}, rect: {}, ellipse: {}, anchors: {} };
  // `has` answers true for the ambient `draw.pathOverlays` too, as the canvas's does.
  return { active, setActive, registry, has: (id: string) => id in registry || id === 'draw.pathOverlays' } as unknown as ToolsApi;
}

afterEach(() => act(() => drawPrefs().reset('tools.lastTool')));

describe('useLastTool', () => {
  it('activates the stored tool once the canvas has built its tools', () => {
    act(() => drawPrefs().set('tools.lastTool', 'rect'));
    const setActive = vi.fn();
    const { rerender } = renderHook(({ tools }) => useLastTool(tools), {
      initialProps: { tools: null as ToolsApi | null },
    });
    expect(setActive).not.toHaveBeenCalled();
    rerender({ tools: fakeTools('select', setActive) });
    expect(setActive).toHaveBeenCalledExactlyOnceWith('rect');
  });

  it('leaves the active tool alone when the stored one no longer exists', () => {
    act(() => drawPrefs().set('tools.lastTool', 'gone'));
    const setActive = vi.fn();
    renderHook(() => useLastTool(fakeTools('select', setActive)));
    expect(setActive).not.toHaveBeenCalled();
    expect(drawPrefs().get('tools.lastTool')).toBe('gone');
  });

  it('leaves the default tool active when the stored id is an ambient contribution, which no tool slot takes', () => {
    act(() => drawPrefs().set('tools.lastTool', 'draw.pathOverlays'));
    const setActive = vi.fn();
    renderHook(() => useLastTool(fakeTools('select', setActive)));
    expect(setActive).not.toHaveBeenCalled();
  });

  it('keeps the stored tool through StrictMode\'s remount while the restore is landing', () => {
    act(() => drawPrefs().set('tools.lastTool', 'gone'));
    renderHook(() => useLastTool(fakeTools('select')), { reactStrictMode: true });
    expect(drawPrefs().get('tools.lastTool')).toBe('gone');
  });

  it('stores each tool the user switches to', () => {
    const { rerender } = renderHook(({ tools }) => useLastTool(tools), {
      initialProps: { tools: fakeTools('select') },
    });
    rerender({ tools: fakeTools('ellipse') });
    expect(drawPrefs().get('tools.lastTool')).toBe('ellipse');
  });

  it('stores no tool picked in a mode that names a default tool', () => {
    const modes = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    const { rerender } = renderHook(({ tools }) => useLastTool(tools, modes), {
      initialProps: { tools: fakeTools('select') },
    });
    rerender({ tools: fakeTools('rect') });
    act(() => modes.setMode('path-edit'));
    rerender({ tools: fakeTools('anchors') });
    expect(drawPrefs().get('tools.lastTool')).toBe('rect');
  });
});
