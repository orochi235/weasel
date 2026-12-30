/** A registered image element with nothing to show: failed, or still loading a new src. */
import { describe, expect, it, vi } from 'vitest';
import { subscribeImageReady } from '../images/imageReady';
import type { DrawCommand } from '../DrawCommand';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { WebGPUDevice } from '../gpu/webgpu/WebGPUDevice';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { createGLRecorder } from '../testing/glRecorder';
import { registerTexture, registerTextureAs, unregisterTexture } from '../textures/registerTexture';
import { WeaselRenderer } from '../WeaselRenderer';
import { GLTextureCache } from './GLTextureCache';

function element() {
  const image = document.createElement('img');
  const shows = { currentSrc: 'missing.png', complete: true, naturalWidth: 0, naturalHeight: 0 };
  for (const k of Object.keys(shows) as (keyof typeof shows)[]) Object.defineProperty(image, k, { get: () => shows[k] });
  return { image, shows };
}
const GOOD = { currentSrc: 'good.png', complete: true, naturalWidth: 8, naturalHeight: 8 };

const devices = {
  webgl: () => webglDevice(createGLRecorder().gl),
  webgpu: () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    return new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  },
};

describe.each(Object.entries(devices))('a texture cache on %s', (_, open) => {
  it('notifies on load for a pending registered image with or without a texture already cached', () => {
    const gpu = open();
    vi.spyOn(gpu, 'createTexture').mockReturnValue({ kind: 'texture' } as never);
    const cache = new GLTextureCache(gpu);
    const ready = vi.fn();
    const unsubscribe = subscribeImageReady(ready);
    try {
      for (const hasPrevious of [false, true]) {
        const id = String(hasPrevious);
        if (hasPrevious) {
          const previous = element();
          Object.assign(previous.shows, GOOD);
          cache.uploadRegistered(id, previous.image);
        }
        const { image, shows } = element();
        shows.complete = false;
        registerTextureAs(id, image);
        expect(cache.uploadRegistered(id, image)).toBe(hasPrevious);
        Object.assign(shows, GOOD);
        image.dispatchEvent(new Event('load'));
      }
      expect(ready).toHaveBeenCalledTimes(2);
    } finally {
      unsubscribe();
      for (const id of ['false', 'true']) unregisterTexture({ id });
    }
  });

  it('sweeps a superseded texture once its replacement has decoded without a registry change', () => {
    const gpu = open();
    vi.spyOn(gpu, 'createTexture').mockReturnValue({ kind: 'texture' } as never);
    vi.spyOn(gpu, 'deleteTexture').mockReturnValue(undefined);
    const cache = new GLTextureCache(gpu);
    const previous = element();
    Object.assign(previous.shows, GOOD);
    cache.uploadRegistered('hidden', previous.image);
    const next = element();
    const registry = { getVersion: () => 1, get: () => ({ source: next.image }) };
    cache.sweep(registry);
    expect(cache.has('hidden')).toBe(true);
    Object.assign(next.shows, GOOD);
    cache.sweep(registry);
    expect(cache.has('hidden')).toBe(false);
  });

  it('reports the previous source and its original dimensions when registered pixels are kept', () => {
    const gpu = open();
    vi.spyOn(gpu, 'createTexture').mockReturnValue({ kind: 'texture' } as never);
    const drawn = vi.fn();
    const cache = new GLTextureCache(gpu, drawn);
    const previous = element();
    Object.assign(previous.shows, GOOD);
    cache.uploadRegistered('pattern', previous.image);
    Object.assign(previous.shows, { naturalWidth: 0, naturalHeight: 0 });
    for (const source of [previous.image, element().image]) {
      expect(cache.pixelSizeFor('pattern', source)).toEqual({ width: 8, height: 8 });
      cache.uploadRegistered('pattern', source);
      expect(drawn).toHaveBeenLastCalledWith(previous.image, undefined);
    }
  });

  it('makes no texture for an element with no picture until one loads, and keeps a copy it has', () => {
    const gpu = open();
    const create = vi.spyOn(gpu, 'createTexture').mockReturnValue({ kind: 'texture' } as never);
    const write = vi.spyOn(gpu, 'writeTexture').mockReturnValue(undefined);
    const drew = vi.fn();
    const cache = new GLTextureCache(gpu, drew);
    const { image, shows } = element();
    expect(cache.uploadRegistered('t', image)).toBe(false);
    Object.assign(shows, GOOD, { complete: false });
    expect(cache.uploadRegistered('t', image)).toBe(false);
    expect(create).not.toHaveBeenCalled();
    expect(drew).not.toHaveBeenCalled();
    Object.assign(shows, GOOD);
    expect(cache.uploadRegistered('t', image)).toBe(true);
    expect(create).toHaveBeenCalledTimes(1);
    const loading = element();
    loading.shows.complete = false;
    for (const other of [loading.image, element().image]) expect(cache.uploadRegistered('t', other)).toBe(true);
    expect(write).not.toHaveBeenCalled();
  });
});

describe('a pattern of an element with no picture', () => {
  it.each([undefined, 'g'])('draws nothing until one loads (retained as %s)', (retain) => {
    const { gl, calls } = createGLRecorder();
    const r = new WeaselRenderer({ gl, width: 10, height: 10, dpr: 1 });
    const { image, shows } = element();
    const texture = registerTexture(image);
    const group: DrawCommand = { kind: 'group', retain, children: [
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 6, height: 6 }, fill: { paint: { kind: 'texture', texture } } },
    ] };
    const uploads = () => calls.filter((c) => c.name === 'texImage2D' && c.args.at(-1) === image).length;
    r.render([group]);
    r.render([group]);
    expect(uploads()).toBe(0);
    Object.assign(shows, GOOD);
    r.render([group]);
    expect(uploads()).toBe(1);
    unregisterTexture(texture);
    r.dispose();
  });
});
