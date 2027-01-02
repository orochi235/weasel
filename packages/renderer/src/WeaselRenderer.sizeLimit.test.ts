/** A canvas whose CSS size at its `dpr` is past what the device can draw: drawn whole, at a lower density. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from './testing/glRecorder';
import { fakeGpuDevice } from './testing/fakeGpuDevice';
import { WeaselRenderer } from './WeaselRenderer';

interface Opened { r: WeaselRenderer; canvas: HTMLCanvasElement }
type Size = { width: number; height: number; dpr: number };

function onWebGPU(limit: number, size: Size): Opened {
  const fake = fakeGpuDevice();
  Object.defineProperty(fake.device, 'limits', { value: { ...fake.device.limits, maxTextureDimension2D: limit } });
  const canvas = fake.canvas as HTMLCanvasElement;
  return { canvas, r: new WeaselRenderer({ gpu: { device: fake.device, canvas, context: fake.context }, ...size }) };
}

/** A context whose limits allow `limit`, and whose drawing buffer is never longer than `given` on a side. */
function onWebGL(limit: number, size: Size, given = Infinity): Opened & { setLimit(n: number | null): void } {
  const { gl } = createGLRecorder();
  let now: number | null = limit;
  const limited = new Proxy(gl, {
    get(target, key) {
      if (key === 'drawingBufferWidth') return now === null ? 0 : Math.min(given, target.canvas.width);
      if (key === 'drawingBufferHeight') return now === null ? 0 : Math.min(given, target.canvas.height);
      const value: unknown = Reflect.get(target, key);
      if (key !== 'getParameter') return value;
      return (name: number): unknown => (
        name === target.MAX_TEXTURE_SIZE || name === target.MAX_RENDERBUFFER_SIZE
          ? now : (value as (n: number) => unknown).call(target, name));
    },
  });
  const canvas = gl.canvas as HTMLCanvasElement;
  return { canvas, r: new WeaselRenderer({ gl: limited, canvas, ...size }), setLimit: (n) => { now = n; } };
}

describe.each([['WebGPU', onWebGPU], ['WebGL', onWebGL]] as const)('a canvas past the size limit on %s', (_, open) => {
  it('keeps the dpr it was given while it fits, up to the limit itself', () => {
    const { r, canvas } = open(1000, { width: 500, height: 200, dpr: 2 });
    expect([canvas.width, canvas.height, r.dpr]).toEqual([1000, 400, 2]);
  });

  it('draws both sides at the one density that fits the longer', () => {
    const wide = open(1000, { width: 800, height: 200, dpr: 2 });
    expect([wide.canvas.width, wide.canvas.height, wide.r.dpr]).toEqual([1000, 250, 1.25]);
    const tall = open(1000, { width: 300, height: 2000, dpr: 1 });
    expect([tall.canvas.width, tall.canvas.height, tall.r.dpr]).toEqual([150, 1000, 0.5]);
  });

  it('takes a limit the density divides unevenly without passing it', () => {
    for (const width of [701, 997, 1333.3, 4099]) {
      const { canvas, r } = open(1000, { width, height: 10, dpr: 3 });
      expect(canvas.width).toBe(1000);
      expect(Math.round(width * r.dpr)).toBe(1000);
    }
  });

  it('goes back to the dpr it was given once a resize fits', () => {
    const { r, canvas } = open(1000, { width: 800, height: 200, dpr: 2 });
    r.resize({ width: 400, height: 200, dpr: 2 });
    expect([canvas.width, canvas.height, r.dpr]).toEqual([800, 400, 2]);
    r.resize({ width: 2000, height: 200, dpr: 2 });
    expect([canvas.width, canvas.height, r.dpr]).toEqual([1000, 100, 0.5]);
  });
});

describe('a WebGL context that gives a smaller buffer than its limits allow', () => {
  it('draws the whole picture in the buffer it gave', () => {
    const { r, canvas } = onWebGL(4096, { width: 800, height: 400, dpr: 2 }, 400);
    expect([canvas.width, canvas.height, r.dpr]).toEqual([400, 200, 0.5]);
  });

  it('fits a size set while the context was lost once it is back', () => {
    const { r, canvas, setLimit } = onWebGL(1000, { width: 100, height: 100, dpr: 2 });
    setLimit(null);
    r.resize({ width: 800, height: 200, dpr: 2 });
    expect(r.dpr).toBe(2);
    setLimit(1000);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect([canvas.width, canvas.height, r.dpr]).toEqual([1000, 250, 1.25]);
  });
});
