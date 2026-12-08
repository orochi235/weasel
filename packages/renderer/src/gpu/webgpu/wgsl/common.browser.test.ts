/** The viewport fold `NDC_WGSL` applies to a vertex's clip position, run on the GPU. */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { parityDevice, releaseDevice, requireGpu } from '@weasel-js/renderer/testing/parityHarness';
import { BufferUsage, MapMode } from '../flags';
import { NDC_WGSL } from './common';

afterAll(() => releaseDevice());
beforeEach(requireGpu);

/** `weasel_clip(p)` under the fold `ndc`. */
async function clipped(ndc: readonly number[], p: readonly number[]): Promise<number[]> {
  const device = await parityDevice();
  const code = `${NDC_WGSL}
@group(0) @binding(0) var<storage, read_write> out: vec4f;
@compute @workgroup_size(1) fn main() {
  out = weasel_clip(vec4f(${p.map((n) => n.toFixed(1)).join(', ')}));
}`;
  const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } });
  const out = device.createBuffer({ size: 16, usage: BufferUsage.STORAGE | BufferUsage.COPY_SRC });
  const fold = device.createBuffer({ size: 16, usage: BufferUsage.UNIFORM | BufferUsage.COPY_DST });
  const read = device.createBuffer({ size: 16, usage: BufferUsage.COPY_DST | BufferUsage.MAP_READ });
  device.queue.writeBuffer(fold, 0, new Float32Array(ndc));
  const group = (index: number, entries: GPUBindGroupEntry[]) =>
    device.createBindGroup({ layout: pipeline.getBindGroupLayout(index), entries });
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, group(0, [{ binding: 0, resource: { buffer: out } }]));
  pass.setBindGroup(1, group(1, []));
  pass.setBindGroup(2, group(2, [{ binding: 0, resource: { buffer: fold } }]));
  pass.dispatchWorkgroups(1);
  pass.end();
  encoder.copyBufferToBuffer(out, 0, read, 0, 16);
  device.queue.submit([encoder.finish()]);
  await read.mapAsync(MapMode.READ);
  const result = Array.from(new Float32Array(read.getMappedRange()));
  for (const b of [out, fold, read]) b.destroy();
  return result;
}

describe('the viewport fold', () => {
  it('lands a vertex with a perspective divisor where its viewport asked, after the divide', async () => {
    // A 100-pixel viewport from x = -50 on a 50-pixel target: the target shows its right half.
    const [x, , , w] = await clipped([2, 1, -1, 0], [0, 0, 0, 2]);
    expect(x / w).toBe(-1);
  });
});
