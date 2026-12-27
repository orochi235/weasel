import { describe, expect, it } from 'vitest';
import { BufferUsage, MapMode, TextureUsage } from '../gpu/webgpu/flags';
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

  it('hands an uncapturederror to the onuncapturederror handler, until it is cleared', () => {
    const fake = fakeGpuDevice();
    const { device } = fake;
    const seen: string[] = [];
    fake.failPipelines = true;
    const fail = () => device.createRenderPipeline({} as GPURenderPipelineDescriptor);
    expect(device.onuncapturederror).toBeNull();
    device.onuncapturederror = () => seen.push('replaced');
    device.addEventListener('uncapturederror', () => seen.push('listener'));
    device.onuncapturederror = (e) => seen.push(e.error.message);
    fail();
    device.onuncapturederror = null;
    fail();
    expect(seen).toEqual(['invalid pipeline', 'listener', 'listener']);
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

describe('buffer mapping', () => {
  const open = (extra: Partial<GPUBufferDescriptor> = {}) => {
    const fake = fakeGpuDevice();
    return { fake, buffer: fake.device.createBuffer({ size: 256, usage: BufferUsage.MAP_READ, ...extra }) };
  };
  type Opened = ReturnType<typeof open>;

  it.each<[string, (o: Opened) => void]>([
    ['unmap', ({ buffer }) => buffer.unmap()],
    ['destroying the buffer', ({ buffer }) => buffer.destroy()],
    ['destroying the device', ({ fake }) => fake.device.destroy()],
    ['losing the device', ({ fake }) => fake.lose()],
  ])('aborts a pending map on %s', async (_, end) => {
    const opened = open();
    const map = opened.buffer.mapAsync(MapMode.READ);
    expect(opened.buffer.mapState).toBe('pending');
    end(opened);
    await expect(map).rejects.toMatchObject({ name: 'AbortError' });
    expect(opened.buffer.mapState).toBe('unmapped');
  });

  it.each<[string, (o: Opened) => void, GPUBufferMapState]>([
    ['unmap', ({ buffer }) => buffer.unmap(), 'unmapped'],
    ['destroying the buffer', ({ buffer }) => buffer.destroy(), 'unmapped'],
    ['destroying the device', ({ fake }) => fake.device.destroy(), 'unmapped'],
    ['losing the device', ({ fake }) => fake.lose(), 'mapped'],
  ])('leaves a mapped buffer as WebGPU does on %s', async (_, end, after) => {
    const opened = open();
    await opened.buffer.mapAsync(MapMode.READ);
    const range = opened.buffer.getMappedRange();
    end(opened);
    expect(opened.buffer.mapState).toBe(after);
    expect(range.byteLength).toBe(after === 'mapped' ? 256 : 0);
  });

  it('refuses a second map while one is pending or mapped, and maps again after unmap', async () => {
    const { buffer } = open();
    const first = buffer.mapAsync(MapMode.READ);
    await expect(buffer.mapAsync(MapMode.READ)).rejects.toMatchObject({ name: 'OperationError' });
    await first;
    await expect(buffer.mapAsync(MapMode.READ)).rejects.toMatchObject({ name: 'OperationError' });
    buffer.unmap();
    await expect(buffer.mapAsync(MapMode.READ)).resolves.toBeUndefined();
  });

  it.each<[string, (o: Opened) => Promise<unknown>]>([
    ['a mode its usage lacks', ({ buffer }) => buffer.mapAsync(MapMode.WRITE)],
    ['a range past its end', ({ buffer }) => buffer.mapAsync(MapMode.READ, 0, 512)],
    ['a buffer already pending', ({ buffer }) => { void buffer.mapAsync(MapMode.READ); return buffer.mapAsync(MapMode.READ); }],
    ['a destroyed buffer', ({ buffer }) => { buffer.destroy(); return buffer.mapAsync(MapMode.READ); }],
  ])('raises a validation error beside its rejection for %s', async (_, map) => {
    const opened = open();
    opened.fake.device.pushErrorScope('validation');
    const refused = expect(map(opened)).rejects.toMatchObject({ name: 'OperationError' });
    expect(await opened.fake.device.popErrorScope()).toMatchObject({ message: expect.stringMatching(/^mapAsync: /) });
    await refused;
  });

  it('raises nothing for a map its lost device refuses', async () => {
    const { fake, buffer } = open();
    fake.device.pushErrorScope('validation');
    fake.lose();
    await expect(buffer.mapAsync(MapMode.WRITE)).rejects.toMatchObject({ name: 'OperationError' });
    expect(await fake.device.popErrorScope()).toBeNull();
  });

  it('gives a range only while mapped, and only the bytes asked for', async () => {
    const { buffer } = open();
    const refused = expect.objectContaining({ name: 'OperationError' });
    expect(() => buffer.getMappedRange()).toThrow(refused);
    const map = buffer.mapAsync(MapMode.READ);
    expect(() => buffer.getMappedRange()).toThrow(refused);
    await map;
    expect(buffer.getMappedRange(0, 4).byteLength).toBe(4);
    for (const [offset, size] of [[4, 4], [8, 3], [8, 256], [0, 8]]) {
      expect(() => buffer.getMappedRange(offset, size)).toThrow(refused);
    }
    expect(buffer.getMappedRange(8).byteLength).toBe(248);
    buffer.unmap();
    expect(() => buffer.getMappedRange()).toThrow(refused);
  });

  it('keeps what was written to a buffer mapped at creation, and nothing written to one mapped for reading', async () => {
    const { buffer } = open({ mappedAtCreation: true });
    new Uint8Array(buffer.getMappedRange(8, 4)).set([1, 2, 3, 4]);
    buffer.unmap();
    for (let i = 0; i < 2; i++) {
      await buffer.mapAsync(MapMode.READ);
      const bytes = new Uint8Array(buffer.getMappedRange(8, 4));
      expect([...bytes]).toEqual([1, 2, 3, 4]);
      bytes.fill(9);
      buffer.unmap();
    }
  });
});

it('gives a texture the sample and mip counts it was made with, one of each by default', () => {
  const { device } = fakeGpuDevice();
  const make = (extra: Partial<GPUTextureDescriptor>) => (
    device.createTexture({ size: [8, 8], format: 'rgba8unorm', usage: TextureUsage.RENDER_ATTACHMENT, ...extra })
  );
  expect(make({})).toMatchObject({ sampleCount: 1, mipLevelCount: 1, dimension: '2d' });
  expect(make({ sampleCount: 4 })).toMatchObject({ sampleCount: 4, mipLevelCount: 1 });
  expect(make({ mipLevelCount: 4 })).toMatchObject({ sampleCount: 1, mipLevelCount: 4 });
});

it('records each pass with the descriptor it began with and its own calls', () => {
  const fake = fakeGpuDevice();
  const view = () => fake.device
    .createTexture({ size: [8, 8], format: 'rgba8unorm', usage: TextureUsage.RENDER_ATTACHMENT }).createView();
  const [first, second, stencil] = [view(), view(), view()];
  const clearValue = [0, 0, 0, 1];
  const color: GPURenderPassColorAttachment = { view: first, loadOp: 'clear', storeOp: 'store', clearValue };
  const depthStencilAttachment: GPURenderPassDepthStencilAttachment = { view: stencil, stencilLoadOp: 'clear' };
  const encoder = fake.device.createCommandEncoder();
  const a = encoder.beginRenderPass({ colorAttachments: [color], depthStencilAttachment });
  Object.assign(color, { view: second, loadOp: 'load' });
  clearValue[3] = 0;
  depthStencilAttachment.stencilLoadOp = 'load';
  const b = encoder.beginRenderPass({ colorAttachments: [null, color] });
  b.draw(3);
  a.draw(6);

  const [one, two] = fake.passes;
  const [cleared] = one.desc.colorAttachments;
  expect(cleared).toMatchObject({ loadOp: 'clear', clearValue: [0, 0, 0, 1] });
  expect(cleared?.view).toBe(first);
  expect(one.desc.depthStencilAttachment?.stencilLoadOp).toBe('clear');
  const [none, loaded] = two.desc.colorAttachments;
  expect(none).toBeNull();
  expect(loaded?.loadOp).toBe('load');
  expect(loaded?.view).toBe(second);
  expect([one.calls, two.calls]).toEqual([[['draw', 6]], [['draw', 3]]]);
  expect(fake.passCalls).toEqual([['draw', 3], ['draw', 6]]);
});

describe('creation records', () => {
  it.each<[string, () => GPUExtent3D, (s: GPUExtent3D) => void]>([
    ['an object', () => ({ width: 64, height: 64 }), (s) => { (s as GPUExtent3DDict).width = 128; }],
    ['an array', () => [64, 64], (s) => { (s as number[])[0] = 128; }],
  ])('keep the extent a texture was made with when the caller reuses it as %s', (_, make, grow) => {
    const fake = fakeGpuDevice();
    const size = make();
    const desc: GPUTextureDescriptor = { size, format: 'rgba8unorm', usage: 1, viewFormats: ['rgba8unorm'] };
    const first = fake.device.createTexture(desc);
    grow(size);
    (desc.viewFormats as GPUTextureFormat[]).push('rgba8unorm-srgb');
    fake.device.createTexture(desc);
    expect(first.width).toBe(64);
    const recorded = fake.textures[0].desc as unknown as GPUTextureDescriptor;
    expect(recorded.size).toEqual(Array.isArray(size) ? [64, 64] : { width: 64, height: 64 });
    expect(recorded.viewFormats).toEqual(['rgba8unorm']);
  });

  it('keep an extent and an attachment held in class instances, accessors included', () => {
    class Extent {
      constructor(public width: number, private rows: number) {}
      get height() { return this.rows; }
      resize(width: number, rows: number) { Object.assign(this, { width, rows }); }
    }
    class Target implements GPURenderPassColorAttachment {
      readonly storeOp = 'store';
      readonly owner = this;
      constructor(readonly view: GPUTextureView, readonly resolveTarget: GPUTextureView, public loadOp: GPULoadOp) {}
    }
    class View { label = 'own'; }
    const fake = fakeGpuDevice();
    const size = new Extent(64, 32);
    const texture = fake.device.createTexture({ size, format: 'rgba8unorm', usage: TextureUsage.RENDER_ATTACHMENT });
    size.resize(128, 128);
    expect([texture.width, texture.height]).toEqual([64, 32]);
    expect(fake.textures[0].desc.size).toMatchObject({ width: 64, height: 32 });

    const [plain, classed] = [texture.createView(), new View() as unknown as GPUTextureView];
    const occlusionQuerySet = { label: 'queries' } as GPUQuerySet;
    const target = new Target(plain, classed, 'clear');
    fake.device.createCommandEncoder().beginRenderPass({ colorAttachments: [target], occlusionQuerySet });
    target.loadOp = 'load';
    const [pass] = fake.passes;
    const [attachment] = pass.desc.colorAttachments;
    expect(attachment?.loadOp).toBe('clear');
    expect(attachment?.view).toBe(plain);
    expect(attachment?.resolveTarget).toBe(classed);
    expect(pass.desc.occlusionQuerySet).toBe(occlusionQuerySet);
  });

  it('keep the descriptor a view was made with, and none for a view made with none', () => {
    const fake = fakeGpuDevice();
    const texture = fake.device.createTexture({ size: [8, 8], format: 'rgba8unorm', usage: TextureUsage.RENDER_ATTACHMENT });
    const desc: GPUTextureViewDescriptor = { baseMipLevel: 0, mipLevelCount: 1 };
    const view = texture.createView(desc);
    fake.device.createCommandEncoder().beginRenderPass({ colorAttachments: [{ view, loadOp: 'load', storeOp: 'store' }] });
    desc.baseMipLevel = 1;
    texture.createView(desc);
    expect((view as unknown as { desc: GPUTextureViewDescriptor }).desc.baseMipLevel).toBe(0);
    expect([...fake.passes[0].desc.colorAttachments][0]?.view).toBe(view);
    expect((texture.createView() as unknown as { desc: unknown }).desc).toBeUndefined();
  });

  it('keep the buffer descriptor and the canvas configuration, the device by identity', () => {
    const fake = fakeGpuDevice();
    const desc: GPUBufferDescriptor = { size: 16, usage: BufferUsage.COPY_DST };
    fake.device.createBuffer(desc);
    desc.size = 32;
    expect(fake.buffers[0].desc.size).toBe(16);
    const config: GPUCanvasConfiguration = { device: fake.device, format: 'bgra8unorm', usage: TextureUsage.COPY_SRC };
    fake.context.configure(config);
    config.usage = TextureUsage.RENDER_ATTACHMENT;
    expect(fake.context.getCurrentTexture().usage).toBe(TextureUsage.COPY_SRC);
  });
});

it('refuses a pipeline whose fragment module failed to compile, as one whose vertex module did', async () => {
  const fake = fakeGpuDevice();
  const vertex = fake.device.createShaderModule({ code: '' });
  fake.failModules = true;
  const fragment = fake.device.createShaderModule({ code: '' });
  fake.device.pushErrorScope('validation');
  fake.device.createRenderPipeline({
    layout: 'auto', vertex: { module: vertex }, fragment: { module: fragment, targets: [] },
  });
  expect(await fake.device.popErrorScope()).toMatchObject({ message: 'invalid pipeline' });
});

describe('queue writes', () => {
  const READBACK = BufferUsage.MAP_READ | BufferUsage.COPY_DST;

  it('reach a later mapped read', async () => {
    const { device } = fakeGpuDevice();
    const buffer = device.createBuffer({ size: 16, usage: READBACK });
    device.queue.writeBuffer(buffer, 4, new Uint8Array([1, 2, 3, 4]));
    device.queue.writeBuffer(buffer, 8, new Uint16Array([0, 0x0605, 0x0807]), 1, 2);
    await buffer.mapAsync(MapMode.READ);
    expect([...new Uint8Array(buffer.getMappedRange(0, 16))]).toEqual([0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 0]);
  });

  it('raise a validation error where a real device would, and leave the bytes alone', async () => {
    const fake = fakeGpuDevice();
    const seen: string[] = [];
    fake.device.addEventListener('uncapturederror', (e) => seen.push((e as GPUUncapturedErrorEvent).error.message));
    const plain = fake.device.createBuffer({ size: 8, usage: BufferUsage.MAP_READ });
    const buffer = fake.device.createBuffer({ size: 8, usage: READBACK });
    fake.device.queue.writeBuffer(plain, 0, new Uint8Array(4));
    fake.device.queue.writeBuffer(buffer, 2, new Uint8Array(4));
    fake.device.queue.writeBuffer(buffer, 8, new Uint8Array(4));
    expect(() => fake.device.queue.writeBuffer(buffer, 0, new Uint8Array(3))).toThrow(expect.objectContaining({ name: 'OperationError' }));
    await buffer.mapAsync(MapMode.READ);
    fake.device.queue.writeBuffer(buffer, 0, new Uint8Array([9, 9, 9, 9]));
    expect(seen).toHaveLength(4);
    expect([...new Uint8Array(buffer.getMappedRange())]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('are refused for a buffer another device made, until the device is lost', async () => {
    const [fake, other] = [fakeGpuDevice(), fakeGpuDevice()];
    const buffer = other.device.createBuffer({ size: 8, usage: READBACK });
    const write = async () => {
      fake.device.pushErrorScope('validation');
      fake.device.queue.writeBuffer(buffer, 0, new Uint8Array(4));
      return fake.device.popErrorScope();
    };
    expect(await write()).toMatchObject({ message: 'writeBuffer: the buffer is not of this device' });
    fake.lose();
    expect(await write()).toBeNull();
  });

  it('are refused once the buffer is destroyed', () => {
    const fake = fakeGpuDevice();
    const seen: string[] = [];
    fake.device.addEventListener('uncapturederror', (e) => seen.push((e as GPUUncapturedErrorEvent).error.message));
    const buffer = fake.device.createBuffer({ size: 8, usage: READBACK });
    buffer.destroy();
    fake.device.queue.writeBuffer(buffer, 0, new Uint8Array(4));
    expect(seen).toEqual(['writeBuffer: buffer destroyed']);
    expect(buffer.mapState).toBe('unmapped');
  });
});
