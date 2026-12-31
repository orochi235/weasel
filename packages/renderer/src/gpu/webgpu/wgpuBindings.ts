/** What a WGSL program's bind groups hold, and the layout entry of each binding. */
import type { WgpuProgramHost } from './wgpuProgram';
import type { WgpuTexture } from './wgpuResources';
import { ShaderStage } from './flags';
import type { WgslBinding, WgslReflection } from './wgslReflect';
import type { UniformBlock } from './wgslUniforms';
import { NDC_BINDING } from './wgsl/common';

const VISIBILITY = ShaderStage.VERTEX | ShaderStage.FRAGMENT;

export interface BlockSlot {
  readonly group: number;
  readonly binding: number;
  readonly block: UniformBlock;
  dirty: boolean;
  /** Where the block was last uploaded in the ring, and in which of its laps. */
  offset: number;
  lap: number;
}

export interface Binding {
  readonly binding: number;
  readonly kind: 'uniform' | 'texture' | 'sampler';
  /** A texture's variable, or the texture a sampler samples. */
  readonly texture?: string;
  readonly block?: BlockSlot;
}

export function layoutEntry(b: Binding): GPUBindGroupLayoutEntry {
  if (b.kind === 'uniform') {
    return { binding: b.binding, visibility: VISIBILITY, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: b.block!.block.size } };
  }
  if (b.kind === 'texture') return { binding: b.binding, visibility: VISIBILITY, texture: { sampleType: 'float' } };
  return { binding: b.binding, visibility: VISIBILITY, sampler: { type: 'filtering' } };
}

/** Whether `b` is the viewport fold as `NDC_WGSL` declares it: its name, its binding, and a lone `vec4f` uniform. */
export function isNdcBinding(b: WgslBinding, reflection: WgslReflection): boolean {
  if (b.name !== NDC_BINDING.name || b.binding !== NDC_BINDING.binding || b.kind !== 'uniform') return false;
  const members = reflection.structs.get(b.struct!)?.members;
  const t = members?.length === 1 ? members[0].type : undefined;
  return t?.kind === 'vector' && t.scalar === 'f32' && t.n === 4;
}

/** The bind groups a program reuses while its textures and their sampling are unchanged. */
export class WgpuGroupBindings {
  readonly layouts: GPUBindGroupLayout[];
  private readonly groups = new Map<string, GPUBindGroup>();

  constructor(
    private readonly host: WgpuProgramHost,
    private readonly bindings: readonly (readonly Binding[])[],
  ) {
    this.layouts = bindings.map((list) => host.device.createBindGroupLayout({ entries: list.map(layoutEntry) }));
  }

  offsets(group: number): number[] {
    const offsets: number[] = [];
    for (const binding of this.bindings[group]) if (binding.block) offsets.push(binding.block.offset);
    return offsets;
  }

  textures(group: number, assigned: ReadonlyMap<string, WgpuTexture | null>, attached: ReadonlySet<WgpuTexture>): WgpuTexture[] {
    const textures: WgpuTexture[] = [];
    for (const binding of this.bindings[group]) {
      if (binding.kind === 'uniform') continue;
      const texture = assigned.get(binding.texture!);
      textures.push(texture && !texture.deleted && !attached.has(texture) ? texture : this.host.dummyTexture);
    }
    return textures;
  }

  bind(group: number, textures: readonly WgpuTexture[]): GPUBindGroup {
    const key = textures.map((t) => `${t.id}.${t.version}.${t.sampling.min}${t.sampling.mag}${t.sampling.mipmap ? 1 : 0}${t.sampling.wrapS}${t.sampling.wrapT}`).join('|');
    const cacheKey = `${group}:${key}`;
    const cached = this.groups.get(cacheKey);
    if (cached) return cached;
    let i = 0;
    const entries: GPUBindGroupEntry[] = this.bindings[group].map((b) => {
      if (b.kind === 'uniform') {
        return { binding: b.binding, resource: { buffer: this.host.ringBuffer, size: b.block!.block.size } };
      }
      const t = textures[i++];
      if (b.kind === 'texture') return { binding: b.binding, resource: t.view };
      return { binding: b.binding, resource: this.host.sampler(t.sampling) };
    });
    if (this.groups.size > 256) this.groups.clear();
    const bound = this.host.device.createBindGroup({ layout: this.layouts[group], entries });
    this.groups.set(cacheKey, bound);
    return bound;
  }
}
