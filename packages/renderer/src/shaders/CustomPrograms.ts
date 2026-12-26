import type { GpuDevice } from '../gpu/types';
import type { ShaderProgram } from './ShaderProgram';
import { CUSTOM_ATTRIBUTES, CUSTOM_VERT_SRC } from './customPrelude';
import { getProgramSource, programSourceRegistry, sameProgramSource, type ProgramSource } from './registerProgram';
import { wgslModuleOf } from '../gpu/webgpu/wgsl/customPrelude';
import { wgslUniformNames } from '../gpu/webgpu/wgslNames';
import { warnMissingProgram } from '../warnOnce';

/** Compile a registered program's source on `gpu`, with every uniform
 *  location and array base it may be written through. */
function compileCustomProgram(gpu: GpuDevice, id: string, src: ProgramSource): ShaderProgram {
  if (gpu.language === 'wgsl') {
    if (!src.wgsl) throw new MissingSourceError(id, 'wgsl');
    const module = wgslModuleOf(src.wgsl);
    const program = gpu.createProgram({ wgsl: module });
    program.lookupUniforms(wgslUniformNames(module));
    return program;
  }
  if (!src.glsl) throw new MissingSourceError(id, 'glsl');
  const { frag } = src.glsl;
  const vertSrc = src.glsl.vert ?? CUSTOM_VERT_SRC;
  const program = gpu.createProgram({ glsl: { vert: vertSrc, frag } }, { kitColor: true, reflectUniforms: true });
  program.lookupAttributes(CUSTOM_ATTRIBUTES);
  // Waited for here, so a source that fails is declined at registration and not at its first draw.
  program.settle();
  return program;
}

/** Thrown for a program registered without the language its renderer's
 *  backend compiles, which that renderer cannot draw. */
class MissingSourceError extends Error {
  constructor(id: string, language: 'glsl' | 'wgsl') {
    super(language === 'glsl'
      ? `weasel: program "${id}" has no GLSL source, so the WebGL renderer cannot draw it; `
        + 'register it with `glsl` as well as `wgsl`.'
      : `weasel: program "${id}" has no WGSL source, so the WebGPU renderer cannot draw it; `
        + 'register it with `wgsl` as well as `glsl`.');
  }
}

/** One renderer's compiled copies of the module-level registered programs. */
export class CustomPrograms {
  readonly registry = new Map<string, ShaderProgram>();
  /** The source each compiled program was built from. */
  private readonly sources = new Map<string, ProgramSource>();
  /** Advanced when a program drawn with is replaced or dropped, or one that failed to compile now has: each leaves
   *  retained surfaces stale. A change of registered source does too, which `retainStampFor` reads for itself. */
  epoch = 0;
  /** The source last failed to compile for each id, so that source is
   *  reported once and not compiled again every frame. */
  private readonly declined = new Map<string, ProgramSource>();
  private sourceVersion = programSourceRegistry.getVersion();
  /** A replacement in trial for each id, which the program it replaces draws in place of until the trial ends. */
  private readonly pending = new Map<string, { src: ProgramSource; program: ShaderProgram }>();

  constructor(private readonly gpu: GpuDevice) {}

  readonly drawnSource = (id: string): ProgramSource | null => this.sources.get(id) ?? getProgramSource(id);

  /** Compile `id`'s registered source, unless the program held is already
   *  built from it. Throws when there is none, or on a compile failure. */
  register(id: string): void {
    const src = getProgramSource(id);
    if (!src) {
      throw new Error(`WeaselRenderer.registerProgram: program "${id}" not found in source registry. `
        + 'Call the module-level registerProgram() first.');
    }
    const compiled = this.sources.get(id);
    if (compiled && sameProgramSource(src, compiled)) {
      this.discardPending(id);
      this.sources.set(id, src);
      return;
    }
    if (this.isPending(id, src)) return;
    this.install(id, src, compileCustomProgram(this.gpu, id, src));
  }

  /** Resolve once the program `register` last compiled for `id` (a replacement still in trial, or the one drawing)
   *  has compiled, and a replacement has been answered for in every state its predecessor draws in, rejecting with
   *  its `ShaderCompileError` or the GPU's refusal (`GpuProgram.settled`). */
  settled(id: string): Promise<void> {
    const program = this.pending.get(id)?.program ?? this.registry.get(id);
    return program ? program.settled() : Promise.resolve();
  }

  /** Whether a replacement built from `src` is already compiling for `id`. */
  private isPending(id: string, src: ProgramSource): boolean {
    const waiting = this.pending.get(id);
    return waiting !== undefined && sameProgramSource(src, waiting.src);
  }

  /** Draw `id` with `program` from now on; one replacing a program and not yet known to draw what that one draws
   *  waits in `pending`, the replaced one drawing until then. */
  private install(id: string, src: ProgramSource, program: ShaderProgram): void {
    this.discardPending(id);
    const previous = this.registry.get(id);
    if (previous) {
      this.gpu.holdInTrial?.(program, previous);
      if (!program.ready()) {
        this.pending.set(id, { src, program });
        return;
      }
      this.gpu.holdInTrial?.(program, null);
      this.gpu.deleteProgram(previous);
    }
    if (previous || this.declined.has(id)) this.epoch++;
    this.registry.set(id, program);
    this.sources.set(id, src);
    this.declined.delete(id);
  }

  private discardPending(id: string): void {
    const waiting = this.pending.get(id);
    if (!waiting) return;
    // Ends its trial, so a caller awaiting its `settled()` is answered rather than left waiting on pipelines no one makes.
    this.gpu.holdInTrial?.(waiting.program, null);
    this.gpu.deleteProgram(waiting.program);
    this.pending.delete(id);
  }

  /** Swap in each pending replacement known to draw, and decline each that failed, its predecessor still
   *  drawing. One whose source is no longer the registered one is dropped, whatever became of it. */
  private settlePending(): void {
    for (const [id, { src, program }] of [...this.pending]) {
      const current = getProgramSource(id);
      if (!current || !sameProgramSource(current, src)) {
        this.discardPending(id);
        continue;
      }
      if (!program.ready()) continue;
      this.pending.delete(id);
      try {
        program.settle();
      } catch (e) {
        this.gpu.deleteProgram(program);
        this.declined.set(id, src);
        console.error(`weasel: failed to recompile re-registered program "${id}"; still drawing the previous one:`, e);
        continue;
      }
      this.install(id, src, program);
    }
  }

  private drop(id: string): void {
    this.discardPending(id);
    const program = this.registry.get(id);
    if (program) this.gpu.deleteProgram(program);
    this.registry.delete(id);
    this.sources.delete(id);
    this.epoch++;
  }

  /** Recompile every program whose module-level source was re-registered
   *  since it was compiled, and drop every one whose source was released. A
   *  source that fails keeps the old program drawing. */
  refresh(): void {
    this.settlePending();
    const version = programSourceRegistry.getVersion();
    if (version !== this.sourceVersion) {
      this.sourceVersion = version;
      for (const [id, source] of this.declined) {
        if (getProgramSource(id) !== source) this.declined.delete(id);
      }
    }
    for (const [id, compiled] of this.sources) {
      const src = getProgramSource(id);
      if (!src) {
        this.drop(id);
        continue;
      }
      if (src === compiled || this.declined.get(id) === src || this.isPending(id, src)) continue;
      if (sameProgramSource(src, compiled)) {
        this.discardPending(id);
        this.sources.set(id, src);
        continue;
      }
      try {
        this.install(id, src, compileCustomProgram(this.gpu, id, src));
      } catch (e) {
        this.declined.set(id, src);
        console.error(`weasel: failed to recompile re-registered program "${id}"; still drawing the previous one:`, e);
      }
    }
  }

  /**
   * The compiled program for `id`, compiling it on first use. Unlike
   * `register` this neither throws on a missing source nor on a compile
   * failure: a paint kind asking for a program it never registered must
   * decline the paint, not take down the frame.
   */
  ensure(id: string): ShaderProgram | null {
    return this.registry.get(id) ?? this.compileFirst(id);
  }

  private compileFirst(id: string): ShaderProgram | null {
    const src = getProgramSource(id);
    if (!src) {
      warnMissingProgram(id, `weasel: no program "${id}" is registered, so what draws with it draws nothing; `
        + 'register its source with registerProgram() first.');
      return null;
    }
    if (this.declined.get(id) === src) return null;
    try {
      this.register(id);
    } catch (e) {
      this.declined.set(id, src);
      if (e instanceof MissingSourceError) console.error(e.message);
      else console.error(`weasel: failed to compile program "${id}":`, e);
      return null;
    }
    return this.registry.get(id) ?? null;
  }

  /** Forget every program a lost context took with it, deleting none. What each was built from is kept, for `restore`. */
  contextLost(): void {
    for (const { program } of this.pending.values()) this.gpu.holdInTrial?.(program, null);
    this.pending.clear();
    this.registry.clear();
  }

  /** Compile every program again on a restored context. A re-registered source
   *  that fails falls back to the one the program was drawing with, as it did
   *  before the loss. One with neither is dropped, not left holding the lost
   *  context's program; and a compile that failed before the loss is tried
   *  again, as the loss may be why it failed. */
  restore(): void {
    this.epoch++;
    this.contextLost();
    this.declined.clear();
    for (const [id, drawn] of [...this.sources]) {
      const src = getProgramSource(id);
      try {
        if (!src) throw new Error('its source is no longer registered');
        this.registry.set(id, compileCustomProgram(this.gpu, id, src));
        this.sources.set(id, src);
      } catch (e) {
        if (src && drawn !== src && this.restoreDrawn(id, drawn)) {
          this.declined.set(id, src);
          console.error(`weasel: failed to recompile re-registered program "${id}" after context restore; `
            + 'still drawing the previous one:', e);
          continue;
        }
        this.sources.delete(id);
        if (src) this.declined.set(id, src);
        console.error(`weasel: failed to recompile program "${id}" after context restore:`, e);
      }
    }
  }

  private restoreDrawn(id: string, drawn: ProgramSource): boolean {
    try {
      this.registry.set(id, compileCustomProgram(this.gpu, id, drawn));
      return true;
    } catch {
      return false;
    }
  }

  programsReady(): boolean {
    for (const program of this.registry.values()) {
      if (!program.ready()) return false;
    }
    for (const { program } of this.pending.values()) {
      if (!program.ready()) return false;
    }
    return true;
  }

  /** Delete every compiled program. */
  dispose(): void {
    for (const id of [...this.pending.keys()]) this.discardPending(id);
    for (const prog of this.registry.values()) this.gpu.deleteProgram(prog);
    this.registry.clear();
    this.sources.clear();
    this.declined.clear();
  }
}
