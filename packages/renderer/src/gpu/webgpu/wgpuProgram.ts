import { uniformWriteLength } from '../uniformTypes';
/**
 * A WGSL program: its module, the layout of its bind groups reflected from
 * the source, and the values set on it by name, held until set again as GL
 * holds a program's uniforms.
 */
import type {
  GpuProgram, GpuSampling, GpuTexture, GpuUniformArray, GpuUniformData, GpuUniformType,
} from '../types';
import { ShaderStage } from './flags';
import { reflectWgsl, type WgslType } from './wgslReflect';
import { createUniformBlock, type UniformBlock } from './wgslUniforms';
import { reflectEntries, type WgslEntries } from './wgslEntries';
import { declaredTextureName, KIT_WGSL_ALIASES as ALIASES, wgslTextureArrays } from './wgslNames';
import { HULL_COVERAGE_WGSL } from './wgsl/hullCoverage';
import type { PipelineSlot } from './wgpuPipelines';
import type { WgpuTexture } from './wgpuResources';
import { getOwn } from '@weasel-js/registry';
import { checkSamplerIndex } from '../samplerIndex';
import { ID_MAP_UNIFORM, ID_UNIFORM } from '../../shaders/idOutput';
import { ShaderCompileError } from '../../shaders/ShaderProgram';

/** The group the viewport fold binds, which the device fills. */
export const NDC_GROUP = 2;

const VISIBILITY = ShaderStage.VERTEX | ShaderStage.FRAGMENT;

/** What a program needs of the device that made it. */
export interface WgpuProgramHost {
  readonly device: GPUDevice;
  readonly ringBuffer: GPUBuffer;
  readonly ndcLayout: GPUBindGroupLayout;
  readonly dummyTexture: WgpuTexture;
  /** Whether the browser lays uniform buffers out under `uniform_buffer_standard_layout`. */
  readonly standardLayout: boolean;
  sampler(sampling: GpuSampling): GPUSampler;
}

interface BlockSlot {
  readonly group: number;
  readonly binding: number;
  readonly block: UniformBlock;
  dirty: boolean;
  /** Where the block was last uploaded in the ring, and in which of its laps. */
  offset: number;
  lap: number;
}

interface Member {
  readonly slot: BlockSlot;
  readonly member: string;
  readonly array?: GpuUniformArray;
}

interface Binding {
  readonly binding: number;
  readonly kind: 'uniform' | 'texture' | 'sampler';
  /** A texture's variable, or the texture a sampler samples. */
  readonly texture?: string;
  readonly block?: BlockSlot;
}

function uniformElements(t: WgslType, structs: ReturnType<typeof reflectWgsl>['structs']): GpuUniformArray {
  switch (t.kind) {
    case 'scalar': return { type: t.scalar === 'f32' ? 'float' : t.scalar === 'i32' ? 'int' : 'uint', size: 1 };
    case 'vector': return { type: `${t.scalar === 'f32' ? '' : t.scalar[0]}vec${t.n}`, size: 1 };
    case 'matrix': return { type: t.cols === t.rows ? `mat${t.cols}` : `mat${t.cols}x${t.rows}`, size: 1 };
    case 'array': {
      const { type, size } = uniformElements(t.element, structs);
      return { type, size: size * t.count };
    }
    case 'struct': {
      const only = structs.get(t.name)?.members;
      return only?.length === 1 ? uniformElements(only[0].type, structs) : { type: t.name, size: 1 };
    }
  }
}

let nextProgramId = 1;

export class WgpuProgram implements GpuProgram {
  readonly kind = 'program' as const;
  readonly id = nextProgramId++;
  readonly writesIds: boolean;
  readonly module: GPUShaderModule;
  readonly entries: WgslEntries;
  readonly layout: GPUPipelineLayout;
  /** Bind groups 0 and 1, each binding in order. */
  readonly groups: readonly (readonly Binding[])[];
  readonly usesNdc: boolean;
  readonly pipelines = new Map<string, PipelineSlot>();
  /** Pipelines whose error scope has not settled, each drawn in a submit of its own until it does. */
  readonly unsettled = new Set<GPURenderPipeline>();
  /** The GPU refused the module: a draw with it would void every command
   *  submitted beside it. */
  refused = false;
  /** Set while the program is held in trial (`GpuDevice.holdInTrial`), whose holder reports its failures: makes the
   *  pipelines the trial asks for, and answers whether the GPU has settled them all. */
  trial: (() => boolean) | null = null;
  private reportedPipeline = false;
  private compiled = false;
  private readonly compilation: Promise<void>;
  private failure: ShaderCompileError | null = null;
  private readonly targetHeight: Member | null;
  /** The names `lookupUniforms` and `lookupUniformArrays` were given: the only ones the program is written through. */
  private readonly lookedUp = new Set<string>();
  private readonly groupLayouts: GPUBindGroupLayout[];
  /** Each block member by name; WGSL lets two blocks' structs share a member name. */
  private readonly members = new Map<string, Member[]>();
  private readonly textureArrays = new Map<string, GpuUniformArray>();
  private readonly textures = new Map<string, WgpuTexture | null>();
  private readonly blocks: BlockSlot[] = [];
  private readonly bindGroups = new Map<string, GPUBindGroup>();

  constructor(private readonly host: WgpuProgramHost, readonly code: string) {
    const device = host.device;
    this.module = device.createShaderModule({ code });
    this.compilation = this.module.getCompilationInfo().then((info) => {
      this.compiled = true;
      const errors = info.messages.filter((m) => m.type === 'error');
      if (errors.length > 0) {
        this.refused = true;
        const log = errors.map((m) => `${m.lineNum}:${m.linePos} ${m.message}`).join('\n');
        this.failure = new ShaderCompileError('link', log);
        if (!this.trial) console.error(`weasel: a WGSL program failed to compile:\n${log}`);
      }
    }, () => { this.compiled = true; });
    this.entries = reflectEntries(code);
    const reflection = reflectWgsl(code, host);
    const groups: Binding[][] = [[], []];
    let usesNdc = false;
    for (const b of reflection.bindings) {
      if (b.group === NDC_GROUP) {
        usesNdc = true;
        continue;
      }
      if (b.group > 1) throw new Error(`weasel: WGSL binding ${b.name} is in group ${b.group}; programs use groups 0 and 1`);
      const list = groups[b.group];
      if (b.kind === 'uniform') {
        const block = createUniformBlock(reflection, b.struct!);
        const slot: BlockSlot = { group: b.group, binding: b.binding, block, dirty: true, offset: 0, lap: -1 };
        this.blocks.push(slot);
        for (const m of reflection.structs.get(b.struct!)!.members) {
          const array = m.type.kind === 'array' ? uniformElements(m.type, reflection.structs) : undefined;
          const named = this.members.get(m.name) ?? [];
          named.push({ slot, member: m.name, array });
          this.members.set(m.name, named);
        }
        list.push({ binding: b.binding, kind: 'uniform', block: slot });
      } else if (b.kind === 'texture') {
        this.textures.set(b.name, null);
        list.push({ binding: b.binding, kind: 'texture', texture: b.name });
      } else if (b.kind === 'sampler') {
        list.push({ binding: b.binding, kind: 'sampler', texture: b.name.replace(/_sampler$/, '') });
      } else {
        throw new Error(`weasel: WGSL binding ${b.name} is storage, which the kit does not bind`);
      }
    }
    for (const list of groups) list.sort((a, b) => a.binding - b.binding);
    this.groups = groups;
    this.usesNdc = usesNdc;
    this.collectTextureArrays();
    this.groupLayouts = groups.map((list) => device.createBindGroupLayout({ entries: list.map((b) => layoutEntry(b)) }));
    this.layout = device.createPipelineLayout({
      bindGroupLayouts: usesNdc ? [...this.groupLayouts, host.ndcLayout] : this.groupLayouts,
    });
    this.writesIds = this.resolve('u_weaselId') !== undefined;
    this.targetHeight = code.includes(HULL_COVERAGE_WGSL)
      ? this.members.get('u_targetHeight')?.find((m) => m.slot.group === 0) ?? null
      : null;
  }

  /** Give the kit's hull coverage stage the height of the target drawn into. A program without that stage keeps
   *  whatever its own member of the name holds. */
  setTargetHeight(height: number): void {
    const at = this.targetHeight;
    if (at && at.slot.block.set(at.member, height)) at.slot.dirty = true;
  }

  /** `u_samplers_0`… answer to `u_samplers` as GLSL's sampler array does. */
  private collectTextureArrays(): void {
    for (const [name, size] of wgslTextureArrays(new Set(this.textures.keys()))) {
      this.textureArrays.set(name, { type: 'sampler2D', size });
    }
  }

  /** Stop drawing with the pipeline in `slot` once the GPU's refusal of it
   *  arrives, reporting the program's first refusal. The program's other
   *  pipelines, made for other geometry or state, still draw. */
  refusePipeline(slot: PipelineSlot, message: string): void {
    slot.pipeline = null;
    if (this.trial) {
      this.failure ??= new ShaderCompileError('link', message);
      return;
    }
    if (this.reportedPipeline) return;
    this.reportedPipeline = true;
    // A module that failed to compile is refused a pipeline too, and has its own report.
    void this.compilation.then(() => {
      if (!this.refused) console.error(`weasel: the GPU refused a pipeline of a WGSL program, whose draws with that layout and state then draw nothing: ${message}`);
    });
  }

  /** The member `name` names: a kit name's member of the prelude's group-0 block, else the program's own
   *  member of that name before a kit block's. */
  private member(name: string): Member | undefined {
    const alias = getOwn(ALIASES, name);
    const kit = alias ? this.members.get(alias)?.find((m) => m.slot.group === 0) : undefined;
    if (kit) return kit;
    const named = this.members.get(name);
    return named?.find((m) => m.slot.group === 1) ?? named?.[0];
  }

  /** The block member `name` writes: a member, an alias of one, or one slot of an array member (`u_ripples[2]`). */
  private resolve(name: string): { slot: BlockSlot; member: string } | undefined {
    const hit = this.member(name);
    if (hit || !name.endsWith(']')) return hit;
    const m = /^(\w+)\[(\d+)\]$/.exec(name);
    const base = m ? this.resolve(m[1]) : undefined;
    if (!base) return undefined;
    const member = `${base.member}[${m![2]}]`;
    return base.slot.block.has(member) ? { slot: base.slot, member } : undefined;
  }

  private textureName(name: string, index: number): string | undefined {
    const base = declaredTextureName(this.textures, name);
    if (base !== undefined) return index === 0 ? base : undefined;
    const array = this.textureArrayName(name);
    if (array === undefined) return undefined;
    const slot = `${array}_${index}`;
    return this.textures.has(slot) ? slot : undefined;
  }

  lookupUniforms(names: readonly string[]): void {
    for (const name of names) this.lookedUp.add(name);
  }

  lookupUniformArrays(decls: ReadonlyMap<string, { type: string; size: number }>): void {
    for (const name of decls.keys()) this.lookedUp.add(name);
  }

  lookupAttributes(): void {}
  /** Whether the GPU has answered for the module, as `getCompilationInfo` does after the call that made it, and in
   *  trial for the pipelines it needs too. */
  ready(): boolean {
    if (!this.compiled || this.failure || !this.trial) return this.compiled;
    return this.trial();
  }

  /** Throw the module's compile failure, or the refusal of a pipeline tried, once the GPU has reported one. WebGPU cannot be waited on here, so before
   *  `ready()` this returns as if it compiled. */
  settle(): void {
    if (this.failure) throw this.failure;
  }

  /** Whether `name` was looked up, as `GpuProgram` asks of every setter: by itself, or as the array a slot of it
   *  is in. The id uniforms count where the program writes ids, as a GL program looks them up when adding them. */
  private lookedUpName(name: string): boolean {
    if (this.lookedUp.has(name)) return true;
    if (this.writesIds && (name === ID_UNIFORM || name === ID_MAP_UNIFORM)) return true;
    const slot = /^(\w+)\[\d+\]$/.exec(name);
    return slot !== null && this.lookedUp.has(slot[1]);
  }

  has(name: string): boolean {
    return this.lookedUpName(name) && (this.resolve(name) !== undefined || this.textureName(name, 0) !== undefined);
  }

  array(name: string): GpuUniformArray | undefined {
    return this.lookedUpName(name) ? this.reflectedArray(name) : undefined;
  }

  private reflectedArray(name: string): GpuUniformArray | undefined {
    const member = this.member(name);
    if (member) return member.array;
    if (declaredTextureName(this.textures, name)) return undefined;
    const array = this.textureArrayName(name);
    return array === undefined ? undefined : this.textureArrays.get(array);
  }

  private textureArrayName(name: string): string | undefined {
    if (this.textureArrays.has(name)) return name;
    const alias = getOwn(ALIASES, name);
    return alias && this.textureArrays.has(alias) ? alias : undefined;
  }

  attribute(name: string): number | undefined {
    return this.entries.attributes.get(name);
  }

  private write(name: string, value: number | ArrayLike<number>): void {
    if (!this.lookedUpName(name)) return;
    const at = this.resolve(name);
    if (at && at.slot.block.set(at.member, value)) at.slot.dirty = true;
  }

  set1f(name: string, x: number): void {
    this.write(name, x);
  }

  set2f(name: string, x: number, y: number): void {
    this.write(name, [x, y]);
  }

  set4f(name: string, x: number, y: number, z: number, w: number): void {
    this.write(name, [x, y, z, w]);
  }

  set1i(name: string, x: number): void {
    this.write(name, x);
  }

  set(name: string, type: GpuUniformType, data: GpuUniformData, offset?: number, count?: number): void {
    const length = uniformWriteLength(type, data.length, offset, count);
    if (length === 0) return;
    if (offset === undefined && count === undefined) {
      this.write(name, data);
      return;
    }
    const from = offset ?? 0;
    const to = from + length;
    this.write(name, Array.prototype.slice.call(data, from, to) as number[]);
  }

  setTexture(name: string, texture: GpuTexture | null, index = 0): void {
    if (!this.lookedUpName(name)) return;
    const slot = this.textureName(name, index);
    if (slot !== undefined) {
      this.textures.set(slot, texture as WgpuTexture | null);
      return;
    }
    const array = this.reflectedArray(name);
    if (array || this.textureName(name, 0) !== undefined) checkSamplerIndex(name, index, array?.size ?? 1);
  }

  /** Bytes the next draw uploads: every block changed since it was last
   *  uploaded, or uploaded in an earlier lap of the ring. */
  uploadBytes(lap: number, align: number): number {
    let total = 0;
    for (const s of this.blocks) if (s.dirty || s.lap !== lap) total += Math.ceil(s.block.size / align) * align;
    return total;
  }

  /** Copy the blocks `uploadBytes` counted into the ring's mirror from `at`. */
  upload(mirror: Uint8Array, at: number, lap: number, align: number): void {
    for (const s of this.blocks) {
      if (!s.dirty && s.lap === lap) continue;
      mirror.set(new Uint8Array(s.block.bytes, 0, s.block.size), at);
      s.offset = at;
      s.lap = lap;
      s.dirty = false;
      at += Math.ceil(s.block.size / align) * align;
    }
  }

  /** The dynamic offsets of group `g`, in binding order. */
  offsets(g: number): number[] {
    const out: number[] = [];
    for (const b of this.groups[g]) if (b.block) out.push(b.block.offset);
    return out;
  }

  /** Every texture group `g` samples, the dummy where none is set or the one
   *  set is freed or `attached` to the pass drawing. */
  boundTextures(g: number, attached: ReadonlySet<WgpuTexture>): WgpuTexture[] {
    const out: WgpuTexture[] = [];
    for (const b of this.groups[g]) {
      if (b.kind === 'uniform') continue;
      const t = this.textures.get(b.texture!) ?? null;
      out.push(t && !t.deleted && !attached.has(t) ? t : this.host.dummyTexture);
    }
    return out;
  }

  /** Group `g` over `textures`, as `boundTextures` gave them. */
  bindGroup(g: number, textures: readonly WgpuTexture[]): GPUBindGroup {
    const key = textures.map((t) => `${t.id}.${t.version}.${t.sampling.min}${t.sampling.mag}${t.sampling.mipmap ? 1 : 0}${t.sampling.wrapS}${t.sampling.wrapT}`).join('|');
    const cacheKey = `${g}:${key}`;
    let group = this.bindGroups.get(cacheKey);
    if (group) return group;
    let i = 0;
    const entries: GPUBindGroupEntry[] = this.groups[g].map((b) => {
      if (b.kind === 'uniform') {
        return { binding: b.binding, resource: { buffer: this.host.ringBuffer, size: b.block!.block.size } };
      }
      const t = textures[i++];
      if (b.kind === 'texture') return { binding: b.binding, resource: t.view };
      return { binding: b.binding, resource: this.host.sampler(t.sampling) };
    });
    if (this.bindGroups.size > 256) this.bindGroups.clear();
    group = this.host.device.createBindGroup({ layout: this.groupLayouts[g], entries });
    this.bindGroups.set(cacheKey, group);
    return group;
  }
}

function layoutEntry(b: Binding): GPUBindGroupLayoutEntry {
  if (b.kind === 'uniform') {
    return { binding: b.binding, visibility: VISIBILITY, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: b.block!.block.size } };
  }
  if (b.kind === 'texture') return { binding: b.binding, visibility: VISIBILITY, texture: { sampleType: 'float' } };
  return { binding: b.binding, visibility: VISIBILITY, sampler: { type: 'filtering' } };
}
