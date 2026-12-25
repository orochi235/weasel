import { act, render } from '@testing-library/react';
import { beforeAll, expect, test, vi } from 'vitest';
import type { LensSource, LensSourceRequest } from '../sources/lensSource';
import { GridCanvas } from './GridCanvas';
import { LENS_REST_MS } from './lensTypes';
import { drawPixelGrid, readBitmap } from './pixelGrid';

vi.mock('./pixelGrid', async (load) => ({
  ...(await load<typeof import('./pixelGrid')>()),
  drawPixelGrid: vi.fn(),
  readBitmap: vi.fn((bitmap: { width: number; height: number }) => ({
    width: bitmap.width,
    height: bitmap.height,
    data: new Uint8ClampedArray(bitmap.width * bitmap.height * 4),
  })),
}));

beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => {} });
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => ctx,
  ) as unknown as HTMLCanvasElement['getContext'];
});

const request: LensSourceRequest<null> = {
  lensId: 'a',
  reticle: { x: 0, y: 0 },
  factor: 8,
  size: { width: 40, height: 40 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
};

const source: LensSource<null> = {
  kind: 'pixels',
  produces: 'pixels',
  label: () => 'Pixels',
  status: () => true,
  subscribe: () => () => {},
  attach: () => ({ update() {}, detach() {} }),
  capture: async () => ({
    bitmap: { width: 5, height: 5, close() {} } as unknown as ImageBitmap,
    dpr: 1,
    box: { width: 5, height: 5 },
    at: { x: 2.5, y: 2.5 },
  }),
};

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

test.each([
  ['a new reticle position', { reticle: { x: 1, y: 0 } }],
  ['a new factor', { factor: 16 }],
  ['a new size', { size: { width: 80, height: 40 } }],
])(
  'draws no grid from the last capture after %s, until a capture for it lands',
  async (_, patch) => {
    const { rerender } = render(<GridCanvas source={source} request={request} />);
    await settle();
    expect(vi.mocked(drawPixelGrid)).toHaveBeenCalledTimes(1);
    vi.mocked(drawPixelGrid).mockClear();
    rerender(<GridCanvas source={source} request={{ ...request, ...patch }} />);
    await settle();
    expect(vi.mocked(drawPixelGrid)).not.toHaveBeenCalled();
  },
);

test('treats a capture that throws before returning a promise as a failed capture', async () => {
  const capture = vi.fn(() => {
    throw new Error('gone');
  });
  const errors: unknown[] = [];
  const onError = (e: ErrorEvent) => {
    errors.push(e.error);
    e.preventDefault();
  };
  window.addEventListener('error', onError);
  try {
    render(<GridCanvas source={{ ...source, capture }} request={request} />);
    await settle();
  } finally {
    window.removeEventListener('error', onError);
  }
  expect(capture).toHaveBeenCalledTimes(1);
  expect(errors).toEqual([]);
});

test('keeps its grid, and follows with a capture a rest at a time, over a source that publishes every frame', async () => {
  vi.useFakeTimers();
  vi.mocked(drawPixelGrid).mockClear();
  const listeners = new Set<() => void>();
  const capture = vi.fn(source.capture);
  const publishing: LensSource<null> = {
    ...source,
    capture,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  const clear = vi.fn();
  try {
    render(<GridCanvas source={publishing} request={request} />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(drawPixelGrid).toHaveBeenCalledTimes(1);
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue({
      canvas: { width: 0, height: 0 },
      save() {},
      restore() {},
      setTransform() {},
      clearRect: clear,
    } as unknown as RenderingContext);
    for (let t = 0; t < 3 * LENS_REST_MS; t += 16)
      await act(async () => {
        for (const fn of listeners) fn();
        await vi.advanceTimersByTimeAsync(16);
      });
  } finally {
    vi.useRealTimers();
  }
  // The first capture and one per rest since, none of which cleared the grid while it was coming.
  expect(capture.mock.calls.length).toBeGreaterThanOrEqual(3);
  expect(capture.mock.calls.length).toBeLessThanOrEqual(4);
  expect(drawPixelGrid).toHaveBeenCalledTimes(capture.mock.calls.length);
  expect(clear).not.toHaveBeenCalled();
});

test('draws the lines without a tint over a capture whose pixels the browser will not hand over', async () => {
  vi.mocked(drawPixelGrid).mockClear();
  vi.mocked(readBitmap).mockImplementationOnce(() => {
    throw new DOMException('The canvas has been tainted by cross-origin data.', 'SecurityError');
  });
  render(<GridCanvas source={source} request={request} />);
  await settle();
  expect(drawPixelGrid).toHaveBeenCalledTimes(1);
  expect(vi.mocked(drawPixelGrid).mock.calls[0]?.[2]).toBeNull();
});
