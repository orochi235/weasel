import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { GLTextureCache } from '../../cache/GLTextureCache';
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

describe('WebGLDevice images past the texture limit', () => {
  const LIMIT = 8;
  const wide = { source: { width: LIMIT + 1, height: 1 } as ImageData, premultiply: true };

  function limited() {
    const rec = createGLRecorder();
    let limit = LIMIT;
    const asked: number[] = [];
    const gl = new Proxy(rec.gl, {
      get: (target, name) => name === 'getParameter'
        ? (p: number) => (p === target.MAX_TEXTURE_SIZE ? (asked.push(p), limit) : target.getParameter(p))
        : Reflect.get(target, name),
    });
    const gpu = new WebGLDevice(gl);
    gpu.beginFrame();
    return { rec, gpu, asked, raise: () => { limit = LIMIT * 2; } };
  }

  it('refuses one before making or changing anything', () => {
    const { rec, gpu } = limited();
    const texture = gpu.createTexture('rgba8', SAMPLING, { width: 4, height: 4, data: null }) as GlTexture;
    rec.reset();
    expect(() => gpu.createTexture('rgba8', SAMPLING, wide)).toThrow(RangeError);
    expect(() => gpu.createTexture('r8', SAMPLING, { width: 1, height: LIMIT + 1, data: null })).toThrow(RangeError);
    expect(() => gpu.writeTexture(texture, wide)).toThrow(/9×1 exceeds the WebGL limit of 8/);
    expect(() => gpu.createTarget({ width: LIMIT + 1, height: 1 })).toThrow(RangeError);
    expect(rec.calls).toEqual([]);
    expect([texture.width, texture.height]).toEqual([4, 4]);
  });

  it('is tried again by the texture cache, which still holds the image it uploaded', () => {
    const cache = new GLTextureCache(limited().gpu);
    cache.uploadRegistered('photo', { width: 4, height: 4 } as ImageData);
    expect(() => cache.uploadRegistered('photo', wide.source)).toThrow(RangeError);
    expect(cache.replaces('photo', wide.source)).toBe(true);
  });

  it('asks for the limit once, and again on a restored context', () => {
    const { rec, gpu, asked, raise } = limited();
    const image = { width: 4, height: 4, data: null };
    gpu.createTexture('rgba8', SAMPLING, image);
    gpu.createTexture('rgba8', SAMPLING, image);
    expect(asked).toHaveLength(1);
    raise();
    rec.gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(() => gpu.createTexture('rgba8', SAMPLING, wide)).not.toThrow();
  });
});
