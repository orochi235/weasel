/** A pass's color clear clears the id attachment beside the color, inside the scissor, on both backends. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';

const viewport = { x: 0, y: 0, width: 8, height: 8 };
const scissor = { x: 2, y: 2, width: 4, height: 4 };

describe('a scissored color clear of a target with ids', () => {
  it('on WebGL clears both draw buffers, under the scissor', () => {
    const rec = createGLRecorder();
    const { gl } = rec;
    const gpu = new WebGLDevice(gl);
    gpu.beginFrame();
    const target = gpu.createTarget({ width: 8, height: 8, ids: true });
    // The routing the target was made with counts: the cache sends it again only when it changes.
    gpu.beginPass({ target, viewport, scissor, clear: { color: true } });
    const names = rec.calls.map((c) => c.name);
    const clear = names.indexOf('clear');
    const buffers = rec.calls.slice(0, clear).filter((c) => c.name === 'drawBuffers').at(-1)?.args;
    expect(buffers).toEqual([[gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]]);
    expect(rec.calls.slice(0, clear).filter((c) => c.name === 'scissor').at(-1)?.args).toEqual([2, 2, 4, 4]);
    expect(rec.calls.slice(0, clear).some((c) => c.name === 'enable' && c.args[0] === gl.SCISSOR_TEST)).toBe(true);
    expect(rec.calls[clear].args).toEqual([gl.COLOR_BUFFER_BIT]);
  });

  it('on WebGPU draws its clear into the ids too, under the scissor', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const made: GPURenderPipelineDescriptor[] = [];
    const create = fake.device.createRenderPipeline.bind(fake.device);
    fake.device.createRenderPipeline = (desc: GPURenderPipelineDescriptor) => { made.push(desc); return create(desc); };
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 8, height: 8, ids: true });
    fake.passCalls.length = 0;
    gpu.beginPass({ target, viewport, scissor, clear: { color: true } });
    const targets = made.at(-1)?.fragment?.targets as GPUColorTargetState[];
    expect(targets).toHaveLength(2);
    expect(targets.every((t) => t.writeMask !== 0)).toBe(true);
    const calls = fake.passCalls.map(([m]) => m);
    expect(calls.indexOf('setScissorRect')).toBeLessThan(calls.indexOf('draw'));
    expect(fake.passCalls.find(([m]) => m === 'setScissorRect')).toEqual(['setScissorRect', 2, 2, 4, 4]);
  });
});
