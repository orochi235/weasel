import { describe, expect, it, vi } from 'vitest';
import { createTarget, encodeReadTexture, encodeResolve, type WgpuTarget } from './wgpuTargets';
import type { ResourceHost } from './wgpuResources';
import { clipResolve } from '../resolveTarget';

function target(width: number, height: number): WgpuTarget {
  return { width, height, msaa: null, color: { gpu: { width, height } } } as unknown as WgpuTarget;
}

function copies(source: WgpuTarget, dest: WgpuTarget, width: number, height: number, x: number, y: number) {
  const copy = vi.fn();
  const extent = clipResolve(source, dest, width, height, x, y);
  if (extent) encodeResolve({} as ResourceHost, { copyTextureToTexture: copy } as unknown as GPUCommandEncoder, source, dest, extent);
  return copy.mock.calls.map(([from, to, size]) => ({ from: from.origin, to: to.origin, size }));
}

describe('encodeResolve', () => {
  it('copies a rect inside both targets as asked, rows counted from the bottom', () => {
    expect(copies(target(8, 8), target(16, 16), 4, 2, 3, 5)).toEqual([{ from: [0, 6], to: [3, 9], size: [4, 2] }]);
  });

  it('clips to both targets as WebGL blitting does, rather than encoding a copy that voids the submit', () => {
    // Past the destination's right and top edges.
    expect(copies(target(8, 8), target(10, 10), 6, 6, 7, 6)).toEqual([{ from: [0, 4], to: [7, 0], size: [3, 4] }]);
    // Larger than the source, at a negative offset.
    expect(copies(target(4, 4), target(10, 10), 6, 6, -1, -2)).toEqual([{ from: [1, 0], to: [0, 8], size: [3, 2] }]);
  });

  it('copies nothing for a rect wholly outside the destination', () => {
    expect(copies(target(8, 8), target(8, 8), 4, 4, 8, 0)).toEqual([]);
  });
});

describe('encodeReadTexture', () => {
  it.each([512, 2048])('assembles clipped rows bottom-up with a %i-byte buffer limit', async (maxBufferSize) => {
    const buffers = new Map<GPUBuffer, Uint8Array>();
    const destroy = vi.fn();
    const unmap = vi.fn();
    const device = {
      limits: { maxBufferSize },
      createBuffer({ size }: GPUBufferDescriptor) {
        expect(size).toBeLessThanOrEqual(maxBufferSize);
        const bytes = new Uint8Array(size);
        const buffer = { mapAsync: async () => {}, getMappedRange: () => bytes.buffer, unmap, destroy } as unknown as GPUBuffer;
        buffers.set(buffer, bytes);
        return buffer;
      },
    } as unknown as GPUDevice;
    const encoder = {
      copyTextureToBuffer(from: GPUTexelCopyTextureInfo, to: GPUTexelCopyBufferInfo, extent: GPUExtent3D) {
        const [, y] = from.origin as number[];
        const [, rows] = extent as number[];
        const bytes = buffers.get(to.buffer)!;
        for (let row = 0; row < rows; row++) bytes.fill(y + row + 1, row * to.bytesPerRow!, row * to.bytesPerRow! + 4);
      },
    } as unknown as GPUCommandEncoder;
    const texture = { width: 1, height: 5 } as GPUTexture;
    const read = encodeReadTexture(device, encoder, texture, texture.width, 5, { x: -1, y: -1, width: 2, height: 6 });
    const pixels = await read();
    expect([...pixels.filter((_, index) => index % 4 === 0)]).toEqual([0, 0, 0, 5, 0, 4, 0, 3, 0, 2, 0, 1]);
    expect(buffers.size).toBe(maxBufferSize === 512 ? 3 : 1);
    expect(unmap).toHaveBeenCalledTimes(buffers.size);
    expect(destroy).toHaveBeenCalledTimes(buffers.size);
  });
});

it.each([[0, 8, 0], [8, 0, -1]])('pads a %i by %i logical source without staging a copy', async (width, height, y) => {
  const createBuffer = vi.fn();
  const copyTextureToBuffer = vi.fn();
  const device = { createBuffer } as unknown as GPUDevice;
  const encoder = { copyTextureToBuffer } as unknown as GPUCommandEncoder;
  const texture = { width: Math.max(1, width), height: Math.max(1, height) } as GPUTexture;
  const read = encodeReadTexture(device, encoder, texture, width, height, { x: 0, y, width: 1, height: 1 });
  expect(await read()).toEqual(new Uint8Array(4));
  expect(createBuffer).not.toHaveBeenCalled();
  expect(copyTextureToBuffer).not.toHaveBeenCalled();
});

it('checks multisampled target size before allocating attachments', () => {
  const createTexture = vi.fn();
  const host = { device: { limits: { maxTextureDimension2D: 64 }, createTexture } } as unknown as ResourceHost;
  expect(() => createTarget(host, { width: 65, height: 32, samples: 4, stencil: true })).toThrow(RangeError);
  expect(createTexture).not.toHaveBeenCalled();
});
