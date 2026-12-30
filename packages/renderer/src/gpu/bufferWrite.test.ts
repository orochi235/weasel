import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { bytesOf } from './bufferWrite';
import type { GpuDevice } from './types';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';

describe('bytesOf', () => {
  it('refuses a source range past the end of a view over a larger buffer', () => {
    const view = new Float32Array(32).subarray(0, 10);
    expect(() => bytesOf(view, 5, 10)).toThrow(RangeError);
    expect(() => bytesOf(view, -1, 2)).toThrow(RangeError);
    expect(() => bytesOf(view, 11)).toThrow(RangeError);
    expect(bytesOf(view, 5, 5).byteLength).toBe(20);
    expect(bytesOf(view, 4).byteLength).toBe(24);
  });
});

const devices: [string, () => GpuDevice][] = [
  ['WebGL', () => new WebGLDevice(createGLRecorder().gl)],
  ['WebGPU', () => {
    const fake = fakeGpuDevice();
    return new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  }],
];

describe.each(devices)('a 16-bit index of 65535, which WebGL2 takes for a primitive restart, on %s', (_, open) => {
  const last = Uint16Array.from([65533, 65534, 65535, 0]);

  it.each([
    ['local', last],
    ['foreign', runInNewContext('new Uint16Array([65533, 65534, 65535, 0])') as Uint16Array],
  ])('refuses a %s view on every call that sends an index buffer', (_, last) => {
    const gpu = open();
    expect(() => gpu.createBuffer('index', last, 'static')).toThrow(RangeError);
    const buffer = gpu.createBuffer('index', 8, 'dynamic');
    expect(() => gpu.resizeBuffer(buffer, last, 'dynamic')).toThrow(/index 2 is 65535/);
    expect(() => gpu.writeBuffer(buffer, 0, last)).toThrow(RangeError);
  });

  it('is let past where it is not sent, not an index, or not 16-bit', () => {
    const gpu = open();
    const buffer = gpu.createBuffer('index', 8, 'dynamic');
    expect(() => gpu.writeBuffer(buffer, 0, last, 0, 2)).not.toThrow();
    expect(() => gpu.createBuffer('vertex', last, 'static')).not.toThrow();
    expect(() => gpu.createBuffer('index', Uint32Array.from([65535, 0, 1]), 'static')).not.toThrow();
  });
});
