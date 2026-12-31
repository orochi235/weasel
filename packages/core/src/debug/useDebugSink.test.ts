import { describe, it, expect, afterEach } from 'vitest';
import { isCanvasFont, registerCanvasFont, unregisterCanvasFont } from '@weasel-js/font';
import { DEBUG_FONT } from './overlayPanels';
import { Suspense, createElement, startTransition, useLayoutEffect, type ReactNode } from 'react';
import { act, render, renderHook } from '@testing-library/react';
import type { RenderLayer } from 'core/layers/render';
import { createDebugSink } from './createDebugSink';
import { beginDebugFrame, useDebugSink } from './useDebugSink';
import { storeWorkerTiming, type TimedWorkerRun } from './frameStats';
import type { DebugFlags } from './types';

const layer = (id: string): RenderLayer<unknown> => ({ id, label: id, draw: () => [] });

describe('beginDebugFrame', () => {
  it('records the stack as painted: hidden layers dropped, in draw order, numbered by it', () => {
    const sink = createDebugSink({ layers: true });
    const layers = [layer('grid'), layer('selection'), layer('scene')];
    beginDebugFrame(sink, false, layers, { grid: false }, ['scene', 'grid', 'selection']);
    expect(sink.snapshot().layers.map((l) => [l.index, l.id])).toEqual([[0, 'scene'], [1, 'selection']]);
  });
});

describe('DebugFrame', () => {
  const stats = (id: string, drawCalls: number) =>
    ({ drawCalls, ms: 0, spans: [{ id, drawCalls, ms: 0 }], retained: { composited: 0, redrawn: 0, declined: 0, bytes: 0 } });

  it('records a paint cut across several renderers as one frame, bottom run first', () => {
    const sink = createDebugSink({ fps: true });
    const frame = beginDebugFrame(sink, true, [], {}, undefined)!;
    expect(frame.time()).toBeDefined();
    frame.end([
      { spans: [{ id: 'grid', start: 0, end: 1, buildMs: 0 }], render: stats('grid', 1) },
      { spans: [{ id: 'chrome', start: 0, end: 2, buildMs: 0 }], render: stats('chrome', 3) },
    ]);
    const recorded = sink.snapshot().frame!;
    expect(recorded.drawCalls).toBe(4);
    expect(recorded.layers.map((l) => [l.id, l.drawCalls])).toEqual([['grid', 1], ['chrome', 3]]);
  });

  it('adds matching worker results only while their paint is the latest', () => {
    const sink = createDebugSink({ fps: true });
    const first = beginDebugFrame(sink, true, [], {}, undefined)!;
    const a: TimedWorkerRun = { worker: 'a' };
    const b: TimedWorkerRun = { worker: 'b' };
    const missing: TimedWorkerRun = { worker: 'c' };
    const workerTiming = { drawCalls: 7, buildMs: 1, dispatchMs: 2 };
    first.time();
    first.end([a, b, missing]);
    expect(sink.snapshot().frame).toMatchObject({ drawCalls: 0, partial: true });
    storeWorkerTiming(b, workerTiming);
    storeWorkerTiming(a, workerTiming);
    expect(sink.snapshot().frame).toMatchObject({ drawCalls: 14, partial: true });

    const next = beginDebugFrame(sink, true, [], {}, undefined)!;
    next.time();
    next.end([]);
    storeWorkerTiming(missing, workerTiming);
    expect(sink.snapshot().frame).toMatchObject({ drawCalls: 0 });
    expect(sink.snapshot().frame?.partial).toBeUndefined();
  });

  it('records nothing for an untimed paint', () => {
    const sink = createDebugSink({ fps: true });
    const frame = beginDebugFrame(sink, true, [], {}, undefined)!;
    frame.end([{ spans: [], render: stats('a', 1) }]);
    expect(sink.snapshot().frame).toBeNull();
  });
});

describe('useDebugSink', () => {
  it('keeps its sink and what it holds when only highlight changes, recording the new ids', () => {
    const { result, rerender } = renderHook(({ debug }: { debug: DebugFlags }) => useDebugSink(debug), {
      initialProps: { debug: { viewport: true, highlight: ['a'] } },
    });
    const { sink, overlay } = result.current;
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    sink!.recordViewport('pan', view, view);
    rerender({ debug: { viewport: true, highlight: ['b'] } });
    expect(result.current.sink).toBe(sink);
    expect(sink!.snapshot().viewport).not.toBeNull();
    // A new overlay object, so the stack recomposes and repaints.
    expect(result.current.overlay).not.toBe(overlay);
    sink!.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
    sink!.recordBounds('b', { x: 0, y: 0, width: 1, height: 1 });
    expect(sink!.snapshot().bounds.map((b) => b.id)).toEqual(['b']);
  });
});

describe('useDebugSink across a change of flags', () => {
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const moved = { x: 10, y: 0, scale: { x: 1, y: 1 } };

  it('keeps its sink and its viewport record when an unrelated feature is turned on', () => {
    const { result, rerender } = renderHook(({ debug }: { debug: DebugFlags }) => useDebugSink(debug), {
      initialProps: { debug: { viewport: true } as DebugFlags },
    });
    const { sink } = result.current;
    sink!.recordViewport('pan', view, moved);
    rerender({ debug: { viewport: true, layers: true } });
    expect(result.current.sink).toBe(sink);
    expect(sink!.snapshot().viewport).toMatchObject({ kind: 'pan', from: view, to: moved });
  });

  it('lets a gesture that took the sink before a toggle keep recording where the overlay reads', () => {
    const { result, rerender } = renderHook(({ debug }: { debug: DebugFlags }) => useDebugSink(debug), {
      initialProps: { debug: { viewport: true } as DebugFlags },
    });
    const held = result.current.getDebug()!;
    rerender({ debug: { viewport: true, fps: true } });
    held.recordViewport('pan', view, moved);
    expect(result.current.getDebug()!.snapshot().viewport).toMatchObject({ to: moved });
    expect(result.current.frameStats).toBe(true);
  });

  it('drops retained debug data when flags turn off and on between paints', () => {
    const enabled: DebugFlags = { viewport: true, snap: true, fps: true };
    const { result, rerender } = renderHook(({ debug }: { debug: DebugFlags }) => useDebugSink(debug), {
      initialProps: { debug: enabled },
    });
    const sink = result.current.sink!;
    sink.beginFrame();
    sink.recordViewport('pan', view, moved);
    sink.snapWriter().write([{ point: { x: 10, y: 0 }, accepted: true }]);
    sink.recordFrame({ drawCalls: 1, paintMs: 2, layers: [] });
    sink.endFrame?.();
    rerender({ debug: { layers: true } });
    rerender({ debug: enabled });
    expect(sink.snapshot()).toMatchObject({ viewport: null, snap: [], frame: null, paints: [] });
  });

  it('keeps a held sink through a full disable and re-enable', () => {
    const { result, rerender } = renderHook(({ debug }: { debug: DebugFlags | false }) => useDebugSink(debug), {
      initialProps: { debug: { viewport: true } as DebugFlags | false },
    });
    const held = result.current.getDebug()!;
    rerender({ debug: false });
    expect(result.current.getDebug()).toBeNull();
    held.recordViewport('pan', view, moved);
    expect(held.snapshot().viewport).toBeNull();
    rerender({ debug: { viewport: true } });
    held.recordViewport('pan', view, moved);
    expect(result.current.getDebug()!.snapshot().viewport).toMatchObject({ to: moved });
  });

  it("hands a child's layout effect the highlight of the commit it runs in", () => {
    const seen: string[][] = [];
    let sink: ReturnType<typeof useDebugSink>['sink'] = null;
    const Child = ({ id }: { id: string }): ReactNode => {
      useLayoutEffect(() => {
        sink!.beginFrame();
        sink!.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
        sink!.recordBounds('b', { x: 0, y: 0, width: 1, height: 1 });
        seen.push(sink!.snapshot().bounds.map((r) => r.id));
      }, [id]);
      return null;
    };
    const Host = ({ id }: { id: string }): ReactNode => {
      sink = useDebugSink({ highlight: [id] }).sink;
      return createElement(Child, { id });
    };
    const { rerender } = render(createElement(Host, { id: 'a' }));
    rerender(createElement(Host, { id: 'b' }));
    expect(seen).toEqual([['a'], ['b']]);
  });
});

describe("useDebugSink and the overlay's face", () => {
  afterEach(() => { unregisterCanvasFont(DEBUG_FONT); });

  it('shares one hold between two canvases, gone after the last leaves', () => {
    unregisterCanvasFont(DEBUG_FONT);
    const a = renderHook(() => useDebugSink({ layers: true }));
    const b = renderHook(() => useDebugSink({ fps: true }));
    expect(isCanvasFont(DEBUG_FONT)).toBe(true);
    a.unmount();
    expect(isCanvasFont(DEBUG_FONT)).toBe(true);
    b.unmount();
    expect(isCanvasFont(DEBUG_FONT)).toBe(false);
  });

  it('lets go of it when debugging turns off, and keeps it across a change of highlight', () => {
    unregisterCanvasFont(DEBUG_FONT);
    const { rerender } = renderHook(({ debug }: { debug: DebugFlags | false }) => useDebugSink(debug), {
      initialProps: { debug: { highlight: ['a'] } as DebugFlags | false },
    });
    rerender({ debug: { highlight: ['b'] } });
    expect(isCanvasFont(DEBUG_FONT)).toBe(true);
    rerender({ debug: false });
    expect(isCanvasFont(DEBUG_FONT)).toBe(false);
  });

  it('leaves a face the app registered itself', () => {
    unregisterCanvasFont(DEBUG_FONT);
    const release = registerCanvasFont(DEBUG_FONT);
    renderHook(() => useDebugSink({ layers: true })).unmount();
    expect(isCanvasFont(DEBUG_FONT)).toBe(true);
    release();
  });
});

describe('useDebugSink with the URL config', () => {
  it('keeps its sink when an override lays a highlight over the URL config and then lifts it', () => {
    window.history.replaceState(null, '', '?debug=viewport');
    try {
      const { result, rerender } = renderHook(({ debug }: { debug: DebugFlags | undefined }) => useDebugSink(debug), {
        initialProps: { debug: undefined as DebugFlags | undefined },
      });
      const { sink } = result.current;
      expect(sink).not.toBeNull();
      rerender({ debug: { viewport: true, highlight: ['a'] } });
      expect(result.current.sink).toBe(sink);
      rerender({ debug: undefined });
      expect(result.current.sink).toBe(sink);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('useDebugSink under a discarded render', () => {
  const never = new Promise<never>(() => {});
  const Stall = (): ReactNode => { throw never; };
  let sink: ReturnType<typeof useDebugSink>['sink'] = null;
  const Host = ({ highlight, stall }: { highlight: string[]; stall: boolean }): ReactNode => {
    sink = useDebugSink({ viewport: true, highlight }).sink;
    return stall ? createElement(Stall) : null;
  };
  const tree = (highlight: string[], stall: boolean) =>
    createElement(Suspense, { fallback: null }, createElement(Host, { highlight, stall }));

  it('keeps the committed highlight when a render with another one is thrown away', async () => {
    const { rerender } = render(tree(['a'], false));
    await act(async () => { startTransition(() => rerender(tree(['b'], true))); });
    await act(async () => { rerender(tree(['a'], false)); });
    sink!.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
    sink!.recordBounds('b', { x: 0, y: 0, width: 1, height: 1 });
    expect(sink!.snapshot().bounds.map((b) => b.id)).toEqual(['a']);
  });
});
