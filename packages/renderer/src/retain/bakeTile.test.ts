import { describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { TileTextures } from './TileTextures';
import { BakedTiles } from './bakeTile';

// What a bake draws is not under test: only what it holds.
vi.mock('../drawStream', async (importOriginal) => ({
  ...await importOriginal<typeof import('../drawStream')>(),
  drawStream: () => {},
}));

describe('BakedTiles.begin', () => {
  it('frees its own scratch buffer when the opening clear throws', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const textures = new TileTextures(gpu);
    const noop = (): void => {};
    const tiles = new BakedTiles(textures, gpu, () => true, noop, () => { throw new Error('lost'); }, noop);
    expect(() => tiles.begin(8)).toThrow('lost');
    expect(tiles.bytes).toBe(0);
  });

  it('frees its own scratch buffer when keeping the tile throws', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const textures = new TileTextures(gpu);
    const noop = (): void => {};
    const tiles = new BakedTiles(textures, gpu, () => true, noop, () => ({}) as never, noop);
    const bake = tiles.begin(8)!;
    textures.keep = () => { throw new Error('out of memory'); };
    expect(() => bake.finish()).toThrow('out of memory');
    expect(tiles.bytes).toBe(0);
  });
});

describe('a bake whose draw context fails to build', () => {
  it('ends every pass it opened', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const begun = vi.spyOn(gpu, 'beginPass');
    const ended = vi.spyOn(gpu, 'endPass');
    const noop = (): void => {};
    const tiles = new BakedTiles(new TileTextures(gpu), gpu, () => true, noop, () => { throw new Error('no program'); }, noop);
    expect(() => tiles.bake([], 8)).toThrow('no program');
    expect(ended).toHaveBeenCalledTimes(begun.mock.calls.length);
  });

  it('clears the stencil of a scratch buffer a failed draw left clips in', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const begun = vi.spyOn(gpu, 'beginPass');
    const noop = (): void => {};
    const tiles = new BakedTiles(new TileTextures(gpu), gpu, () => true, noop, () => { throw new Error('no program'); }, noop);
    expect(() => tiles.bake([], 8)).toThrow('no program');
    expect(begun.mock.calls.at(-1)?.[0].clear).toEqual({ stencil: true });
  });
});
