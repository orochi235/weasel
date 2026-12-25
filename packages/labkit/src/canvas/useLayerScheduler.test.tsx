import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type CanvasLayerDescriptor, paintLayer, useLayerScheduler } from './useLayerScheduler';
import { DEFAULT_FRAME } from './worldSpec';

const view = { zoom: 1, pan: { x: 0, y: 0 } };
const size = { width: 10, height: 10, dpr: 1 };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

function fakeContext() {
  return {
    canvas: { width: 10, height: 10 },
    save: vi.fn(),
    restore: vi.fn(),
    reset: vi.fn(),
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
    expect(contexts.get('bad')?.reset).toHaveBeenCalledTimes(1);
    const good = contexts.get('good');
    expect(good?.restore).toHaveBeenCalledTimes(good?.save.mock.calls.length ?? -1);
    expect(good?.reset).not.toHaveBeenCalled();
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

/** A context that keeps a state stack and a clip as a canvas does, recording what each clear could reach. */
function stackedContext(width: number, height: number) {
  type State = { transform: number[]; clipped: boolean };
  let state: State = { transform: [1, 0, 0, 1, 0, 0], clipped: false };
  let saved: State[] = [];
  const clears: { rect: number[]; transform: number[]; clipped: boolean }[] = [];
  const ctx = {
    canvas: { width, height },
    save: () => saved.push({ ...state }),
    restore: () => {
      state = saved.pop() ?? state;
    },
    reset: () => {
      state = { transform: [1, 0, 0, 1, 0, 0], clipped: false };
      saved = [];
    },
    setTransform: (...t: number[]) => {
      state = { ...state, transform: t };
    },
    clip: () => {
      state = { ...state, clipped: true };
    },
    clearRect: (...rect: number[]) =>
      clears.push({ rect, transform: state.transform, clipped: state.clipped }),
    beginPath: () => {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, clears, depth: () => saved.length };
}

describe('paintLayer', () => {
  it('clears the whole backing store, rounded up past the layout size times the density', () => {
    const { ctx, clears } = stackedContext(152, 152);
    paintLayer(ctx, { id: 'l', visible: true, render: () => {} }, view, DEFAULT_FRAME, {
      width: 101,
      height: 101,
      dpr: 1.5,
    });
    expect(clears).toEqual([
      { rect: [0, 0, 152, 152], transform: [1, 0, 0, 1, 0, 0], clipped: false },
    ]);
  });

  it('leaves no saved state or clip behind a layer that saves, clips and throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctx, clears, depth } = stackedContext(10, 10);
    const broken: CanvasLayerDescriptor = {
      id: 'broken',
      visible: true,
      render: (c) => {
        c.save();
        c.clip();
        throw new Error('mid-draw');
      },
    };
    paintLayer(ctx, broken, view, DEFAULT_FRAME, size);
    expect(depth()).toBe(0);
    paintLayer(ctx, { id: 'good', visible: true, render: () => {} }, view, DEFAULT_FRAME, size);
    expect(clears.at(-1)?.clipped).toBe(false);
    expect(depth()).toBe(0);
  });
});
