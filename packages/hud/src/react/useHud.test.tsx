import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRef } from 'react';
import { useHud, useHudContribution } from './useHud';
import type { CanvasExtensionApi } from '@weasel-js/core';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { createPaintedCursorState } from '@weasel-js/core';
import { ThemeProvider } from '@weasel-js/theme/react';
import type { ReactNode } from 'react';

const IDENTITY_VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function makeApi(): CanvasExtensionApi {
  return {
    element: null,
    surface: null,
    getSurfaceRect: () => ({ x: 0, y: 0, width: 0, height: 0 }),
    clientToWorld: (x: number, y: number): [number, number] => [x, y],
    requestRedraw: vi.fn(),
    subscribeFrame: vi.fn(() => () => {}),
    subscribeBeforePaint: vi.fn(() => () => {}),
    subscribeResume: vi.fn(() => () => {}),
    hitTestExtras: vi.fn(() => null),
    registerLayer: vi.fn(() => () => {}),
    getView: vi.fn(() => IDENTITY_VIEW),
    setView: vi.fn(),
    subscribeView: vi.fn(() => () => {}),
    getPaintedVersion: vi.fn(() => 0),
    paintedCursor: createPaintedCursorState(),
    cursorSink: { setBase() {}, setOverride() {} },
    getDebug: () => null,
    canvasKey: {},
    pickAt: async () => 0,
    readIds: async () => ({ x: 0, y: 0, width: 0, height: 0, data: new Uint32Array(0) }), readIdsSync: () => null, worker: null,
  };
}

describe('useHud', () => {
  beforeEach(() => {
    _resetFontRegistryForTests();
    global.fetch = vi.fn(async () => new Response('{"common":{"lineHeight":1},"info":{"face":"x","size":1},"chars":[],"kernings":[]}')) as never;
    global.createImageBitmap = vi.fn(async () => ({ close() {} } as ImageBitmap));
  });

  it('attaches on mount when ref is populated', () => {
    const api = makeApi();
    function useHarness() {
      const ref = useRef<CanvasExtensionApi>(api);
      const hud = useHud(ref);
      return hud;
    }
    const { result } = renderHook(useHarness);
    expect(result.current.attached).toBe(true);
    expect(api.registerLayer).toHaveBeenCalledTimes(1);
  });

  it('moves to the canvas a different ref holds', () => {
    const a = makeApi();
    const b = makeApi();
    const refA = { current: a };
    const refB = { current: b };
    const { rerender } = renderHook(({ ref }) => useHud(ref), { initialProps: { ref: refA } });
    rerender({ ref: refB });
    expect(b.registerLayer).toHaveBeenCalledTimes(1);
  });

  it('detaches on unmount', () => {
    const api = makeApi();
    function useHarness() {
      const ref = useRef<CanvasExtensionApi>(api);
      const hud = useHud(ref);
      return hud;
    }
    const { result, unmount } = renderHook(useHarness);
    expect(result.current.attached).toBe(true);
    unmount();
    expect(result.current.attached).toBe(false);
  });

  it('returns the same Hud across re-renders', () => {
    const api = makeApi();
    function useHarness() {
      const ref = useRef<CanvasExtensionApi>(api);
      const hud = useHud(ref);
      return hud;
    }
    const { result, rerender } = renderHook(useHarness);
    const first = result.current;
    act(() => { rerender(); });
    expect(result.current).toBe(first);
  });

  it('stays attached across re-renders when the font is an object written inline', () => {
    const api = makeApi();
    const { rerender } = renderHook(() => {
      const ref = useRef<CanvasExtensionApi>(api);
      return useHud(ref, { font: { metricsUrl: '/inter.json', atlasUrl: '/inter.png' } });
    });
    act(() => { rerender(); });
    expect(api.registerLayer).toHaveBeenCalledTimes(1);
  });

  it('keeps one contribution across re-renders when the font is an object written inline', () => {
    const { result, rerender } = renderHook(() => {
      const hud = useHud();
      return useHudContribution(hud, { font: { metricsUrl: '/inter.json', atlasUrl: '/inter.png' } });
    });
    const first = result.current;
    act(() => { rerender(); });
    expect(result.current).toBe(first);
  });

  it('attaches through its contribution when given no ref', () => {
    const api = makeApi();
    const { result } = renderHook(() => {
      const hud = useHud();
      return { hud, entry: useHudContribution(hud) };
    });
    expect(result.current.hud.attached).toBe(false);
    const detach = result.current.entry.attach!(api, { get: () => undefined });
    expect(result.current.hud.attached).toBe(true);
    expect(api.registerLayer).toHaveBeenCalledTimes(1);
    detach();
    expect(result.current.hud.attached).toBe(false);
  });

  it('gives an entry with no HUD an attach that binds no HUD', () => {
    const { result } = renderHook(() => useHudContribution());
    const api = { element: document.createElement('div'), surface: null, registerLayer: vi.fn(), requestRedraw: vi.fn() };
    const detach = result.current.attach!(api as unknown as CanvasExtensionApi, { get: () => undefined });
    expect(api.registerLayer).not.toHaveBeenCalled();
    expect(api.requestRedraw).not.toHaveBeenCalled();
    detach();
  });

  it('restyles in place on a theme change, keeping the canvas, the entry, and focus', () => {
    const api = makeApi();
    let mode = 'light';
    const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider selection={{ mode }}>{children}</ThemeProvider>;
    const { result, rerender } = renderHook(() => {
      const ref = useRef<CanvasExtensionApi>(api);
      const hud = useHud(ref);
      return { hud, entry: useHudContribution(hud) };
    }, { wrapper });
    const { hud, entry } = result.current;
    const w = { id: 'w', bounds: { x: 0, y: 0, width: 10, height: 10 }, hidden: false, focusable: true,
      draw: () => [], hitTest: () => true, onPointer: () => {}, dispose: () => {} };
    hud.add(w);
    hud.focus(w);
    vi.mocked(api.requestRedraw).mockClear();
    mode = 'dark';
    act(() => { rerender(); });
    expect(api.registerLayer).toHaveBeenCalledTimes(1);
    expect(hud.focused).toBe(w);
    expect(result.current.entry).toBe(entry);
    expect(api.requestRedraw).toHaveBeenCalled();
  });
});

