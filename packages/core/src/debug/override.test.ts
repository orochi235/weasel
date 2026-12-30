import { describe, it, expect, expectTypeOf, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDebugOverride, withOverride } from './override';
import type { DebugFlags } from './types';

describe('withOverride', () => {
  it('leaves an overlay that is off, off, under an override that shows nothing', () => {
    expect(withOverride(false, {})).toBe(false);
    expect(withOverride(false, { bounds: false, highlight: [] })).toBe(false);
  });

  it('turns an overlay that is off on for an override that shows something', () => {
    expect(withOverride(false, { bounds: true })).toEqual({ bounds: true });
    expect(withOverride(false, { highlight: ['a'] })).toEqual({ highlight: ['a'] });
  });

  it('lays an override that turns a feature off over an overlay that is on', () => {
    expect(withOverride({ bounds: true, fps: true }, { bounds: false })).toEqual({ bounds: false, fps: true });
  });
});

describe('useDebugOverride', () => {
  afterEach(() => { window.history.replaceState(null, '', '/'); });

  it('answers the override laid over a canvas turned off, typed as more than `false`', () => {
    const { result } = renderHook(() => useDebugOverride(false));
    act(() => { result.current.setOverride({ bounds: true }); });
    expect(result.current.debug).toEqual({ bounds: true });
    expectTypeOf(result.current.debug).toEqualTypeOf<DebugFlags | false | undefined>();
  });

  it("lays the override over the URL's config as it is now, after a navigation", () => {
    window.history.replaceState(null, '', '/?debug=bounds');
    const { result, rerender } = renderHook(() => useDebugOverride(undefined));
    act(() => { result.current.setOverride({ highlight: ['a'] }); });
    expect(result.current.debug).toEqual({ bounds: true, highlight: ['a'] });
    window.history.pushState(null, '', '/?debug=origins');
    rerender();
    expect(result.current.debug).toEqual({ origins: true, highlight: ['a'] });
  });
});

it('reads changed base flags on rerender under an inspector override', () => {
  const flags: DebugFlags = { bounds: true };
  const { result, rerender } = renderHook(() => useDebugOverride(flags));
  act(() => { result.current.setOverride({ highlight: ['node'] }); });
  flags.bounds = false;
  rerender();
  expect(result.current.debug).toEqual({ bounds: false, highlight: ['node'] });
});
