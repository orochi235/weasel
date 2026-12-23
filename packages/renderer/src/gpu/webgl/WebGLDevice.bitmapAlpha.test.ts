import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { WebGLDevice } from './WebGLDevice';

const SAMPLING = { min: 'linear', mag: 'linear', wrapS: 'clamp', wrapT: 'clamp' } as const;

class FakeBitmap {
  readonly [Symbol.toStringTag] = 'ImageBitmap';
  width = 2;
  height = 2;
}
class FakeCanvas {
  width = 1;
  height = 1;
  getContext() { return { drawImage() {} }; }
}

describe('WebGLDevice ImageBitmap uploads', () => {
  beforeAll(() => {
    vi.stubGlobal('ImageBitmap', class ImageBitmap {});
    vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  });
  afterAll(() => vi.unstubAllGlobals());

  function uploaded(data: { premultiply: boolean; bitmapAlpha?: 'straight' | 'premultiplied' }): unknown {
    const rec = createGLRecorder();
    const gpu = new WebGLDevice(rec.gl);
    gpu.beginFrame();
    const bitmap = new FakeBitmap() as unknown as ImageBitmap;
    gpu.createTexture('rgba8', SAMPLING, { source: bitmap, ...data });
    const source = rec.calls.find((c) => c.name === 'texImage2D')!.args[5];
    return source === bitmap ? 'bitmap' : source instanceof FakeCanvas ? 'canvas' : source;
  }

  it('sends a bitmap known to hold straight texels as held, for a straight texture', () => {
    expect(uploaded({ premultiply: false, bitmapAlpha: 'straight' })).toBe('bitmap');
    expect(uploaded({ premultiply: true, bitmapAlpha: 'premultiplied' })).toBe('bitmap');
  });

  it('sends a bitmap through a canvas when it holds otherwise, or nothing says what it holds', () => {
    expect(uploaded({ premultiply: false })).toBe('canvas');
    expect(uploaded({ premultiply: false, bitmapAlpha: 'premultiplied' })).toBe('canvas');
    expect(uploaded({ premultiply: true, bitmapAlpha: 'straight' })).toBe('canvas');
  });
});
