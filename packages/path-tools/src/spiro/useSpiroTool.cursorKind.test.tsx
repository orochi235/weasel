import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import type { SpiroPreviewState } from './spiroPreviewLayer';

const seen: { state?: () => SpiroPreviewState } = {};
vi.mock('./spiroPreviewLayer', async (importActual) => {
  const actual = await importActual<typeof import('./spiroPreviewLayer')>();
  return {
    ...actual,
    createSpiroPreviewLayer: (opts: Parameters<typeof actual.createSpiroPreviewLayer>[0]) => {
      seen.state = opts.state;
      return actual.createSpiroPreviewLayer(opts);
    },
  };
});

const { useSpiroTool } = await import('./useSpiroTool');

describe('the spiro cursor', () => {
  it('previews the kind the click would place, as Alt is pressed and let go with the pointer still', () => {
    let mods = { alt: false, ctrl: false, meta: false, shift: false };
    const heard = new Set<() => void>();
    const deps = {
      insert: { commit: () => 'n' },
      pointer: { get: () => ({ world: { x: 40, y: 10 } }), subscribe: () => () => {} },
      heldModifiers: { get: () => mods, subscribe: (fn: () => void) => { heard.add(fn); return () => { heard.delete(fn); }; } },
      operands: { get: () => [], set: () => {} },
      view: { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) },
    } as unknown as ActionDeps;
    const { result } = renderHook(() => useSpiroTool());
    const place = result.current.actions!.find((a) => a.id === 'spiro.placePoint')!;
    act(() => { (place.invoker as ImmediateInvoker).run(deps, { press: { x: 0, y: 0 } }); });
    expect(seen.state!().cursor?.kind).toBe('smooth');
    mods = { ...mods, alt: true };
    act(() => { heard.forEach((fn) => { fn(); }); });
    expect(seen.state!().cursor?.kind).toBe('corner');
    mods = { ...mods, alt: false };
    act(() => { heard.forEach((fn) => { fn(); }); });
    expect(seen.state!().cursor?.kind).toBe('smooth');
  });
});
