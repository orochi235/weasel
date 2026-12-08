import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { RenderLayer, SceneCanvasApi } from '@weasel-js/core';
import type { Hud } from '../hud';
import { useLoupe, type LoupeSettings } from './useLoupe';

const created = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock('../loupe/createLoupe', () => ({
  createLoupe: (opts: Record<string, unknown>) => {
    created.push(opts);
    return { window: { setHidden: vi.fn() }, setMode: vi.fn(), setFactor: vi.fn(), dispose: vi.fn() };
  },
}));

const SETTINGS: LoupeSettings = { visible: true, mode: 'vector', factor: 4 };
const EVENTS = { onColorChange: () => {}, onClose: () => {} };

function canvas(): { current: SceneCanvasApi } {
  return { current: { surface: {} as HTMLCanvasElement, element: null, requestRedraw: vi.fn(), getPaintedVersion: () => 0 } as unknown as SceneCanvasApi };
}

describe('useLoupe', () => {
  beforeEach(() => { created.length = 0; });

  it('re-renders the given layers', () => {
    const layers: RenderLayer<unknown>[] = [{ id: 'a', label: 'A', space: 'screen', draw: () => [] }];
    renderHook(() => useLoupe(canvas(), {} as Hud, layers, SETTINGS, EVENTS));
    expect(created[0]).toHaveProperty('source');
    expect(created[0]).not.toHaveProperty('views');
  });

  it('reads the pane of a shared surface its canvas paints, given layers', () => {
    const ref = canvas();
    const pane = { x: 420, y: 20, width: 380, height: 360 };
    Object.assign(ref.current, { getSurfaceRect: () => pane });
    renderHook(() => useLoupe(ref, {} as Hud, [], SETTINGS, EVENTS));
    expect((created[0]?.region as (() => unknown) | undefined)?.()).toEqual(pane);
  });

  it('paints the canvas as a view when given no layers', () => {
    const ref = canvas();
    renderHook(() => useLoupe(ref, {} as Hud, null, SETTINGS, EVENTS));
    expect(created[0]?.views).toBe(ref.current);
    expect(created[0]).not.toHaveProperty('source');
  });

  it('builds again over a new canvas given under the same ref', () => {
    const ref = canvas();
    const first = ref.current;
    const { rerender } = renderHook(() => useLoupe(ref, {} as Hud, null, SETTINGS, EVENTS));
    ref.current = canvas().current;
    rerender();
    expect(created).toHaveLength(2);
    expect(created[1]?.views).toBe(ref.current);
    expect(created[0]?.views).toBe(first);
  });

  it('repaints, and reads its color again, when the source is replaced', () => {
    const ref = canvas();
    const draw = (): [] => [];
    const { rerender } = renderHook(({ layers }) => useLoupe(ref, {} as Hud, layers, SETTINGS, EVENTS), {
      initialProps: { layers: [{ id: 'a', label: 'A', space: 'screen', draw }] as RenderLayer<unknown>[] },
    });
    const version = created[0]?.contentVersion as () => number;
    const before = version();
    rerender({ layers: [{ id: 'b', label: 'B', space: 'screen', draw }] });
    expect(ref.current.requestRedraw).toHaveBeenCalled();
    expect(version()).not.toBe(before);
  });
});
