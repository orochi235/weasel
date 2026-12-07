import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { TileTextures } from './TileTextures';

describe('TileTextures', () => {
  it('pools a bounded number of freed textures across every size, keeping the latest', () => {
    const tiles = new TileTextures(webglDevice(createGLRecorder().gl));
    const sizes: number[] = [];
    for (let size = 1; size <= 40; size++) {
      tiles.release(tiles.keep(size, tiles.scratchFor(size)));
      sizes.push(size);
    }
    tiles.dropScratch();
    const latest = sizes.slice(-16).reduce((n, s) => n + s * s * 4, 0);
    expect(tiles.bytes).toBe(latest);
  });

  it('still pools many textures of one size', () => {
    const tiles = new TileTextures(webglDevice(createGLRecorder().gl));
    const held = Array.from({ length: 20 }, () => tiles.keep(8, tiles.scratchFor(8)));
    tiles.dropScratch();
    for (const t of held) tiles.release(t);
    expect(tiles.bytes).toBe(16 * 8 * 8 * 4);
  });
});

describe('TileTextures, edge cases', () => {
  it('frees from the released size itself when that size was freed into longest ago', () => {
    const tiles = new TileTextures(webglDevice(createGLRecorder().gl));
    const ones = Array.from({ length: 9 }, () => tiles.keep(1, tiles.scratchFor(1)));
    const twos = Array.from({ length: 8 }, () => tiles.keep(2, tiles.scratchFor(2)));
    tiles.dropScratch();
    for (const t of ones.slice(0, 8)) tiles.release(t);
    for (const t of twos) tiles.release(t);
    tiles.release(ones[8]!);
    expect(tiles.bytes).toBe(8 * 1 * 4 + 8 * 2 * 2 * 4);
  });

  it('forgets a scratch buffer it deleted when making its replacement fails', () => {
    let fail = false;
    const deleted: object[] = [];
    const gpu = {
      limits: {},
      createTarget: (d: { width: number; height: number }) => {
        if (fail) throw new Error('out of memory');
        return { width: d.width, height: d.height, bytes: 0 };
      },
      deleteTarget: (t: object) => { deleted.push(t); },
    } as unknown as ConstructorParameters<typeof TileTextures>[0];
    const tiles = new TileTextures(gpu);
    const first = tiles.scratchFor(4);
    fail = true;
    expect(() => tiles.scratchFor(8)).toThrow('out of memory');
    fail = false;
    expect(tiles.scratchFor(4)).not.toBe(first);
    tiles.releaseAll();
    expect(deleted.filter((t) => t === first)).toHaveLength(1);
  });
});

describe('TileTextures.keep', () => {
  it('frees the destination when resolving into it throws', () => {
    const gpu = webglDevice(createGLRecorder().gl);
    const tiles = new TileTextures(gpu);
    const scratch = tiles.scratchFor(8);
    const made: object[] = [];
    const create = gpu.createTarget.bind(gpu);
    gpu.createTarget = (desc) => { const t = create(desc); made.push(t); return t; };
    const deleted: object[] = [];
    const del = gpu.deleteTarget.bind(gpu);
    gpu.deleteTarget = (t) => { deleted.push(t); del(t); };
    gpu.resolve = () => { throw new Error('out of memory'); };
    expect(() => tiles.keep(8, scratch)).toThrow('out of memory');
    expect(made).toHaveLength(1);
    expect(deleted).toContain(made[0]);
  });
});

describe('TileTextures, sizes past the device', () => {
  it('refuses a tile side past the largest texture, for one bake or several calls', () => {
    const made: unknown[] = [];
    const gpu = {
      limits: { maxTextureSize: 4096 },
      createTarget: (d: { width: number; height: number }) => { made.push(d); return { ...d, bytes: 0 }; },
      deleteTarget: () => {},
    } as unknown as ConstructorParameters<typeof TileTextures>[0];
    const tiles = new TileTextures(gpu);
    expect(() => tiles.scratchFor(8192)).toThrow(RangeError);
    expect(() => tiles.ownScratch(8192)).toThrow(RangeError);
    expect(made).toHaveLength(0);
    tiles.scratchFor(4096);
    expect(made).toHaveLength(1);
  });
});
