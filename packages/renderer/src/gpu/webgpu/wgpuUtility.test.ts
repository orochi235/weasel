import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../testing/fakeGpuDevice';
import { WebGPUDevice } from './WebGPUDevice';

describe('a WebGPU stencil clear', () => {
  it('makes one pipeline for masks alike in the attachment\'s eight bits', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    let made = 0;
    const make = fake.device.createRenderPipeline.bind(fake.device);
    fake.device.createRenderPipeline = (desc: GPURenderPipelineDescriptor) => { made++; return make(desc); };
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    for (const mask of [0x01, 0x101, 0x201, 0xFF01]) gpu.clearStencilBits(mask);
    gpu.endPass();
    expect(made).toBe(1);
  });
});
