import { renderHook } from '@testing-library/react';
import type { ToolsApi } from '@weasel-js/core';
import { describe, expect, it, vi } from 'vitest';
import { useSceneToolSlot } from './useSceneToolSlot';

function canvasTools(
  active: string | null,
  registry: Record<string, object> = { select: {}, pen: {} },
): ToolsApi {
  const tools = {
    active,
    registry,
    setActive: vi.fn((id: string) => {
      tools.active = id;
    }),
  };
  return tools as unknown as ToolsApi;
}

describe('useSceneToolSlot', () => {
  it('keeps a slot naming a tool the canvas lacks while the canvas settles on its own first tool', () => {
    const slot = { activeToolId: 'tug', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    result.current(canvasTools(null));
    result.current(canvasTools(null));
    result.current(canvasTools('select'));
    expect(slot.setActiveTool).not.toHaveBeenCalled();
  });

  it('hands the slot a tool the canvas changes to after it has one', () => {
    const slot = { activeToolId: 'tug', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    result.current(canvasTools(null));
    result.current(canvasTools('select'));
    result.current(canvasTools('pen'));
    expect(slot.setActiveTool).toHaveBeenCalledWith('pen');
  });

  it('pushes the slot onto a settling canvas, and leaves the slot alone while it catches up', () => {
    const slot = { activeToolId: 'pen', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    const mounting = canvasTools(null);
    result.current(mounting);
    expect(mounting.setActive).toHaveBeenCalledWith('pen');
    result.current(canvasTools('select'));
    result.current(canvasTools('pen'));
    expect(slot.setActiveTool).not.toHaveBeenCalled();
  });

  it('moves the slot when a canvas that settled on no tool takes one', () => {
    const slot = { activeToolId: null, setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    result.current(canvasTools(null, { rect: {} }));
    result.current(canvasTools('rect', { rect: {} }));
    expect(slot.setActiveTool).toHaveBeenCalledWith('rect');
  });

  it('pushes the slot onto a canvas that registers its tool after mounting', () => {
    const slot = { activeToolId: 'pen', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    result.current(canvasTools('select', { select: {} }));
    const later = canvasTools('select', { select: {}, pen: {} });
    result.current(later);
    expect(later.setActive).toHaveBeenCalledWith('pen');
    expect(slot.setActiveTool).not.toHaveBeenCalled();
  });

  it('sends the canvas back to a tool the slot returns to before the canvas reports the one between', () => {
    let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { result, rerender } = renderHook(() => useSceneToolSlot(slot));
    // A canvas that has not re-rendered since: its `active` still reads what it last reported.
    const canvas = { ...canvasTools('select'), setActive: vi.fn() } as unknown as ToolsApi;
    result.current(canvas);
    slot = { ...slot, activeToolId: 'pen' };
    rerender();
    slot = { ...slot, activeToolId: 'select' };
    rerender();
    expect(canvas.setActive).toHaveBeenLastCalledWith('select');
  });

  it('moves the slot on a pick after two requests that left the canvas where it was', () => {
    let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { result, rerender } = renderHook(() => useSceneToolSlot(slot));
    result.current(canvasTools('select', { select: {}, pen: {}, rect: {} }));
    slot = { ...slot, activeToolId: 'pen' };
    rerender();
    slot = { ...slot, activeToolId: 'select' };
    rerender();
    result.current(canvasTools('rect', { select: {}, pen: {}, rect: {} }));
    expect(slot.setActiveTool).toHaveBeenCalledWith('rect');
  });

  it('withdraws the keys it reported as it unmounts', () => {
    const setToolShortcuts = vi.fn();
    const slot = { activeToolId: 'select', setActiveTool: vi.fn(), setToolShortcuts };
    const { result, unmount } = renderHook(() => useSceneToolSlot(slot));
    result.current({ ...canvasTools('select'), shortcuts: {} } as unknown as ToolsApi);
    expect(setToolShortcuts).toHaveBeenLastCalledWith({ select: [], pen: [] });
    unmount();
    expect(setToolShortcuts).toHaveBeenLastCalledWith(undefined);
  });
});
