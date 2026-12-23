import { expect, it, vi } from 'vitest';
import type { GpuDevice } from '../gpu/types';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { createGLRecorder } from '../testing/glRecorder';
import { GLImageCache } from './GLImageCache';
import { GLTextureCache } from './GLTextureCache';

const image = { width: 8, height: 8 } as ImageBitmap;

const uploads: [string, (gpu: GpuDevice) => () => unknown][] = [
  ['an image', (gpu) => {
    const cache = new GLImageCache(gpu, 'mipmap');
    return () => cache.upload(image, image);
  }],
  ['a color glyph page', (gpu) => {
    const cache = new GLTextureCache(gpu);
    return () => { cache.uploadRGBA('page', 8, 8, new Uint8Array(256)); return cache.texture('page'); };
  }],
];

it.each(uploads)('deletes the texture of %s whose mipmaps fail, and makes it whole on a retry', (_, open) => {
  const gpu = webglDevice(createGLRecorder().gl);
  const upload = open(gpu);
  const create = vi.spyOn(gpu, 'createTexture');
  const remove = vi.spyOn(gpu, 'deleteTexture');
  const mips = vi.spyOn(gpu, 'generateMipmaps').mockImplementationOnce(() => { throw new Error('no memory'); });
  expect(upload).toThrow('no memory');
  expect(remove.mock.calls).toEqual([[create.mock.results[0].value]]);
  const kept = upload();
  expect(kept).toBe(create.mock.results[1].value);
  expect(mips).toHaveBeenLastCalledWith(kept);
  expect(upload()).toBe(kept);
  expect(remove).toHaveBeenCalledTimes(1);
});
