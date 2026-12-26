import { checkUniformType, uniformWriteLength } from '../uniformTypes';
/**
 * A WGSL program: its module, the layout of its bind groups reflected from
 * the source, and the values set on it by name, held until set again as GL
 * holds a program's uniforms.
 */
import type {
  GpuProgram, GpuSampling, GpuTexture, GpuUniformArray, GpuUniformData, GpuUniformType,
} from '../types';
import { ShaderStage } from './flags';
import { reflectWgsl, type WgslBinding, type WgslReflection } from './wgslReflect';
import { createUniformBlock, uniformElements, type UniformBlock } from './wgslUniforms';
import { reflectEntries, type WgslEntries } from './wgslEntries';
import { declaredTextureName, KIT_WGSL_ALIASES as ALIASES, wgslTextureArrays } from './wgslNames';
import { HULL_COVERAGE_WGSL } from './wgsl/hullCoverage';
import { NDC_BINDING } from './wgsl/common';
import type { PipelineSlot } from './wgpuPipelines';
import type { WgpuTexture } from './wgpuResources';
import { getOwn } from '@weasel-js/registry';
import { checkSamplerIndex, samplerLookedUp, samplerSlot } from '../samplerIndex';
import { ID_MAP_UNIFORM, ID_UNIFORM } from '../../shaders/idOutput';
import { ShaderCompileError } from '../../shaders/ShaderProgram';

/** The group the viewport fold binds, which the device fills. */
export const NDC_GROUP = NDC_BINDING.group;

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

let nextProgramId = 1;

function deferred(): { readonly promise: Promise<void>; readonly resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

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
  /** Pipelines whose error scope has not settled, each drawn in a submit of its own until it does, with the promise
   *  of its scopes, which resolves once the GPU has answered (a refusal included) and never rejects. */
  readonly unsettled = new Map<GPURenderPipeline, Promise<void>>();
  /** The GPU refused the module: a draw with it would void every command
   *  submitted beside it. */
  refused = false;
  /** Set while the program is held in trial (`GpuDevice.holdInTrial`), whose holder reports its failures: `waits`
   *  makes the pipelines the trial asks for and gives the GPU answers still outstanding, none once all are in. */
  private trial: { readonly waits: () => Promise<void>[] } | null = null;
  private deleted = false;
  /** Resolved once the trial is replaced or ended, or the program deleted, so a `settled()` waiting on answers that no
   *  longer matter looks again. */
  private interruption = deferred();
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
        if (!isNdcBinding(b, reflection)) {
          throw new Error(`weasel: WGSL binding ${b.name} is in group ${NDC_GROUP}, which is reserved for the kit's viewport fold`
            + ` (@group(${NDC_GROUP}) @binding(${NDC_BINDING.binding}) var<uniform> ${NDC_BINDING.name}: vec4f)`);
        }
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

  /** Hold the program in a trial giving `waits`, or end its trial with `null`. */
  holdInTrial(waits: (() => Promise<void>[]) | null): void {
    this.trial = waits && { waits };
    this.interrupt();
  }

  /** Free the program for `GpuDevice.deleteProgram`. */
  delete(): void {
    this.deleted = true;
    this.pipelines.clear();
    this.interrupt();
  }

  private interrupt(): void {
    this.interruption.resolve();
    this.interruption = deferred();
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

  /** The block member `name` writes: a member, an alias of one, or a path into one through its root name
   *  (`u_ripples[2]`, `lights[1].pos`, `u_alias.b`), as GL names an active uniform. */
  private resolve(name: string): { slot: BlockSlot; member: string } | undefined {
    const hit = this.member(name);
    if (hit) return hit;
    const root = pathRoot(name);
    const base = root === undefined ? undefined : this.member(root);
    if (!base) return undefined;
    const member = base.member + name.slice(root!.length);
    return base.slot.block.has(member) ? { slot: base.slot, member } : undefined;
  }

  /** The sampler `base` names, a declared texture or a texture array (either through a kit alias), with its
   *  element count and each element's binding. Nothing else is a sampler, a numeric uniform array included. */
  private sampler(base: string): { size: number; binding: (slot: number) => string } | undefined {
    const single = declaredTextureName(this.textures, base);
    if (single !== undefined) return { size: 1, binding: () => single };
    const array = this.textureArrayName(base);
    if (array === undefined) return undefined;
    return { size: this.textureArrays.get(array)!.size, binding: (slot) => `${array}_${slot}` };
  }

  lookupUniforms(names: readonly string[]): void {
    for (const name of names) this.lookedUp.add(name);
  }

  lookupUniformArrays(decls: ReadonlyMap<string, { type: string; size: number }>): void {
    for (const name of decls.keys()) this.lookedUp.add(name);
  }

  lookupAttributes(): void {}
  /** Whether the GPU has answered for the module, as `getCompilationInfo` does after the call that made it, for every
   *  pipeline made from it so far, and in trial for the pipelines it needs too. */
  ready(): boolean {
    return this.compiled && this.trialAnswers().length === 0 && (this.failure !== null || this.unsettled.size === 0);
  }

  /** Throw the module's compile failure, or the refusal of a pipeline tried, once the GPU has reported one. WebGPU cannot be waited on here, so before
   *  `ready()` this returns as if it compiled. */
  settle(): void {
    if (this.failure) throw this.failure;
  }

  /** Await compilation, then, for a program in trial, every pipeline answer the trial depends on, its predecessor's
   *  still unanswered included, so a refusal rejects here rather than after success was reported. Awaited, never
   *  polled, and with no frame drawn; the wait ends early once the trial ends or the program is deleted. */
  async settled(): Promise<void> {
    while (!this.deleted) {
      const waits = this.compiled ? this.trialAnswers() : [this.compilation];
      if (waits.length === 0) break;
      await Promise.race([Promise.all(waits), this.interruption.promise]);
    }
    this.settle();
  }

  /** The GPU answers a trial still waits on: none outside one, or once the program has failed. */
  private trialAnswers(): Promise<void>[] {
    return this.trial && !this.failure ? this.trial.waits() : [];
  }

  /** Whether `name` was looked up, as `GpuProgram` asks of every setter: by itself, or as the array a slot of it
   *  is in. The id uniforms count where the program writes ids, as a GL program looks them up when adding them. */
  private lookedUpName(name: string): boolean {
    if (this.lookedUp.has(name)) return true;
    if (this.writesIds && (name === ID_UNIFORM || name === ID_MAP_UNIFORM)) return true;
    const root = pathRoot(name);
    return root !== undefined && this.lookedUp.has(root);
  }

  /** A sampler name answers exactly as `setTexture` would store a texture through it (`samplerElement`). */
  has(name: string): boolean {
    const sampler = this.samplerElement(name, 0);
    if (sampler) return sampler.binding !== undefined;
    return this.lookedUpName(name) && this.resolve(name) !== undefined;
  }

  /** The sampler element a write of `name` and `index` reaches, the one place `has` and `setTexture` resolve a sampler
   *  name: `undefined` where the name is no sampler or was not looked up (`samplerLookedUp`). `binding` is the texture
   *  binding it stores into, absent for an index past the sampler or a hole in a numbered run (`u_a_0`, `u_a_2`). */
  private samplerElement(name: string, index: number):
    { element: number | undefined; slot: number; size: number; binding: string | undefined } | undefined {
    if (!samplerLookedUp(name, (n) => this.lookedUp.has(n))) return undefined;
    const { base, element } = samplerSlot(name);
    const sampler = this.sampler(base);
    if (!sampler) return undefined;
    const slot = element ?? index;
    const binding = Number.isInteger(slot) && slot >= 0 && slot < sampler.size ? sampler.binding(slot) : undefined;
    return { element, slot, size: sampler.size, binding: binding !== undefined && this.textures.has(binding) ? binding : undefined };
  }

  array(name: string): GpuUniformArray | undefined {
    return this.lookedUpName(name) ? this.reflectedArray(name) : undefined;
  }

  private reflectedArray(name: string): GpuUniformArray | undefined {
    const member = this.member(name);
    if (member) return member.array;
    const path = pathRoot(name) === undefined ? undefined : this.resolve(name);
    if (path) return path.slot.block.array(path.member);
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
    if (length === 0 || !this.lookedUpName(name)) return;
    const at = this.resolve(name);
    if (!at) return;
    checkUniformType(name, type, at.slot.block.declared(at.member), length);
    const from = offset ?? 0;
    const values = offset === undefined && count === undefined ? data : Array.prototype.slice.call(data, from, from + length) as number[];
    if (at.slot.block.set(at.member, values)) at.slot.dirty = true;
  }

  /** The element type the module declares for uniform `name` (`GpuProgram.uniformType`). */
  uniformType(name: string): string | undefined {
    const at = this.resolve(name);
    return at && at.slot.block.declared(at.member)?.type;
  }

  /** As `GlProgram.setTexture`: a bracketed name picks the element, and `index` must then be 0. A name that is no
   *  sampler is ignored, and an element past the sampler's end throws. */
  setTexture(name: string, texture: GpuTexture | null, index = 0): void {
    const sampler = this.samplerElement(name, index);
    if (!sampler) return;
    if (sampler.element !== undefined) checkSamplerIndex(name, index, 1);
    checkSamplerIndex(name, sampler.slot, sampler.size);
    if (sampler.binding !== undefined) this.textures.set(sampler.binding, texture as WgpuTexture | null);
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

/** The root member of a uniform path (`lights` of `lights[1].pos`), or undefined for a name that is no path. */
function pathRoot(name: string): string | undefined {
  return /^(\w+)[[.]/.exec(name)?.[1];
}

/** Whether `b` is the viewport fold as `NDC_WGSL` declares it: its name, its binding, and a lone `vec4f` uniform. */
function isNdcBinding(b: WgslBinding, reflection: WgslReflection): boolean {
  if (b.name !== NDC_BINDING.name || b.binding !== NDC_BINDING.binding || b.kind !== 'uniform') return false;
  const members = reflection.structs.get(b.struct!)?.members;
  const t = members?.length === 1 ? members[0].type : undefined;
  return t?.kind === 'vector' && t.scalar === 'f32' && t.n === 4;
}
