/**
 * A pass drawn into a mipmapped target leaves its levels past 0 holding the
 * old image, so the target's color samples level 0 alone until mipmaps are
 * generated again. Each backend's color is sampled minified, 8 texels to a
 * pixel, by a sampler outside the device, as the device left the texture set.
 */
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parityDevice, releaseDevice, requireGpu } from '@weasel-js/renderer/testing/parityHarness';
import type { GpuDevice, GpuTexture } from './types';
import { WebGLDevice } from './webgl/WebGLDevice';
import type { GlTexture } from './webgl/glResources';
import { BufferUsage, MapMode, TextureUsage } from './webgpu/flags';
import { openWebGPU } from './webgpu/openWebGPU';
import type { WgpuTexture } from './webgpu/wgpuResources';

const SIDE = 8;
const RED = [255, 0, 0, 255];
const CLEAR = [0, 0, 0, 0];

interface Backend {
  readonly device: GpuDevice;
  /** `texture` drawn over one pixel, sampled with its mipmap filter. */
  sampleMinified(texture: GpuTexture): Promise<number[]>;
  close(): void;
}

const GL_VERT = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p * 0.5;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const GL_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
out vec4 o;
void main() { o = texture(u_tex, v_uv); }`;

function openGl(): Backend {
  const gl = document.createElement('canvas').getContext('webgl2', { stencil: true })!;
  const device = new WebGLDevice(gl);
  device.beginFrame();
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, GL_VERT));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, GL_FRAG));
  gl.linkProgram(program);
  return {
    device,
    async sampleMinified(texture) {
      const out = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, out);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
      gl.bindTexture(gl.TEXTURE_2D, (texture as GlTexture).handle);
      gl.useProgram(program);
      gl.uniform1i(gl.getUniformLocation(program, 'u_tex'), 0);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.STENCIL_TEST);
      gl.colorMask(true, true, true, true);
      gl.viewport(0, 0, 1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(out);
      gl.useProgram(null);
      return Array.from(px);
    },
    close: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

const WGSL = /* wgsl */ `
struct V { @builtin(position) position: vec4f, @location(0) uv: vec2f }
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var s: sampler;
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return V(vec4f(p * 2.0 - 1.0, 0.0, 1.0), p * 0.5);
}
@fragment fn fs(in: V) -> @location(0) vec4f { return textureSample(t, s, in.uv); }`;

async function openGpu(): Promise<Backend> {
  const gpu = await parityDevice();
  const { device } = openWebGPU({ device: gpu, canvas: document.createElement('canvas'), antialias: false });
  const module = gpu.createShaderModule({ code: WGSL });
  const pipeline = gpu.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] },
    primitive: { topology: 'triangle-list' },
  });
  const sampler = gpu.createSampler({ minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear' });
  return {
    device,
    async sampleMinified(texture) {
      // The device submits what it encoded when a pass ends.
      device.beginPass({ target: null, viewport: { x: 0, y: 0, width: 1, height: 1 } });
      device.endPass();
      const out = gpu.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: TextureUsage.RENDER_ATTACHMENT | TextureUsage.COPY_SRC });
      const buffer = gpu.createBuffer({ size: 256, usage: BufferUsage.COPY_DST | BufferUsage.MAP_READ });
      const group = gpu.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: (texture as WgpuTexture).view }, { binding: 1, resource: sampler }],
      });
      const encoder = gpu.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: out.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
      pass.end();
      encoder.copyTextureToBuffer({ texture: out }, { buffer, bytesPerRow: 256 }, [1, 1]);
      gpu.queue.submit([encoder.finish()]);
      await buffer.mapAsync(MapMode.READ);
      const px = Array.from(new Uint8Array(buffer.getMappedRange(0, 4)));
      buffer.destroy();
      out.destroy();
      return px;
    },
    close: () => device.dispose?.(),
  };
}

const open: Backend[] = [];

afterAll(() => releaseDevice());
beforeEach(requireGpu);
afterEach(() => {
  for (const b of open.splice(0)) b.close();
});

function expectNear(got: number[], want: readonly number[], label: string): void {
  got.forEach((channel, i) => {
    expect(Math.abs(channel - want[i]!), `${label}: channel ${i} of [${got}], wanted [${want}]`).toBeLessThanOrEqual(1);
  });
}

describe('a pass drawn into a mipmapped target', () => {
  it('leaves its color sampling level 0 until mipmaps are generated again, on both backends', async () => {
    const backends = { webgl: openGl(), webgpu: await openGpu() };
    open.push(backends.webgl, backends.webgpu);
    for (const [name, b] of Object.entries(backends)) {
      const { device } = b;
      const target = device.createTarget({ width: SIDE, height: SIDE, filter: 'linear' });
      const color = target.color!;
      device.setSampling(color, { min: 'linear', mipmap: true });
      device.writeTexture(color, { width: SIDE, height: SIDE, data: new Uint8Array(SIDE * SIDE * 4).map((_, i) => RED[i % 4]!) });
      device.generateMipmaps(color);
      expectNear(await b.sampleMinified(color), RED, `${name}, mipmaps of the first image`);

      device.beginPass({ target, viewport: { x: 0, y: 0, width: SIDE, height: SIDE }, clear: { color: true } });
      device.endPass();
      expectNear(await b.sampleMinified(color), CLEAR, `${name}, after a second draw`);

      device.generateMipmaps(color);
      expectNear(await b.sampleMinified(color), CLEAR, `${name}, mipmaps of the second image`);
    }
  });
});
