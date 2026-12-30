import { describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { TileTextures } from './TileTextures';
import { BakedTiles } from './bakeTile';
import { WeaselRenderer } from '../WeaselRenderer';

// What a bake draws is not under test: only what it holds.
vi.mock('../drawStream', async (importOriginal) => ({
  ...await importOriginal<typeof import('../drawStream')>(),
  drawStream: () => {},
}));

describe('BakedTiles.begin', () => {
  it('restores the canvas when allocating scratch throws', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const textures = new TileTextures(gpu);
    const restore = vi.fn();
    const noop = (): void => {};
    const tiles = new BakedTiles(textures, gpu, () => true, noop, () => ({}) as never, noop, restore);
    vi.spyOn(gpu, 'createTarget').mockImplementation(() => { throw new Error('out of memory'); });
    expect(() => tiles.begin(8)).toThrow('out of memory');
    expect(restore).toHaveBeenCalledOnce();
  });

  it('frees its own scratch buffer when the opening clear throws', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const textures = new TileTextures(gpu);
    const noop = (): void => {};
    const tiles = new BakedTiles(textures, gpu, () => true, noop, () => { throw new Error('lost'); }, noop, noop);
    expect(() => tiles.begin(8)).toThrow('lost');
    expect(tiles.bytes).toBe(0);
  });

  it('frees its own scratch buffer when keeping the tile throws', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const textures = new TileTextures(gpu);
    const noop = (): void => {};
    const tiles = new BakedTiles(textures, gpu, () => true, noop, () => ({}) as never, noop, noop);
    const bake = tiles.begin(8)!;
    textures.keep = () => { throw new Error('out of memory'); };
    expect(() => bake.finish()).toThrow('out of memory');
    expect(tiles.bytes).toBe(0);
  });
});

describe('a bake interrupted by context loss', () => {
  it.each(['bake', 'begin', 'draw'] as const)('reports loss during %s', (operation) => {
    const gpu = webglDevice(createGLRecorder().gl);
    const noop = (): void => {};
    let usable = true;
    let loseOnDraw = operation !== 'draw';
    const tiles = new BakedTiles(new TileTextures(gpu), gpu, () => usable, noop, () => {
      if (loseOnDraw) usable = false;
      return {} as never;
    }, noop, noop);
    if (operation === 'bake') expect(tiles.bake([], 8)).toBeNull();
    else if (operation === 'begin') expect(tiles.begin(8)).toBeNull();
    else {
      const bake = tiles.begin(8)!;
      loseOnDraw = true;
      expect(bake.draw([])).toBe(false);
      expect(bake.finish()).toBeNull();
    }
  });
});

describe('a bake whose draw context fails to build', () => {
  it('ends every pass it opened', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const begun = vi.spyOn(gpu, 'beginPass');
    const ended = vi.spyOn(gpu, 'endPass');
    const noop = (): void => {};
    const tiles = new BakedTiles(new TileTextures(gpu), gpu, () => true, noop, () => { throw new Error('no program'); }, noop, noop);
    expect(() => tiles.bake([], 8)).toThrow('no program');
    expect(ended).toHaveBeenCalledTimes(begun.mock.calls.length);
  });

  it('clears the stencil of a scratch buffer a failed draw left clips in', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const begun = vi.spyOn(gpu, 'beginPass');
    const noop = (): void => {};
    const tiles = new BakedTiles(new TileTextures(gpu), gpu, () => true, noop, () => { throw new Error('no program'); }, noop, noop);
    expect(() => tiles.bake([], 8)).toThrow('no program');
    expect(begun.mock.calls.at(-1)?.[0].clear).toEqual({ stencil: true });
  });
});

describe('a renderer baking tiles between frames on a shared context', () => {
  function shared() {
    const recorder = createGLRecorder({ drawingBufferWidth: 100, drawingBufferHeight: 80 });
    const renderer = new WeaselRenderer({ gl: recorder.gl, width: 40, height: 30, dpr: 1 });
    renderer.setTarget({ origin: { x: 10, y: 20 }, clear: false });
    renderer.render([]);
    recorder.reset();
    const { gl } = recorder;
    return {
      tiles: renderer.tiles, gl,
      expectCanvas() {
        expect([gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)]).toEqual([null, null]);
        for (const name of ['viewport', 'scissor']) {
          expect(recorder.calls.filter((c) => c.name === name).at(-1)?.args).toEqual([10, 30, 40, 30]);
        }
        recorder.reset();
      },
    };
  }

  it('leaves the canvas bound at its own rect after a bake', () => {
    const { tiles, expectCanvas } = shared();
    expect(tiles.bake([], 8)).not.toBeNull();
    expectCanvas();
  });

  it('leaves it bound after each step of a bake over several calls', () => {
    const { tiles, expectCanvas } = shared();
    const bake = tiles.begin(8)!;
    expectCanvas();
    bake.draw([]);
    expectCanvas();
    expect(bake.finish()).not.toBeNull();
    expectCanvas();
  });

  it('leaves it bound after a bake that throws', () => {
    const { tiles, gl, expectCanvas } = shared();
    gl.blitFramebuffer = () => { throw new Error('lost'); };
    expect(() => tiles.bake([], 8)).toThrow('lost');
    expectCanvas();
  });
});
