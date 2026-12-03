import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import type { GlTexture } from './glResources';
import { WebGLDevice } from './WebGLDevice';

const SAMPLING = { min: 'linear', mag: 'linear', wrapS: 'clamp', wrapT: 'clamp' } as const;

function tainted(failing = false) {
  const rec = createGLRecorder();
  let fail = failing;
  const gl = new Proxy(rec.gl, {
    get: (target, name) => name === 'texImage2D' && fail
      ? () => { throw new DOMException('tainted', 'SecurityError'); }
      : Reflect.get(target, name),
  });
  const gpu = new WebGLDevice(gl);
  gpu.beginFrame();
  return { rec, gpu, arm: () => { fail = true; } };
}

describe('WebGLDevice texture uploads that throw', () => {
  it('frees the new texture and leaves its unit empty when the first upload throws', () => {
    const { rec, gpu } = tainted(true);
    const source = { width: 1, height: 1, data: new Uint8ClampedArray(4) } as ImageData;
    expect(() => gpu.createTexture('rgba8', SAMPLING, { source, premultiply: false })).toThrow('tainted');
    const made = rec.calls.find((c) => c.name === 'createTexture')!.result;
    expect(rec.calls.filter((c) => c.name === 'deleteTexture').map((c) => c.args[0])).toEqual([made]);
    expect(rec.calls.filter((c) => c.name === 'bindTexture').at(-1)!.args[1]).toBeNull();
  });

  it('binds a texture again for a draw after an upload into another one threw', () => {
    const { rec, gpu, arm } = tainted();
    const pixels = { width: 1, height: 1, data: new Uint8Array(4) };
    const a = gpu.createTexture('rgba8', SAMPLING, pixels) as GlTexture;
    const b = gpu.createTexture('rgba8', SAMPLING, pixels);
    const noPlaceholder = (): WebGLTexture => { throw new Error('every texture here samples'); };
    gpu.cache.bindTextures([a], [], noPlaceholder);
    arm();
    expect(() => gpu.writeTexture(b, { source: { width: 1, height: 1, data: new Uint8ClampedArray(4) } as ImageData, premultiply: false }))
      .toThrow('tainted');
    rec.reset();
    gpu.cache.bindTextures([a], [], noPlaceholder);
    expect(rec.calls.filter((c) => c.name === 'bindTexture').map((c) => c.args[1])).toEqual([a.handle]);
  });
});
