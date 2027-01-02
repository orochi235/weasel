import { createEmitter } from '@weasel-js/registry';
import type { PreviewSize } from '../draw';
import type { EffectPipeline, EffectRun } from '../types';
import type { AudioSources } from './nodes';
import { createLiveCore, type LiveAudioRunnerOptions, type LiveAudioRunnerState } from './liveCore';
import { errorsRun } from './livePreviews';
import { pause, play, reset } from './liveTransport';
import type { AudioPreview } from './scope';

export type { LiveAudioRunnerOptions, LiveAudioRunnerState } from './liveCore';

/** Plays an audio pipeline through a patchable graph, editing the graph as the pipeline changes. */
export interface LiveAudioRunner {
  readonly state: LiveAudioRunnerState;
  /** The graph follows `pipeline` while it plays, or while it does not. */
  setPipeline(pipeline: EffectPipeline): void;
  /** A new buffer replaces each file node. */
  setSources(sources: AudioSources): void;
  /** Takes whichever of a new pipeline and new sources are given, and brings the graph to both in one edit, so
   *  a stage added with a new buffer is built once, with that buffer. */
  update(next: { pipeline?: EffectPipeline; sources?: AudioSources }): void;
  /** Unlocks the engine, then starts the graph, unless a `pause`, `reset` or later `play` came first. */
  play(): Promise<void>;
  pause(): void;
  /** Which stages draw into the preview of their first shown port: a scope, a spectrum, or none. Takes effect on the next `frame`. */
  setPreviews(mode: AudioPreview): void;
  /** The size previews are drawn at from the next `frame`. */
  setPreviewSize(size: PreviewSize): void;
  /** Publishes a run with each tapped stage's preview drawn from its tap's current window. */
  frame(): void;
  /** Call after the render that shows `run`: the bitmaps of earlier runs are closed. Call with undefined once no
   *  render shows the runner, as when its consumer detaches. */
  drawn(run: EffectRun | undefined): void;
  /** A fresh graph holding the current plan, not playing: files start again from 0. */
  reset(): void;
  /** Calls `listener` on each change it publishes; on a disposed runner, registers nothing. */
  subscribe(listener: () => void): () => void;
  /** Disposes the graph, publishes `playing: false` if it played, and drops every subscriber, even when a dispose
   *  hook throws, whose error is thrown after. The runner does nothing after but `drawn`, which closes the bitmaps
   *  a render may still show once none does; `state` keeps its last run. The engine is the caller's. */
  dispose(): void;
}

/** A runner over `opts.pipeline` holding a fresh graph on `opts.engine`, not playing. */
export function createLiveAudioRunner(opts: LiveAudioRunnerOptions): LiveAudioRunner {
  const core = createLiveCore(opts);
  const { previews, book } = core;

  const runner: LiveAudioRunner = {
    get state() { return core.state; },
    setPipeline: (pipeline) => runner.update({ pipeline }),
    setSources: (sources) => runner.update({ sources }),
    update({ pipeline, sources }) {
      if (core.disposed) return;
      if (pipeline !== undefined) core.pipeline = pipeline;
      if (sources !== undefined) core.sources = sources;
      core.sync(core.plan);
    },
    play: () => play(core),
    pause: () => pause(core),
    setPreviews(mode) {
      if (core.disposed) return;
      previews.setMode(mode, book.graph, Object.keys(core.plan.nodes));
      if (mode === 'off') core.set({ run: errorsRun(core.errors) });
    },
    setPreviewSize(size) {
      if (core.disposed) return;
      previews.setSize(size);
    },
    frame() {
      if (core.disposed) return;
      const run = previews.draw(core.errors, core.previewPort);
      if (run !== undefined) core.set({ run });
    },
    drawn: previews.drawn,
    reset: () => reset(core),
    subscribe: (listener) => (core.disposed ? () => {} : core.listeners.subscribe(listener)),
    dispose() {
      if (core.disposed) return;
      core.disposed = true;
      try {
        previews.dispose();
        book.graph.dispose();
      } finally {
        core.set({ playing: false });
        core.listeners = createEmitter();
      }
    },
  };
  return runner;
}
