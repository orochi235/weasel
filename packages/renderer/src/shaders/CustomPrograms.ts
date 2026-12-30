import { compileCustomProgram, MissingSourceError, settleRegisteredSource } from './compileCustomProgram';
import type { GpuDevice } from '../gpu/types';
import type { ShaderProgram } from './ShaderProgram';
import { getProgramSource, programSourceRegistry, sameProgramSource, type ProgramSource } from './registerProgram';
import { warnMissingProgram } from '../warnOnce';
import type { DrawContext } from '../draw/drawContext';

/** What a frame resolves its custom programs through. */
export type FramePrograms = Required<Pick<DrawContext, 'programRegistry' | 'drawnProgramSource' | 'drawnProgramEpoch' | 'ensureProgram'>>;

interface Compiled { readonly src: ProgramSource; readonly program: ShaderProgram }

interface DeferredCompile {
  src: ProgramSource;
  wait?: { promise: Promise<void>; resolve: () => void; reject: (error: unknown) => void };
}

function deferredWait(): NonNullable<DeferredCompile['wait']> {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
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
  private readonly pending = new Map<string, Compiled>();
  private readonly deferred = new Map<string, DeferredCompile>();
  /** What the last render had for each id replaced or dropped since: the canvas still shows it. Freed as the next
   *  render takes over. */
  private readonly presented = new Map<string, Compiled>();
  /** Programs in `registry` no render has had. */
  private readonly unseen = new Set<ShaderProgram>();
  /** Advanced when `presented` is emptied, which changes what `presentedSource` answers and no retained surface. */
  private handovers = 0;

  constructor(
    private readonly gpu: GpuDevice,
    private readonly isLost = () => gpu.isContextLost?.() ?? false,
  ) {}

  readonly drawnSource = (id: string): ProgramSource | null => this.sources.get(id) ?? getProgramSource(id);

  private readonly presentedSource = (id: string): ProgramSource | null => this.presented.get(id)?.src ?? this.drawnSource(id);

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
      ensureProgram: (id) => {
        const program = this.ensure(id);
        if (program) this.unseen.delete(program);
        return program;
      },
    };
  }

  /** The programs compiled now, for a frame that is not the canvas's. */
  current(): FramePrograms {
    return {
      programRegistry: this.registry, drawnProgramSource: this.drawnSource, drawnProgramEpoch: this.epoch,
      ensureProgram: (id) => this.ensure(id),
    };
  }

  /** The programs the last render had, and the current one for an id it had none for. */
  lastRendered(): FramePrograms {
    const programRegistry = new Map(this.registry);
    for (const [id, { program }] of this.presented) programRegistry.set(id, program);
    return {
      programRegistry, drawnProgramSource: this.presentedSource, drawnProgramEpoch: this.epoch + this.handovers,
      ensureProgram: (id) => this.presented.get(id)?.program ?? this.ensure(id),
    };
  }

  /** Stop drawing with `id`'s `program`: kept while the canvas shows it, else deleted. */
  private retire(id: string, program: ShaderProgram): void {
    const src = this.sources.get(id);
    if (this.unseen.delete(program) || this.presented.has(id) || !src) this.gpu.deleteProgram(program);
    else this.presented.set(id, { src, program });
  }

  /** Draw `id` with `program`, built from `src`, which no render has had yet. */
  private place(id: string, src: ProgramSource, program: ShaderProgram): void {
    this.registry.set(id, program);
    this.sources.set(id, src);
    this.unseen.add(program);
  }

  /** Compile `id`'s registered source, unless the program held is already
   *  built from it. Throws when there is none, or on a compile failure. */
  register(id: string): void {
    const src = getProgramSource(id);
    if (!src) {
      throw new Error(`WeaselRenderer.registerProgram: program "${id}" not found in source registry. `
        + 'Call the module-level registerProgram() first.');
    }
    if (!(this.gpu.language === 'wgsl' ? src.wgsl : src.glsl)) throw new MissingSourceError(id, this.gpu.language);
    if (this.isLost()) {
      this.deferCompile(id, src);
      return;
    }
    const compiled = this.sources.get(id);
    if (compiled && this.registry.has(id) && sameProgramSource(src, compiled)) {
      this.discardPending(id);
      this.sources.set(id, src);
      return;
    }
    if (this.isPending(id, src)) return;
    this.compileAndInstall(id, src);
  }

  private deferCompile(id: string, src: ProgramSource): void {
    if (this.gpu.language === 'wgsl') throw new Error('weasel: the WebGPU device is lost.');
    const previous = this.deferred.get(id);
    if (previous && sameProgramSource(previous.src, src)) return;
    previous?.wait?.resolve();
    this.deferred.set(id, { src });
  }

  private compileAndInstall(id: string, src: ProgramSource): void {
    const program = this.compileLive(id, src);
    if (program) this.install(id, src, program);
    else this.deferCompile(id, src);
  }

  private compileLive(id: string, src: ProgramSource): ShaderProgram | null {
    if (this.isLost()) return null;
    try {
      const program = compileCustomProgram(this.gpu, id, src);
      if (!this.isLost()) return program;
      this.gpu.deleteProgram(program);
      return null;
    } catch (error) {
      if (this.isLost()) return null;
      throw error;
    }
  }

  /** Resolve once the program `register` last compiled for `id` (a replacement still in trial, or the one drawing)
   *  has compiled, and a replacement has been answered for in every state its predecessor draws in, rejecting with
   *  its `ShaderCompileError` or the GPU's refusal (`GpuProgram.settled`). */
  settled(id: string): Promise<void> {
    const deferred = this.deferred.get(id);
    if (deferred) {
      return settleRegisteredSource(id, deferred.src, () => {
        deferred.wait ??= deferredWait();
        return deferred.wait.promise;
      });
    }
    const pending = this.pending.get(id);
    if (pending) return settleRegisteredSource(id, pending.src, () => pending.program.settled());
    return this.registry.get(id)?.settled() ?? Promise.resolve();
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
      this.retire(id, previous);
    }
    if (previous || this.declined.has(id)) this.epoch++;
    this.place(id, src, program);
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
    if (program) this.retire(id, program);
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
        this.compileAndInstall(id, src);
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
    const ids = new Set([...this.sources.keys(), ...this.deferred.keys()]);
    for (const id of ids) {
      if (this.isLost()) break;
      this.restoreProgram(id);
    }
  }

  private restoreProgram(id: string): void {
    const src = getProgramSource(id);
    const drawn = this.sources.get(id);
    const deferred = this.deferred.get(id);
    if (!src) {
      this.sources.delete(id);
      deferred?.wait?.resolve();
      this.deferred.delete(id);
      return;
    }
    const wait = deferred && sameProgramSource(deferred.src, src) ? deferred.wait : undefined;
    if (deferred && !wait) deferred.wait?.resolve();
    try {
      const program = this.compileLive(id, src);
      if (!program) return;
      this.place(id, src, program);
      wait?.resolve();
    } catch (error) {
      if (drawn && !sameProgramSource(drawn, src) && this.restoreDrawn(id, drawn)) {
        this.declined.set(id, src);
        console.error(`weasel: failed to recompile re-registered program "${id}" after context restore; `
          + 'still drawing the previous one:', error);
      } else {
        if (this.isLost()) return;
        this.sources.delete(id);
        this.declined.set(id, src);
        console.error(`weasel: failed to recompile program "${id}" after context restore:`, error);
      }
      wait?.reject(error);
    }
    this.deferred.delete(id);
  }

  private restoreDrawn(id: string, drawn: ProgramSource): boolean {
    try {
      const program = this.compileLive(id, drawn);
      if (!program) return false;
      this.place(id, drawn, program);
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
    for (const id of [...this.pending.keys()]) this.discardPending(id);
    for (const prog of this.registry.values()) this.gpu.deleteProgram(prog);
    for (const { program } of this.presented.values()) this.gpu.deleteProgram(program);
    this.presented.clear();
    this.unseen.clear();
    this.registry.clear();
    this.sources.clear();
    this.declined.clear();
  }
}
