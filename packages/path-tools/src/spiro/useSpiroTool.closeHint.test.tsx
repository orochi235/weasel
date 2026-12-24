/** The spiro tool's close hint shows exactly where a click would close the curve. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { KitSettingsOverrides } from '@weasel-js/react';
import type { ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import { createPointerStore } from '@weasel-js/routing/react';
import type { ModifierState } from '@weasel-js/core';
import { kitSettingsHost } from '../shared/testing/kitSettingsHost';
import { useSpiroTool } from './useSpiroTool';

const NONE: ModifierState = { alt: false, ctrl: false, meta: false, shift: false };
const viewAt = (scale: number) => ({ get: () => ({ x: 0, y: 0, scale: { x: scale, y: scale } }) });

/** A spiro of three points, the first at the origin, with the pointer still to come. */
function drawn(settings: KitSettingsOverrides = {}) {
  const pointer = createPointerStore();
  const closed: boolean[] = [];
  let keys = NONE;
  const heard = new Set<() => void>();
  const deps = {
    insert: { commit: (_b: unknown, extras: { closed: boolean }) => { closed.push(extras.closed); return 'n'; } },
    operands: { get: () => [], set: () => {} },
    pointer,
    heldModifiers: { get: () => keys, subscribe: (fn: () => void) => { heard.add(fn); return () => { heard.delete(fn); }; } },
    view: viewAt(1),
    rootView: { viewFor: (id: string | null) => viewAt(id === 'inset' ? 4 : 1) },
  } as unknown as ActionDeps;
  const host = kitSettingsHost(settings);
  const { result } = renderHook(() => useSpiroTool(), { wrapper: host.wrapper });
  const run = (id: string, params?: Record<string, unknown>) => {
    const action = result.current.actions!.find((a) => a.id === id)!;
    act(() => { (action.invoker as ImmediateInvoker).run(deps, params); });
  };
  const place = (x: number, y: number) => run('spiro.placePoint', { press: { x, y } });
  place(0, 0); place(100, 0); place(50, 80);
  return {
    place, run, closed, setSettings: host.set,
    hover: (x: number, y: number, viewId: string | null = null) => act(() => { pointer.set({ world: { x, y }, viewId }); }),
    hold: (mods: Partial<ModifierState>) => { keys = { ...NONE, ...mods }; act(() => { for (const fn of heard) fn(); }); },
    hinted: () => (result.current.cursor as () => string)() === 'pointer',
  };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('the spiro close hint', () => {
  it.each([
    { platform: 'MacIntel', mod: { meta: true }, other: { ctrl: true } },
    { platform: 'Win32', mod: { ctrl: true }, other: { meta: true } },
  ])('is off on $platform while the key held makes a click finish the curve open', ({ platform, mod, other }) => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
    const s = drawn();
    s.hover(2, 2);
    expect(s.hinted()).toBe(true);
    s.hold(mod);
    expect(s.hinted()).toBe(false);
    s.hold(other);
    expect(s.hinted()).toBe(true);
    s.hold({});
    expect(s.hinted()).toBe(true);
    s.run('spiro.finish');
    expect(s.closed).toEqual([false]);
  });

  it('follows a change to the close reach under a still pointer', () => {
    const s = drawn({ targets: { penCloseHitPx: 8 } });
    s.hover(10, 0);
    expect(s.hinted()).toBe(false);
    s.setSettings({ targets: { penCloseHitPx: 12 } });
    expect(s.hinted()).toBe(true);
    s.place(10, 0);
    expect(s.closed).toEqual([true]);
  });

  it('measures the reach at the zoom of the view the pointer is in', () => {
    const s = drawn();
    s.hover(5, 0);
    expect(s.hinted()).toBe(true);
    // 5 units is 20px at 4x.
    s.hover(5, 0, 'inset');
    expect(s.hinted()).toBe(false);
  });
});
