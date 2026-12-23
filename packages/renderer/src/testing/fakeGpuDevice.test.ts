import { describe, expect, it } from 'vitest';
import { TextureUsage } from '../gpu/webgpu/flags';
import { fakeGpuDevice } from './fakeGpuDevice';

describe('fakeGpuDevice', () => {
  it('hands out a render pass that is not a thenable', async () => {
    const fake = fakeGpuDevice();
    const pass = fake.device.createCommandEncoder().beginRenderPass({ colorAttachments: [] });
    await expect(Promise.resolve(pass)).resolves.toBe(pass);
    expect(fake.passCalls).toEqual([]);
  });

  it('hands out a canvas texture per frame, sized to the canvas when taken', () => {
    const fake = fakeGpuDevice(64, 64);
    fake.context.configure({ device: fake.device, format: 'bgra8unorm' });
    const first = fake.context.getCurrentTexture();
    expect(fake.context.getCurrentTexture()).toBe(first);
    const other = fake.contextOf({ width: 4, height: 4 });
    other.configure({ device: fake.device, format: 'rgba8unorm', usage: TextureUsage.COPY_SRC });
    const otherTexture = other.getCurrentTexture();
    expect(otherTexture.usage).toBe(TextureUsage.COPY_SRC);
    expect(first).toMatchObject({ format: 'bgra8unorm', usage: TextureUsage.RENDER_ATTACHMENT });
    fake.device.queue.submit([]);
    expect(fake.context.getCurrentTexture()).toBe(first);
    expect(other.getCurrentTexture()).toBe(otherTexture);
    fake.present();
    expect(other.getCurrentTexture()).not.toBe(otherTexture);
    other.unconfigure();
    expect(() => other.getCurrentTexture()).toThrow(expect.objectContaining({ name: 'InvalidStateError' }));
    const second = fake.context.getCurrentTexture();
    expect(second).not.toBe(first);
    expect(fake.textures[0].destroyed).toBe(true);
    fake.canvas.width = 128;
    const resized = fake.context.getCurrentTexture();
    expect([resized.width, resized.height]).toEqual([128, 64]);
  });

  it('rejects a pop with no scope open, as a real device does', async () => {
    const { device } = fakeGpuDevice();
    await expect(device.popErrorScope()).rejects.toThrow(/no error scope/);
  });

  it('raises a pipeline error with no scope open as uncapturederror', () => {
    const fake = fakeGpuDevice();
    const seen: string[] = [];
    fake.device.addEventListener('uncapturederror', (e) => seen.push((e as GPUUncapturedErrorEvent).error.message));
    fake.failPipelines = true;
    fake.device.createRenderPipeline({} as GPURenderPipelineDescriptor);
    expect(seen).toEqual(['invalid pipeline']);
  });

  it('hands a dispatched uncapturederror to its listeners, as the renderer re-raises a scoped one', () => {
    const { device } = fakeGpuDevice();
    const seen: string[] = [];
    device.addEventListener('uncapturederror', (e) => seen.push((e as GPUUncapturedErrorEvent).error.message));
    device.dispatchEvent(Object.assign(new Event('uncapturederror'), { error: { message: 're-raised' } }));
    expect(seen).toEqual(['re-raised']);
  });
});

it('routes pipeline errors past scopes with other filters', async () => {
  const fake = fakeGpuDevice();
  fake.device.pushErrorScope('validation');
  fake.device.pushErrorScope('out-of-memory');
  fake.failPipelines = true;
  fake.device.createRenderPipeline({} as GPURenderPipelineDescriptor);
  expect(await fake.device.popErrorScope()).toBeNull();
  expect(await fake.device.popErrorScope()).toMatchObject({ message: 'invalid pipeline' });
});

it.each(['lose', 'destroy'] as const)('rejects buffer mapping after %s', async (end) => {
  const fake = fakeGpuDevice();
  const buffer = fake.device.createBuffer({ size: 4, usage: 1 });
  if (end === 'lose') fake.lose();
  else fake.device.destroy();
  await expect(buffer.mapAsync(1)).rejects.toThrow();
});

it('decodes dictionary and array texture extents', () => {
  const { device } = fakeGpuDevice();
  for (const size of [{ width: 64, height: 32, depthOrArrayLayers: 2 }, [64, 32, 2]]) {
    const texture = device.createTexture({ size, format: 'rgba8unorm', usage: 1 });
    expect([texture.width, texture.height, texture.depthOrArrayLayers]).toEqual([64, 32, 2]);
  }
});

it('expires the current texture on reconfiguration', () => {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'bgra8unorm' });
  const first = fake.context.getCurrentTexture();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  expect(fake.textures[0].destroyed).toBe(true);
  expect(fake.context.getCurrentTexture()).not.toBe(first);
});

it('rejects mapping a destroyed readback buffer', async () => {
  const { device } = fakeGpuDevice();
  const buffer = device.createBuffer({ size: 4, usage: 1 });
  buffer.destroy();
  await expect(buffer.mapAsync(1)).rejects.toMatchObject({ name: 'OperationError' });
});

it('keeps the dynamic offsets a pass was given when the caller refills them, and its objects by identity', () => {
  const fake = fakeGpuDevice();
  const pass = fake.device.createCommandEncoder().beginRenderPass({ colorAttachments: [] });
  const group = {} as GPUBindGroup;
  const offsets = [256];
  pass.setBindGroup(0, group, offsets);
  offsets[0] = 512;
  expect(fake.passCalls[0]).toEqual(['setBindGroup', 0, group, [256]]);
  expect(fake.passCalls[0][2]).toBe(group);
});
