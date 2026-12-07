import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type CanvasLayerDescriptor, useLayerScheduler } from './useLayerScheduler';

const view = { zoom: 1, pan: { x: 0, y: 0 } };
const size = { width: 10, height: 10, dpr: 1 };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

function fakeContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
  };
}

function canvasesFor(ids: string[]) {
  const contexts = new Map<string, ReturnType<typeof fakeContext>>();
  const map = new Map<string, HTMLCanvasElement>();
  for (const id of ids) {
    const ctx = fakeContext();
    contexts.set(id, ctx);
    map.set(id, { getContext: () => ctx } as unknown as HTMLCanvasElement);
  }
  return { contexts, refs: { current: map } };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useLayerScheduler', () => {
  it('restores a throwing layer and still paints the layers after it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { contexts, refs } = canvasesFor(['bad', 'good']);
    const layers: CanvasLayerDescriptor[] = [
      {
        id: 'bad',
        visible: true,
        render: () => {
          throw new Error('broken image');
        },
      },
      { id: 'good', visible: true, render: vi.fn() },
    ];
    renderHook(() => useLayerScheduler({ layers, view, canvasRefs: refs, size }));
    await nextFrame();
    const bad = contexts.get('bad');
    expect(bad?.restore).toHaveBeenCalledTimes(bad?.save.mock.calls.length ?? -1);
    expect(layers[1]?.render).toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"bad"'), expect.any(Error));
  });

  it('starts each paint with an empty path', async () => {
    const { contexts, refs } = canvasesFor(['box']);
    const ctx = contexts.get('box');
    let pathBegun = false;
    const layers: CanvasLayerDescriptor[] = [
      {
        id: 'box',
        visible: true,
        render: () => {
          pathBegun = (ctx?.beginPath.mock.calls.length ?? 0) > 0;
        },
      },
    ];
    renderHook(() => useLayerScheduler({ layers, view, canvasRefs: refs, size }));
    await nextFrame();
    expect(pathBegun).toBe(true);
  });

  it('repaints only the layer whose descriptor changed when the layers array is replaced', async () => {
    const { refs } = canvasesFor(['a', 'b']);
    const a: CanvasLayerDescriptor = { id: 'a', visible: true, render: vi.fn() };
    const b: CanvasLayerDescriptor = { id: 'b', visible: true, render: vi.fn() };
    const { rerender } = renderHook(
      ({ layers }) => useLayerScheduler({ layers, view, canvasRefs: refs, size }),
      { initialProps: { layers: [a, b] } },
    );
    await nextFrame();
    vi.mocked(a.render).mockClear();
    const nextB: CanvasLayerDescriptor = { ...b, render: vi.fn() };
    rerender({ layers: [a, nextB] });
    await nextFrame();
    expect(nextB.render).toHaveBeenCalledTimes(1);
    expect(a.render).not.toHaveBeenCalled();
  });

  it('repaints a layer shown again after the view moved while it was hidden', async () => {
    const { refs } = canvasesFor(['a']);
    const a: CanvasLayerDescriptor = { id: 'a', visible: false, render: vi.fn() };
    const { rerender } = renderHook(
      ({ layers, v }) => useLayerScheduler({ layers, view: v, canvasRefs: refs, size }),
      { initialProps: { layers: [a], v: view } },
    );
    await nextFrame();
    const zoomed = { zoom: 2, pan: { x: 0, y: 0 } };
    rerender({ layers: [a], v: zoomed });
    await nextFrame();
    expect(a.render).not.toHaveBeenCalled();
    rerender({ layers: [{ ...a, visible: true }], v: zoomed });
    await nextFrame();
    expect(a.render).toHaveBeenCalledTimes(1);
  });

  it('forgets a removed layer it never got to paint while the document was hidden', () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const holders = new Set<Set<unknown>>();
    const add = Set.prototype.add;
    vi.spyOn(Set.prototype, 'add').mockImplementation(function (this: Set<unknown>, v: unknown) {
      if (v === 'doc-1') holders.add(this);
      return add.call(this, v);
    });
    const { refs } = canvasesFor([]);
    const layer = (id: string): CanvasLayerDescriptor => ({ id, visible: true, render: vi.fn() });
    const { rerender } = renderHook(
      ({ layers }) => useLayerScheduler({ layers, view, canvasRefs: refs, size }),
      { initialProps: { layers: [layer('doc-1')] } },
    );
    rerender({ layers: [layer('doc-2')] });
    rerender({ layers: [layer('doc-3')] });
    // The dirty set is the one that went on to take the later ids.
    const dirty = [...holders].filter((held) => held.has('doc-3'));
    expect(dirty).toHaveLength(1);
    expect(dirty[0]?.has('doc-1')).toBe(false);
  });
});
