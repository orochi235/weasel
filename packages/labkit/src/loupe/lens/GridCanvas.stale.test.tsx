import { act, render } from '@testing-library/react';
import { beforeAll, expect, test, vi } from 'vitest';
import type { LensSource, LensSourceRequest } from '../sources/lensSource';
import { GridCanvas } from './GridCanvas';
import { drawPixelGrid } from './pixelGrid';

vi.mock('./pixelGrid', async (load) => ({
  ...(await load<typeof import('./pixelGrid')>()),
  drawPixelGrid: vi.fn(),
  readBitmap: (bitmap: { width: number; height: number }) => ({
    width: bitmap.width,
    height: bitmap.height,
    data: new Uint8ClampedArray(bitmap.width * bitmap.height * 4),
  }),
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
