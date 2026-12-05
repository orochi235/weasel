import { describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { TileTextures } from './TileTextures';
import { BakedTiles } from './bakeTile';

// What a bake draws is not under test: only what it holds.
vi.mock('../drawStream', () => ({ drawStream: () => {} }));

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
