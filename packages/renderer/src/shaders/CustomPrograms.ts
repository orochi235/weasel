import { compileCustomProgram, MissingSourceError, settleRegisteredSource } from './compileCustomProgram';
import type { GpuDevice } from '../gpu/types';
import type { ShaderProgram } from './ShaderProgram';
import { deferredWait, type DeferredCompile } from './deferredCompile';
import { programName, type ProgramKey } from './kindPrograms';
import { programSourceOf, programSourcesVersion } from './programSources';
import { sameProgramSource, type ProgramSource } from './registerProgram';
import { warnMissingProgram } from '../warnOnce';
import type { DrawContext } from '../draw/drawContext';

/** What a frame resolves its custom programs through. */
export type FramePrograms = Required<Pick<DrawContext, 'programRegistry' | 'drawnProgramSource' | 'drawnProgramEpoch' | 'ensureProgram'>>;

interface Compiled { readonly src: ProgramSource; readonly program: ShaderProgram }

/** One renderer's compiled copies of the registered programs and the paint kinds' own. */
export class CustomPrograms {
  readonly registry = new Map<ProgramKey, ShaderProgram>();
  /** The source each compiled program was built from. */
  private readonly sources = new Map<ProgramKey, ProgramSource>();
  /** Advanced when a program drawn with is replaced or dropped, or one that failed to compile now has: each leaves
   *  retained surfaces stale. A change of registered source does too, which `retainStampFor` reads for itself. */
  epoch = 0;
  /** The source last failed to compile for each key, so that source is
   *  reported once and not compiled again every frame. */
  private readonly declined = new Map<ProgramKey, ProgramSource>();
  private sourceVersion = programSourcesVersion();
  /** A replacement in trial for each key, which the program it replaces draws in place of until the trial ends. */
  private readonly pending = new Map<ProgramKey, Compiled>();
  private readonly deferred = new Map<ProgramKey, DeferredCompile>();
  /** What the last render had for each key replaced or dropped since: the canvas still shows it. Freed as the next
   *  render takes over. */
  private readonly presented = new Map<ProgramKey, Compiled>();
  /** Programs in `registry` no render has had. */
  private readonly unseen = new Set<ShaderProgram>();
  /** Advanced when `presented` is emptied, which changes what `presentedSource` answers and no retained surface. */
  private handovers = 0;

  constructor(
    private readonly gpu: GpuDevice,
    private readonly isLost = () => gpu.isContextLost?.() ?? false,
  ) {}

  readonly drawnSource = (key: ProgramKey): ProgramSource | null => this.sources.get(key) ?? programSourceOf(key);

  private readonly presentedSource = (key: ProgramKey): ProgramSource | null => this.presented.get(key)?.src ?? this.drawnSource(key);

  /** The programs a render has from here on: those compiled now, and each it goes on to compile. Frees what only the
   *  render before it had. */
  forRender(): FramePrograms {
    this.unseen.clear();
    if (this.presented.size > 0) {
      for (const { program } of this.presented.values()) this.gpu.deleteProgram(program);
      this.presented.clear();
      this.handovers++;
    }
    return {
      ...this.current(),
      ensureProgram: (key) => {
        const program = this.ensure(key);
        if (program) this.unseen.delete(program);
        return program;
      },
    };
  }

  /** The programs compiled now, for a frame that is not the canvas's. */
  current(): FramePrograms {
    return {
      programRegistry: this.registry, drawnProgramSource: this.drawnSource, drawnProgramEpoch: this.epoch,
      ensureProgram: (key) => this.ensure(key),
    };
  }

  /** The programs the last render had, and the current one for a key it had none for. */
  lastRendered(): FramePrograms {
    const programRegistry = new Map(this.registry);
    for (const [key, { program }] of this.presented) programRegistry.set(key, program);
    return {
      programRegistry, drawnProgramSource: this.presentedSource, drawnProgramEpoch: this.epoch + this.handovers,
      ensureProgram: (key) => this.presented.get(key)?.program ?? this.ensure(key),
    };
  }

  /** Stop drawing with `key`'s `program`: kept while the canvas shows it, else deleted. */
  private retire(key: ProgramKey, program: ShaderProgram): void {
    const src = this.sources.get(key);
    if (this.unseen.delete(program) || this.presented.has(key) || !src) this.gpu.deleteProgram(program);
    else this.presented.set(key, { src, program });
  }

  /** Draw `key` with `program`, built from `src`, which no render has had yet. */
  private place(key: ProgramKey, src: ProgramSource, program: ShaderProgram): void {
    this.registry.set(key, program);
    this.sources.set(key, src);
    this.unseen.add(program);
  }

  /** Compile `key`'s source, unless the program held is already
   *  built from it. Throws when there is none, or on a compile failure. */
  register(key: ProgramKey): void {
    const src = programSourceOf(key);
    if (!src) {
      throw new Error(`WeaselRenderer.registerProgram: program ${programName(key)} not found in source registry. `
        + 'Call the module-level registerProgram() first.');
    }
    this.requireBackendSource(key, src);
    if (this.isLost()) {
      this.deferCompile(key, src);
      return;
    }
    const compiled = this.sources.get(key);
    if (compiled && this.registry.has(key) && sameProgramSource(src, compiled)) {
      this.discardPending(key);
      this.sources.set(key, src);
      return;
    }
    if (this.isPending(key, src)) return;
    this.compileAndInstall(key, src);
  }

  private deferCompile(key: ProgramKey, src: ProgramSource): void {
    if (this.gpu.language === 'wgsl') throw new Error('weasel: the WebGPU device is lost.');
    const previous = this.deferred.get(key);
    if (previous && sameProgramSource(previous.src, src)) return;
    previous?.wait?.resolve();
    this.deferred.set(key, { src });
  }

  private compileAndInstall(key: ProgramKey, src: ProgramSource): void {
    const program = this.compileLive(key, src);
    if (program) this.install(key, src, program);
    else this.deferCompile(key, src);
  }

  private compileLive(key: ProgramKey, src: ProgramSource): ShaderProgram | null {
    if (this.isLost()) return null;
    try {
      const program = compileCustomProgram(this.gpu, key, src);
      if (!this.isLost()) return program;
      this.gpu.deleteProgram(program);
      return null;
    } catch (error) {
      if (this.isLost()) return null;
      throw error;
    }
  }

  /** Resolve once the program `register` last compiled for `key` (a replacement still in trial, or the one drawing)
   *  has compiled, and a replacement has been answered for in every state its predecessor draws in, rejecting with
   *  its `ShaderCompileError` or the GPU's refusal (`GpuProgram.settled`). */
  settled(key: ProgramKey): Promise<void> {
    const deferred = this.deferred.get(key);
    if (deferred) {
      return settleRegisteredSource(key, deferred.src, () => {
        deferred.wait ??= deferredWait();
        return deferred.wait.promise;
      });
    }
    const pending = this.pending.get(key);
    if (pending) return settleRegisteredSource(key, pending.src, () => pending.program.settled());
    return this.registry.get(key)?.settled() ?? Promise.resolve();
  }

  /** Whether a replacement built from `src` is already compiling for `key`. */
  private isPending(key: ProgramKey, src: ProgramSource): boolean {
    const waiting = this.pending.get(key);
    return waiting !== undefined && sameProgramSource(src, waiting.src);
  }

  /** Draw `key` with `program` from now on; one replacing a program and not yet known to draw what that one draws
   *  waits in `pending`, the replaced one drawing until then. */
  private install(key: ProgramKey, src: ProgramSource, program: ShaderProgram): void {
    this.discardPending(key);
    const previous = this.registry.get(key);
    if (previous) {
      this.gpu.holdInTrial?.(program, previous);
      if (!program.ready()) {
        this.pending.set(key, { src, program });
        return;
      }
      this.gpu.holdInTrial?.(program, null);
      this.retire(key, previous);
    }
    if (previous || this.declined.has(key)) this.epoch++;
    this.place(key, src, program);
    this.declined.delete(key);
  }

  private discardPending(key: ProgramKey): void {
    const waiting = this.pending.get(key);
    if (!waiting) return;
    // Ends its trial, so a caller awaiting its `settled()` is answered rather than left waiting on pipelines no one makes.
    this.gpu.holdInTrial?.(waiting.program, null);
    this.gpu.deleteProgram(waiting.program);
    this.pending.delete(key);
  }

  /** Swap in each pending replacement known to draw, and decline each that failed, its predecessor still
   *  drawing. One whose source is no longer the registered one is dropped, whatever became of it. */
  private settlePending(): void {
    for (const [key, { src, program }] of [...this.pending]) {
      const current = programSourceOf(key);
      if (!current || !sameProgramSource(current, src)) {
        this.discardPending(key);
        continue;
      }
      if (!program.ready()) continue;
      this.pending.delete(key);
      try {
        program.settle();
      } catch (e) {
        this.gpu.deleteProgram(program);
        this.declined.set(key, src);
        console.error(`weasel: failed to recompile re-registered program ${programName(key)}; still drawing the previous one:`, e);
        continue;
      }
      this.install(key, src, program);
    }
  }

  private drop(key: ProgramKey): void {
    this.discardPending(key);
    const program = this.registry.get(key);
    if (program) this.retire(key, program);
    this.registry.delete(key);
    this.sources.delete(key);
    this.epoch++;
  }

  private requireBackendSource(key: ProgramKey, src: ProgramSource): void {
    if (!(this.gpu.language === 'wgsl' ? src.wgsl : src.glsl)) throw new MissingSourceError(key, this.gpu.language);
  }

  private declineMissingSource(key: ProgramKey, src: ProgramSource, error: MissingSourceError): void {
    this.drop(key);
    this.declined.set(key, src);
    console.error(error.message);
  }

  /** Recompile every program whose module-level source was re-registered
   *  since it was compiled, and drop every one whose source was released. A
   *  source that fails keeps the old program drawing. */
  refresh(): void {
    this.settlePending();
    const version = programSourcesVersion();
    if (version !== this.sourceVersion) {
      this.sourceVersion = version;
      for (const [key, source] of this.declined) {
        if (programSourceOf(key) !== source) this.declined.delete(key);
      }
    }
    for (const [key, compiled] of this.sources) {
      const src = programSourceOf(key);
      if (!src) {
        this.drop(key);
        continue;
      }
      if (src === compiled || this.declined.get(key) === src || this.isPending(key, src)) continue;
      if (sameProgramSource(src, compiled)) {
        this.discardPending(key);
        this.sources.set(key, src);
        continue;
      }
      try {
        this.requireBackendSource(key, src);
        this.compileAndInstall(key, src);
      } catch (e) {
        if (e instanceof MissingSourceError) {
          this.declineMissingSource(key, src, e);
          continue;
        }
        this.declined.set(key, src);
        console.error(`weasel: failed to recompile re-registered program ${programName(key)}; still drawing the previous one:`, e);
      }
    }
  }

  /**
   * The compiled program for `key`, compiling it on first use. Unlike
   * `register` this neither throws on a missing source nor on a compile
   * failure: a paint kind asking for a program it never registered must
   * decline the paint, not take down the frame.
   */
  ensure(key: ProgramKey): ShaderProgram | null {
    return this.registry.get(key) ?? this.compileFirst(key);
  }

  private compileFirst(key: ProgramKey): ShaderProgram | null {
    const src = programSourceOf(key);
    if (!src) {
      warnMissingProgram(typeof key === 'string' ? key : programName(key), `weasel: no program ${programName(key)} is registered, so what draws with it draws nothing; `
        + 'register its source with registerProgram() first.');
      return null;
    }
    if (this.declined.get(key) === src) return null;
    try {
      this.register(key);
    } catch (e) {
      this.declined.set(key, src);
      if (e instanceof MissingSourceError) console.error(e.message);
      else console.error(`weasel: failed to compile program ${programName(key)}:`, e);
      return null;
    }
    return this.registry.get(key) ?? null;
  }

  /** Forget every program a lost context took with it, deleting none. What each was built from is kept, for `restore`. */
  contextLost(): void {
    for (const { program } of this.pending.values()) this.gpu.holdInTrial?.(program, null);
    this.pending.clear();
    this.registry.clear();
    this.presented.clear();
    this.unseen.clear();
    this.handovers++;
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
    const keys = new Set([...this.sources.keys(), ...this.deferred.keys()]);
    for (const key of keys) {
      if (this.isLost()) break;
      this.restoreProgram(key);
    }
  }

  private restoreProgram(key: ProgramKey): void {
    const src = programSourceOf(key);
    const drawn = this.sources.get(key);
    const deferred = this.deferred.get(key);
    if (!src) {
      this.sources.delete(key);
      deferred?.wait?.resolve();
      this.deferred.delete(key);
      return;
    }
    const wait = deferred && sameProgramSource(deferred.src, src) ? deferred.wait : undefined;
    if (deferred && !wait) deferred.wait?.resolve();
    try {
      this.requireBackendSource(key, src);
      const program = this.compileLive(key, src);
      if (!program) return;
      this.place(key, src, program);
      wait?.resolve();
    } catch (error) {
      if (error instanceof MissingSourceError) {
        this.declineMissingSource(key, src, error);
      } else if (drawn && !sameProgramSource(drawn, src) && this.restoreDrawn(key, drawn)) {
        this.declined.set(key, src);
        console.error(`weasel: failed to recompile re-registered program ${programName(key)} after context restore; `
          + 'still drawing the previous one:', error);
      } else {
        if (this.isLost()) return;
        this.sources.delete(key);
        this.declined.set(key, src);
        console.error(`weasel: failed to recompile program ${programName(key)} after context restore:`, error);
      }
      wait?.reject(error);
    }
    this.deferred.delete(key);
  }

  private restoreDrawn(key: ProgramKey, drawn: ProgramSource): boolean {
    try {
      const program = this.compileLive(key, drawn);
      if (!program) return false;
      this.place(key, drawn, program);
      return true;
    } catch {
      return false;
    }
  }

  programsReady(): boolean {
    if (this.deferred.size > 0) return false;
    for (const program of this.registry.values()) {
      if (!program.ready()) return false;
    }
    for (const { program } of this.pending.values()) {
      if (!program.ready()) return false;
    }
    for (const { program } of this.presented.values()) {
      if (!program.ready()) return false;
    }
    return true;
  }

  /** Delete every compiled program. */
  dispose(): void {
    for (const deferred of this.deferred.values()) deferred.wait?.resolve();
    this.deferred.clear();
    for (const key of [...this.pending.keys()]) this.discardPending(key);
    for (const prog of this.registry.values()) this.gpu.deleteProgram(prog);
    for (const { program } of this.presented.values()) this.gpu.deleteProgram(program);
    this.presented.clear();
    this.unseen.clear();
    this.registry.clear();
    this.sources.clear();
    this.declined.clear();
  }
}
