import { getOwn } from '@weasel-js/registry';
import { UNIFORM_COMPONENTS, checkUniformType, uniformWriteLength, type UniformDeclaration } from '../uniformTypes';
/**
 * A linked GL program, its uniform and attribute locations cached by name. Where the context offers
 * `KHR_parallel_shader_compile` it compiles and links in the background, and the first read of a
 * location waits for it (`settle`); elsewhere the constructor waits. Either throws `ShaderCompileError`
 * on a compile or link failure, with the GL info log embedded.
 */
import { ShaderCompileError, POSITION_ATTRIBUTE_LOCATION } from '../../shaders/ShaderProgram';
import { ID_MAP_UNIFORM, ID_UNIFORM, withIdOutput } from '../../shaders/idOutput';
import { glKitUniforms } from '../../shaders/kitUniforms';
import { withKitColor } from '../../shaders/kitColor';
import type {
  GpuProgram, GpuProgramOptions, GpuTexture, GpuUniformArray, GpuUniformData, GpuUniformType,
} from '../types';
import { uniformWrappers, type UniformWrapper } from './uniformWrappers';
import { setUniformData } from './uniformUpload';
import { glUniformTypes } from './glUniformTypes';
import { fragmentOutputNames, linkedOutputs, WRITES_BOTH, type FragmentOutputs } from './fragmentOutputs';
import { compileStage, linkFailure } from './glStages';
import { activeUniforms, LinkedDeclarations, unsupportedSampler } from './linkedUniforms';
import { checkSamplerIndex, uniformLookedUp, samplerSlot } from '../samplerIndex';

/** What a program needs of the device that made it. */
export interface GlProgramHost {
  readonly gl: WebGL2RenderingContext;
  /** `KHR_parallel_shader_compile`'s `COMPLETION_STATUS_KHR`, where the context offers it: a program then
   *  compiles and links in the background, and waits for that only when first used. */
  readonly completionStatus: number | null;
  /** Make `program` current, if it is not. */
  use(program: GlProgram): void;
  preservingProgram(configure: () => void): void;
}

interface GlArray extends GpuUniformArray {
  readonly location: WebGLUniformLocation;
}

type Lookup =
  | { readonly kind: 'uniforms'; readonly names: readonly string[] }
  | { readonly kind: 'arrays'; readonly decls: ReadonlyMap<string, { type: string; size: number }> }
  | { readonly kind: 'attributes'; readonly names: readonly string[] };

export class GlProgram implements GpuProgram {
  readonly kind = 'program' as const;
  /** `null` for a program made on a lost context, which draws nothing. */
  readonly handle: WebGLProgram | null;
  private readonly injectsIds: boolean;
  private linkedIdUniform = false;
  private readonly lookedUp = new Set<string>();
  private readonly missingLocations = new Set<string>();
  private readonly uniforms = new Map<string, WebGLUniformLocation>();
  private readonly arrays = new Map<string, GlArray>();
  private readonly attributes = new Map<string, number>();
  /** Each sampler's unit, by name, and an array's first, with how many units it takes. */
  private readonly samplerUnits = new Map<string, { readonly base: number; readonly size: number }>();
  /** What each unit this program samples holds, by unit. */
  readonly textures: (GpuTexture | null)[] = [];
  /** The stages, held until the link is known to have succeeded, for their logs if it did not. */
  private stages: readonly [WebGLShader, WebGLShader] | null;
  /** Lookups asked for before the link finished, run when it has. */
  private pending: Lookup[] | null = [];
  private readonly reflectUniforms: boolean;
  private linkedUniformCount = 0;
  private readonly outputNames: readonly string[] | null;
  private outputs: FragmentOutputs = WRITES_BOTH;
  private readonly declarations = new LinkedDeclarations();
  private sources: readonly string[];
  private wrappers = new Map<string, UniformWrapper>();
  private failure: ShaderCompileError | null = null;

  constructor(
    private readonly host: GlProgramHost,
    vertSrc: string,
    fragSrc: string,
    options: GpuProgramOptions = {},
  ) {
    const gl = host.gl;
    this.reflectUniforms = options.reflectUniforms ?? false;
    const color = options.kitColor ? withKitColor(vertSrc, fragSrc) : null;
    if (color) fragSrc = color.frag;
    const rewritten = options.ids === false ? null : withIdOutput(vertSrc, fragSrc);
    if (rewritten) ({ vert: vertSrc, frag: fragSrc } = rewritten);
    this.outputNames = fragmentOutputNames(fragSrc);
    this.sources = [vertSrc, fragSrc];
    const vs = compileStage(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = vs && compileStage(gl, gl.FRAGMENT_SHADER, fragSrc);
    const program = fs && gl.createProgram();
    this.injectsIds = rewritten !== null;
    if (!program) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      if (!gl.isContextLost()) throw new Error(`${fs ? 'createProgram' : 'createShader'} returned null`);
      // As `settle` does for a context lost mid-link: the program draws nothing, and a restore builds a new one.
      this.handle = null;
      this.stages = null;
      this.pending = null;
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, POSITION_ATTRIBUTE_LOCATION, 'a_position');
    for (const [name, location] of Object.entries(options.attributes ?? {})) this.attributes.set(name, location);
    gl.linkProgram(program);
    this.handle = program;
    this.stages = [vs, fs];
    const injected = new Map([...(color?.uniforms ?? []), ...(rewritten?.uniforms ?? [])]);
    glKitUniforms.set(this, injected);
    // The plain id names too: a shader declaring them itself writes its own ids, and `kitUniform` falls back to them.
    // The color uniforms have no such fallback: in a program not wrapped, a `weasel_fade` is the shader's own.
    this.lookupUniforms([...new Set([ID_UNIFORM, ID_MAP_UNIFORM, ...injected.values()])]);
    // Unflushed, the compile waits in the client until the next call that syncs, usually the first draw.
    if (host.completionStatus === null) this.settle();
    else gl.flush();
  }

  get writesIds(): boolean {
    if (this.injectsIds) return true;
    this.settle();
    return this.linkedIdUniform;
  }

  /** What a draw under `state` writes: the color and the ids it asks to, where the program has an output for each. */
  drawWrites(state: { readonly colorWrite: boolean; readonly ids: boolean }): FragmentOutputs {
    this.settle();
    return { color: state.colorWrite && this.outputs.color, ids: state.ids && this.outputs.ids };
  }

  /** Free the program, and its stages where it was deleted before its link was waited on. */
  delete(): void {
    const gl = this.host.gl;
    if (this.stages) {
      gl.deleteShader(this.stages[0]);
      gl.deleteShader(this.stages[1]);
      this.stages = null;
      this.pending = null;
    }
    gl.deleteProgram(this.handle);
  }

  /** Whether the program has finished compiling and linking, asked without waiting for it. A failed one has
   *  finished too: it answers `true`, as WebGPU's does, and throws its `ShaderCompileError` from its first use. */
  ready(): boolean {
    if (this.pending === null) return true;
    const status = this.host.completionStatus;
    // A lost context answers null, which `finish` knows.
    if (status !== null && this.host.gl.getProgramParameter(this.handle!, status) === false) return false;
    this.finish();
    return true;
  }

  /**
   * Wait for the link, throw `ShaderCompileError` if it failed, and run the lookups asked for meanwhile.
   * Every read of a location comes through here, so a program used before it is ready waits for it then.
   */
  settle(): void {
    if (this.pending !== null) this.finish();
    if (this.failure) throw this.failure;
  }

  settled(): Promise<void> {
    return new Promise((resolve) => {
      this.settle();
      resolve();
    });
  }

  /** Wait for the link, record a failure, and run the lookups asked for meanwhile. */
  private finish(): void {
    const gl = this.host.gl;
    const [vs, fs] = this.stages!;
    this.stages = null;
    const lookups = this.pending!;
    this.pending = null;
    this.failure = linkFailure(gl, this.handle!, vs, fs);
    // A lost context answers every status as failed; the program draws nothing, and a restore builds a new one.
    if (this.failure && gl.isContextLost()) {
      this.failure = null;
      return;
    }
    // Flagged for deletion, attached shaders live exactly as long as the program, so `deleteProgram` frees them too.
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.failure ??= this.readLink();
    if (this.failure) {
      gl.deleteProgram(this.handle);
      return;
    }
    for (const lookup of lookups) {
      if (lookup.kind === 'uniforms') this.lookupUniforms(lookup.names);
      else if (lookup.kind === 'arrays') this.lookupUniformArrays(lookup.decls);
      else this.lookupAttributes(lookup.names);
    }
  }

  /** Take in what a successful link reports, or answer why the program samples what no texture here can feed. */
  private readLink(): ShaderCompileError | null {
    const gl = this.host.gl;
    this.outputs = linkedOutputs(gl, this.handle!, this.outputNames);
    const count: unknown = gl.getProgramParameter(this.handle!, gl.ACTIVE_UNIFORMS);
    if (typeof count !== 'number') return null;
    const linked = activeUniforms(gl, this.handle!, count);
    const unsupported = unsupportedSampler(gl, linked);
    if (unsupported !== null) return new ShaderCompileError('link', unsupported);
    this.linkedUniformCount = count;
    if (linked.some(({ name }) => name.includes('.'))) {
      this.wrappers = uniformWrappers(this.sources, linked, glUniformTypes(gl), (name) => gl.getUniformLocation(this.handle!, name));
    }
    this.sources = [];
    if (linked.some((info) => info.type === gl.SAMPLER_2D)) {
      this.host.preservingProgram(() => this.readLinkedUniforms(linked));
    } else this.readLinkedUniforms(linked);
    return null;
  }

  lookupUniforms(names: readonly string[]): void {
    if (this.pending) { this.pending.push({ kind: 'uniforms', names: [...names] }); return; }
    if (!this.handle) return;
    for (const name of names) {
      this.lookedUp.add(name);
      this.findLocation(name);
    }
  }

  /** Record each array's slot-0 location under its bare name. An array the
   *  driver optimized away has no location and is left out. */
  lookupUniformArrays(decls: ReadonlyMap<string, { type: string; size: number }>): void {
    if (this.pending) {
      const snapshot = new Map([...decls].map(([name, decl]) => [name, { ...decl }]));
      this.pending.push({ kind: 'arrays', decls: snapshot });
      return;
    }
    if (!this.handle) return;
    for (const [name, { type, size }] of decls) {
      this.lookedUp.add(name);
      const base = `${name}[0]`;
      const location = this.uniforms.get(base) ?? this.host.gl.getUniformLocation(this.handle, base);
      if (location !== null) this.arrays.set(name, { type, size, location });
    }
  }

  lookupAttributes(names: readonly string[]): void {
    const unbound = names.filter((name) => !this.attributes.has(name));
    if (unbound.length === 0) return;
    if (this.pending) { this.pending.push({ kind: 'attributes', names: unbound }); return; }
    if (!this.handle) return;
    for (const name of unbound) {
      const loc = this.host.gl.getAttribLocation(this.handle, name);
      if (loc >= 0) this.attributes.set(name, loc);
    }
  }

  /** A sampler name answers exactly as `setTexture` would store a texture through it (`samplerElement`). */
  has(name: string): boolean {
    this.settle();
    const sampler = this.samplerElement(name, 0);
    if (sampler) return Number.isInteger(sampler.slot) && sampler.slot >= 0 && sampler.slot < sampler.linked;
    if (this.samplerUnits.has(samplerSlot(name).base)) return false;
    return this.location(name) !== undefined;
  }

  array(name: string): GpuUniformArray | undefined {
    this.settle();
    const base = name.replace(/\[0\]$/, '');
    if (!this.authorized(name)) return undefined;
    const wrapper = this.wrappers.get(name);
    return wrapper?.array ? { type: wrapper.type, size: wrapper.size } : this.arrays.get(base);
  }

  /** A location bound before the link answers at once; any other waits for the link. */
  attribute(name: string): number | undefined {
    if (!this.attributes.has(name)) this.settle();
    return this.attributes.get(name);
  }

  /** The location writes to `name` go to: the uniform's own, else an array's
   *  slot 0. */
  location(name: string): WebGLUniformLocation | undefined {
    this.settle();
    if (!this.authorized(name)) return undefined;
    return this.findLocation(name) ?? (name.endsWith('[0]') ? this.findLocation(name.slice(0, -3)) : undefined);
  }

  private authorized(name: string): boolean {
    return this.reflectUniforms || uniformLookedUp(name, (part) => this.lookedUp.has(part));
  }

  private findLocation(name: string): WebGLUniformLocation | undefined {
    const wrapper = this.wrappers.get(name);
    if (wrapper) return wrapper.locations.values().next().value;
    const known = this.uniforms.get(name) ?? this.arrays.get(name)?.location;
    if (known !== undefined || !this.handle || this.missingLocations.has(name)) return known;
    const loc = this.host.gl.getUniformLocation(this.handle, name);
    if (loc === null) this.missingLocations.add(name);
    else this.uniforms.set(name, loc);
    return loc ?? undefined;
  }

  private at(name: string): WebGLUniformLocation | undefined {
    const loc = this.location(name);
    if (this.samplerUnits.has(name) || (name.endsWith(']') && this.samplerUnits.has(samplerSlot(name).base))) {
      return undefined;
    }
    if (loc !== undefined) this.host.use(this);
    return loc;
  }

  set1f(name: string, x: number): void {
    const loc = this.at(name);
    if (loc !== undefined) this.host.gl.uniform1f(loc, x);
  }

  set2f(name: string, x: number, y: number): void {
    const loc = this.at(name);
    if (loc !== undefined) this.host.gl.uniform2f(loc, x, y);
  }

  set4f(name: string, x: number, y: number, z: number, w: number): void {
    const loc = this.at(name);
    if (loc !== undefined) this.host.gl.uniform4f(loc, x, y, z, w);
  }

  set1i(name: string, x: number): void {
    const loc = this.at(name);
    if (loc !== undefined) this.host.gl.uniform1i(loc, x);
  }

  set(name: string, type: GpuUniformType, data: GpuUniformData, offset?: number, count?: number): void {
    const length = uniformWriteLength(type, data.length, offset, count);
    if (length === 0) return;
    const loc = this.at(name);
    if (loc === undefined) return;
    checkUniformType(name, type, this.declaration(name), length);
    const wrapper = this.wrappers.get(name);
    if (wrapper) {
      const width = getOwn(UNIFORM_COMPONENTS, type)!;
      for (const [index, location] of wrapper.locations) {
        if (index * width < length) setUniformData(this.host.gl, location, type, data, (offset ?? 0) + index * width, width);
      }
      return;
    }
    setUniformData(this.host.gl, loc, type, data, offset, length);
  }

  uniformType(name: string): string | undefined {
    return this.declaration(name)?.type;
  }

  /** What the link reports for uniform `name`, or its array for an element (`u_a[2]`); none from a stub context. */
  private declaration(name: string): UniformDeclaration | undefined {
    this.settle();
    return this.wrappers.get(name) ?? this.declarations.get(name);
  }

  /** Every sampler the link reports gets a unit of its own, an array's as one block, so one nothing sets
   *  samples the unset texel, as on WebGPU, rather than whatever unit 0 holds. A context that reports none
   *  (a stub) has a unit handed out when a sampler is first set. */
  private readLinkedUniforms(linked: readonly WebGLActiveInfo[]): void {
    const gl = this.host.gl;
    const handle = this.handle!;
    const typeNames = glUniformTypes(gl);
    const names = this.reflectUniforms ? typeNames : undefined;
    for (const info of linked) {
      if (info.name === ID_UNIFORM) this.linkedIdUniform = true;
      const type = typeNames.get(info.type);
      if (type !== undefined) this.declarations.add(info, type);
      const sampler = info.type === gl.SAMPLER_2D;
      if (!names && !sampler && !info.name.endsWith('[0]')) continue;
      const loc = gl.getUniformLocation(handle, info.name);
      if (loc === null) continue;
      const base = info.name.replace(/\[0\]$/, '');
      if (names) {
        this.uniforms.set(info.name, loc);
      }
      if (base !== info.name) this.arrays.set(base, { type: type ?? 'unknown', size: info.size, location: loc });
      if (sampler) this.assignSamplerUnit(base, loc, info.size);
    }
  }

  private assignSamplerUnit(name: string, loc: WebGLUniformLocation, size: number): { base: number; size: number } {
    const unit = { base: this.textures.length, size };
    for (let i = 0; i < size; i++) this.textures.push(null);
    this.samplerUnits.set(name, unit);
    this.host.use(this);
    const gl = this.host.gl;
    if (size === 1) gl.uniform1i(loc, unit.base);
    else gl.uniform1iv(loc, Int32Array.from({ length: size }, (_, i) => unit.base + i));
    return unit;
  }

  /** The sampler element a write of `name` and `index` reaches, the one place `has` and `setTexture` resolve a sampler
   *  name: `undefined` where the name is no sampler this program samples or was not looked up (`uniformLookedUp`).
   *  `declared` is the sampler's size as looked up, which an index must fall inside, and `linked` the units it has;
   *  an element in between is stored nowhere. `unit` gives the sampler its units, the first time a context reporting
   *  no uniforms (a stub) needs them. */
  private samplerElement(name: string, index: number):
    { element: number | undefined; slot: number; declared: number; linked: number; unit: () => { base: number } } | undefined {
    const { base, element } = samplerSlot(name);
    const slot = element ?? index;
    if (!this.authorized(`${base}[${slot}]`)) return undefined;
    const array = this.arrays.get(base);
    const unit = this.samplerUnits.get(base);
    let loc: WebGLUniformLocation | undefined;
    if (!unit) {
      if (this.linkedUniformCount !== 0) return undefined;
      loc = this.location(base) ?? this.location(`${base}[0]`) ?? this.location(name);
      if (loc === undefined) return undefined;
    }
    const declared = array?.size ?? unit?.size ?? 1;
    return {
      element, slot, declared, linked: unit?.size ?? declared,
      unit: () => unit ?? this.assignSamplerUnit(base, loc!, declared),
    };
  }

  /** Each sampler uniform is written once, when its unit is given. */
  setTexture(name: string, texture: GpuTexture | null, index = 0): void {
    this.settle();
    const sampler = this.samplerElement(name, index);
    if (!sampler) return;
    if (sampler.element !== undefined) checkSamplerIndex(name, index, 1);
    checkSamplerIndex(name, sampler.slot, sampler.declared);
    if (sampler.slot >= sampler.linked) return;
    this.textures[sampler.unit().base + sampler.slot] = texture;
  }
}

/** The GL program behind `program`, for a test matching recorded calls. */
export function glProgramHandle(program: GpuProgram): WebGLProgram | null {
  return (program as GlProgram).handle;
}

/** Where `program` writes uniform `name`, for a test matching recorded calls. */
export function glUniformLocation(program: GpuProgram, name: string): WebGLUniformLocation | undefined {
  return (program as GlProgram).location(name);
}
