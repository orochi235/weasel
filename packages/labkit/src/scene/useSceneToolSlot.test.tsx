import { renderHook } from '@testing-library/react';
import type { ToolsApi } from '@weasel-js/core';
import { describe, expect, it, vi } from 'vitest';
import { useSceneToolSlot } from './useSceneToolSlot';

/** A canvas whose tool moves at once and whose reports follow: `report` names what it last rendered. */
function canvas(ids: string[] = ['select', 'pen']) {
  let live: string | null = null;
  const setActive = vi.fn((id: string | null) => {
    live = id;
  });
  const api = (active: string | null, registered: string[]): ToolsApi =>
    ({
      active,
      activeNow: () => live,
      registry: Object.fromEntries(registered.map((id) => [id, {}])),
      shortcuts: {},
      setActive,
    }) as unknown as ToolsApi;
  return {
    setActive,
    live: () => live,
    /** Its report on a render made while `active` was live. */
    report: (active: string | null, registered = ids) => api(active, registered),
    /** A user's pick of `active`, and the report of it. */
    pick: (active: string | null, registered = ids) => {
      live = active;
      return api(active, registered);
    },
  };
}

describe('useSceneToolSlot', () => {
  it('keeps a slot naming a tool the canvas lacks while the canvas settles on its own first tool', () => {
    const slot = { activeToolId: 'tug', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    const { report, pick } = canvas();
    result.current(report(null));
    result.current(report(null));
    result.current(pick('select'));
    expect(slot.setActiveTool).not.toHaveBeenCalled();
  });

  it('hands the slot a tool the canvas changes to after it has one', () => {
    const slot = { activeToolId: 'tug', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    const { report, pick } = canvas();
    result.current(report(null));
    result.current(pick('select'));
    result.current(pick('pen'));
    expect(slot.setActiveTool).toHaveBeenCalledWith('pen');
  });

  it('pushes the slot onto a settling canvas, and leaves the slot alone while it catches up', () => {
    const slot = { activeToolId: 'pen', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    const { report, setActive } = canvas();
    result.current(report(null));
    expect(setActive).toHaveBeenCalledWith('pen');
    result.current(report('select'));
    result.current(report('pen'));
    expect(slot.setActiveTool).not.toHaveBeenCalled();
  });

  it('moves the slot when a canvas that settled on no tool takes one', () => {
    const slot = { activeToolId: null, setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    const { report, pick } = canvas(['rect']);
    result.current(report(null));
    result.current(pick('rect'));
    expect(slot.setActiveTool).toHaveBeenCalledWith('rect');
  });

  it('pushes the slot onto a canvas that registers its tool after mounting', () => {
    const slot = { activeToolId: 'pen', setActiveTool: vi.fn() };
    const { result } = renderHook(() => useSceneToolSlot(slot));
    const { report, pick, setActive } = canvas();
    result.current(pick('select', ['select']));
    result.current(report('select'));
    expect(setActive).toHaveBeenCalledWith('pen');
    expect(slot.setActiveTool).not.toHaveBeenCalled();
  });

  it('sends the canvas back to a tool the slot returns to before the canvas reports the one between', () => {
    let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { result, rerender } = renderHook(() => useSceneToolSlot(slot));
    const { pick, live } = canvas();
    result.current(pick('select'));
    slot = { ...slot, activeToolId: 'pen' };
    rerender();
    expect(live()).toBe('pen');
    slot = { ...slot, activeToolId: 'select' };
    rerender();
    expect(live()).toBe('select');
  });

  it.each(['rect', 'pen'])(
    'moves the slot on a pick of %s after two requests that left the canvas where it was',
    (picked) => {
      let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
      const { result, rerender } = renderHook(() => useSceneToolSlot(slot));
      const { pick } = canvas(['select', 'pen', 'rect']);
      result.current(pick('select'));
      slot = { ...slot, activeToolId: 'pen' };
      rerender();
      slot = { ...slot, activeToolId: 'select' };
      rerender();
      result.current(pick(picked));
      expect(slot.setActiveTool).toHaveBeenCalledWith(picked);
    },
  );

  it('moves the slot on a pick after the tool it asked for is unregistered', () => {
    let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { result, rerender } = renderHook(() => useSceneToolSlot(slot));
    const { pick } = canvas();
    result.current(pick('select'));
    slot = { ...slot, activeToolId: 'pen' };
    rerender();
    result.current(pick('hand', ['select', 'hand']));
    expect(slot.setActiveTool).toHaveBeenCalledWith('hand');
  });

  it('follows a canvas whose owner turns down the tool the slot asked for', () => {
    let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { report, pick, setActive } = canvas();
    const { result, rerender } = renderHook(() =>
      useSceneToolSlot(slot, (tools) => {
        if (tools.active === 'pen') setActive('select');
      }),
    );
    result.current(pick('select'));
    slot = { ...slot, activeToolId: 'pen' };
    rerender();
    result.current(report('pen'));
    expect(slot.setActiveTool).not.toHaveBeenCalled();
    result.current(report('select'));
    expect(slot.setActiveTool).toHaveBeenCalledWith('select');
  });

  it('leaves the slot on a tool the canvas lacks when the canvas reports the one asked for before it', () => {
    let slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { result, rerender } = renderHook(() => useSceneToolSlot(slot));
    const { report, pick } = canvas();
    result.current(pick('select'));
    slot = { ...slot, activeToolId: 'pen' };
    rerender();
    slot = { ...slot, activeToolId: 'tug' };
    rerender();
    result.current(report('pen'));
    expect(slot.setActiveTool).not.toHaveBeenCalled();
  });

  it('keeps a tool its first onToolsCreated picks, and moves the slot to it', () => {
    const slot = { activeToolId: 'select', setActiveTool: vi.fn() };
    const { report, setActive, live } = canvas(['select', 'rect', 'ellipse']);
    let first = true;
    const { result } = renderHook(() =>
      useSceneToolSlot(
        slot,
        (tools) => {
          if (first) tools.setActive('ellipse');
          first = false;
        },
        'rect',
      ),
    );
    setActive('rect');
    setActive.mockClear();
    result.current(report('rect'));
    expect(live()).toBe('ellipse');
    expect(slot.setActiveTool).toHaveBeenCalledWith('ellipse');
    result.current(report('ellipse'));
    expect(live()).toBe('ellipse');
    expect(setActive).toHaveBeenCalledTimes(1);
  });

  it('withdraws the keys it reported as it unmounts', () => {
    const setToolShortcuts = vi.fn();
    const slot = { activeToolId: 'select', setActiveTool: vi.fn(), setToolShortcuts };
    const { result, unmount } = renderHook(() => useSceneToolSlot(slot));
    result.current(canvas().pick('select'));
    expect(setToolShortcuts).toHaveBeenLastCalledWith({ select: [], pen: [] }, expect.anything());
    const owner = setToolShortcuts.mock.calls.at(-1)?.[1];
    unmount();
    expect(setToolShortcuts).toHaveBeenLastCalledWith(undefined, owner);
  });
});
