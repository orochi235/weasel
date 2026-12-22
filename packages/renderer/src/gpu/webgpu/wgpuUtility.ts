/** The device's own draws: clears confined to a scissor, which a load op
 *  cannot be, and mipmaps, drawn a level at a time from the one above. */
import { fullMipLevels } from '../textureSize';
import { ColorWrite } from './flags';
import { stencilState } from './wgpuPipelines';
import { gpuTexture, replaceTexture, sampleMips, type ResourceHost, type WgpuTexture } from './wgpuResources';
import { DEPTH_STENCIL, type PassAttachments } from './wgpuTargets';

const FULL_TRIANGLE_WGSL = /* wgsl */ `
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return vec4f(p[i], 0.0, 1.0);
}
`;

const CLEAR_WGSL = /* wgsl */ `${FULL_TRIANGLE_WGSL}
struct Cleared {
  @location(0) color: vec4f,
  @location(1) id: vec4f,
}
@fragment fn fs() -> Cleared {
  return Cleared(vec4f(0.0), vec4f(0.0));
}
`;

/** Each texel a box filter of the texels above it covers: two per axis where that axis halves evenly, and three
 *  weighted by overlap where it is odd, so no texel above is skipped. */
const MIP_WGSL = /* wgsl */ `${FULL_TRIANGLE_WGSL}
@group(0) @binding(0) var above: texture_2d<f32>;

struct Taps {
  first: i32,
  count: i32,
  weights: vec3f,
}

fn taps(size: u32, at: u32) -> Taps {
  if (size == 1u) {
    return Taps(0, 1, vec3f(1.0, 0.0, 0.0));
  }
  if (size % 2u == 0u) {
    return Taps(i32(2u * at), 2, vec3f(0.5, 0.5, 0.0));
  }
  let n = f32(size / 2u);
  let x = f32(at);
  return Taps(i32(2u * at), 3, vec3f(n - x, n, x + 1.0) / f32(size));
}

@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let size = textureDimensions(above);
  let at = vec2u(p.xy);
  let tx = taps(size.x, at.x);
  let ty = taps(size.y, at.y);
  var sum = vec4f(0.0);
  for (var j = 0; j < ty.count; j++) {
    for (var i = 0; i < tx.count; i++) {
      sum += tx.weights[i] * ty.weights[j] * textureLoad(above, vec2i(tx.first + i, ty.first + j), 0);
    }
  }
  return sum;
}
`;

/** What a clear draw writes: the color attachments, and the stencil bits of `stencilMask`. */
export interface ClearSpec {
  readonly color: boolean;
  readonly stencilMask: number;
}

export class UtilityDraws {
  private readonly clearModule: GPUShaderModule;
  private readonly mipModule: GPUShaderModule;
  private readonly empty: GPUPipelineLayout;
  private readonly clears = new Map<string, GPURenderPipeline>();
  private readonly mips = new Map<GPUTextureFormat, GPURenderPipeline>();

  constructor(private readonly device: GPUDevice) {
    this.clearModule = device.createShaderModule({ code: CLEAR_WGSL });
    this.mipModule = device.createShaderModule({ code: MIP_WGSL });
    this.empty = device.createPipelineLayout({ bindGroupLayouts: [] });
  }

  /** Draw a clear over the whole target, under whatever scissor the pass has. */
  clear(pass: GPURenderPassEncoder, target: PassAttachments, spec: ClearSpec): void {
    // The attachment holds eight stencil bits: masks alike in those make one pipeline.
    const stencilMask = spec.stencilMask & 0xFF;
    const key = `${target.key}|${spec.color ? 1 : 0}|${stencilMask}`;
    let pipeline = this.clears.get(key);
    if (!pipeline) {
      const writeMask = spec.color ? ColorWrite.ALL : 0;
      const targets: GPUColorTargetState[] = [{ format: target.format, writeMask }];
      if (target.hasIds) targets.push({ format: 'rgba8unorm', writeMask });
      const stencil = stencilMask === 0 ? null
        : { compare: 'always' as const, ref: 0, readMask: 0xFF, writeMask: stencilMask, pass: 'zero' as const };
      pipeline = this.device.createRenderPipeline({
        layout: this.empty,
        vertex: { module: this.clearModule, entryPoint: 'vs' },
        fragment: { module: this.clearModule, entryPoint: 'fs', targets },
        primitive: { topology: 'triangle-list' },
        multisample: { count: target.sampleCount },
        ...(target.stencil && {
          depthStencil: { format: DEPTH_STENCIL, depthWriteEnabled: false, depthCompare: 'always', ...stencilState(stencil) },
        }),
      });
      this.clears.set(key, pipeline);
    }
    pass.setPipeline(pipeline);
    pass.setViewport(0, 0, target.width, target.height, 0, 1);
    pass.draw(3);
  }

  /** Give `texture` every level, each a box filter of the one above, in `encoder`. */
  generateMipmaps(host: ResourceHost, encoder: GPUCommandEncoder, texture: WgpuTexture): void {
    const { width, height } = texture;
    const levels = fullMipLevels(width, height);
    // The copy below reads the old texture, so retiring it waits for the open encoder.
    texture.usedIn = host.serial;
    if (texture.mipLevels < levels) {
      const old = texture.gpu;
      const grown = gpuTexture(this.device, texture.format, width, height, levels);
      encoder.copyTextureToTexture({ texture: old }, { texture: grown }, [width, height]);
      replaceTexture(host, texture, grown, width, height, levels);
    }
    const format = texture.gpu.format;
    let pipeline = this.mips.get(format);
    if (!pipeline) {
      pipeline = this.device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: this.mipModule, entryPoint: 'vs' },
        fragment: { module: this.mipModule, entryPoint: 'fs', targets: [{ format }] },
        primitive: { topology: 'triangle-list' },
      });
      this.mips.set(format, pipeline);
    }
    for (let level = 1; level < levels; level++) {
      const above = texture.gpu.createView({ baseMipLevel: level - 1, mipLevelCount: 1 });
      const group = this.device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: above }],
      });
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: texture.gpu.createView({ baseMipLevel: level, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store',
          clearValue: [0, 0, 0, 0],
        }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
      pass.end();
    }
    sampleMips(texture);
  }
}
