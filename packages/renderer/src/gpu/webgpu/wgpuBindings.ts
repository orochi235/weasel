/** What a WGSL program's bind groups hold, and the layout entry of each binding. */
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
