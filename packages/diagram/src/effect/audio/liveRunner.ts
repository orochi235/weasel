import type { AudioEngine, AudioGraph } from '@weasel-js/audio';
import { createEmitter, createLatest, getOwn } from '@weasel-js/registry';
import { shownPorts, uniqueStages, type PreviewSize } from '../draw';
import type { EffectPipeline, EffectRun } from '../types';
import { audioStageNodes, type AudioSources, type AudioStageNodes } from './nodes';
import { createLivePreviews, errorsRun } from './livePreviews';
import { sameErrors, startGraph, syncGraph } from './liveSync';
import { EMPTY_PLAN, livePlan, type LivePlan, type PlanNode } from './plan';
import type { AudioPreview } from './scope';

/** What a live runner last published: its run, and whether it plays. */
export interface LiveAudioRunnerState { run: EffectRun | undefined; playing: boolean }

/** What a live runner plays, and through which engine. */
export interface LiveAudioRunnerOptions {
  engine: AudioEngine;
  pipeline: EffectPipeline;
  nodes?: AudioStageNodes;
  sources?: AudioSources;
  /** The engine bus the graph plays through. */
  bus?: string;
  /** The size previews are drawn at: `RunRowOptions.previewSize`. Default `PREVIEW_SIZE`. */
  previewSize?: PreviewSize;
}

/** Plays an audio pipeline through a patchable graph, editing the graph as the pipeline changes. */
export interface LiveAudioRunner {
  readonly state: LiveAudioRunnerState;
  /** The graph follows `pipeline` while it plays, or while it does not. */
  setPipeline(pipeline: EffectPipeline): void;
  /** A new buffer replaces each file node. */
  setSources(sources: AudioSources): void;
  /** Unlocks the engine, then starts the graph, unless a `pause`, `reset` or later `play` came first. */
  play(): Promise<void>;
  pause(): void;
  /** Which stages draw into the preview of their first shown port: a scope, a spectrum, or none. Takes effect on the next `frame`. */
  setPreviews(mode: AudioPreview): void;
  /** The size previews are drawn at from the next `frame`. */
  setPreviewSize(size: PreviewSize): void;
  /** Publishes a run with each tapped stage's preview drawn from its tap's current window. */
  frame(): void;
  /** Call after the render that shows `run`: the bitmaps of earlier runs are closed. */
  drawn(run: EffectRun | undefined): void;
  /** A fresh graph holding the current plan, not playing: files start again from 0. */
  reset(): void;
  subscribe(listener: () => void): () => void;
  /** Disposes the graph; the runner does nothing after but `drawn`, which closes the bitmaps of the run it
   *  last published once a render no longer shows it. The engine is the caller's. */
  dispose(): void;
}

/** A runner over `opts.pipeline` holding a fresh graph on `opts.engine`, not playing. */
export function createLiveAudioRunner(opts: LiveAudioRunnerOptions): LiveAudioRunner {
  const { engine, bus } = opts;
  const nodes = opts.nodes ?? audioStageNodes;
  let pipeline = opts.pipeline;
  let sources: AudioSources = opts.sources ?? {};
  let graph: AudioGraph = engine.graph(bus);
  let plan: LivePlan = EMPTY_PLAN;
  let errors: Readonly<Record<string, string>> = {};
  let state: LiveAudioRunnerState = { run: { stages: {} }, playing: false };
  let disposed = false;
  /** Taken by every play and dropped by pause and reset, so a play whose unlock a later one overtook starts nothing. */
  const transport = createLatest();
  const listeners = createEmitter();
  const previews = createLivePreviews();
  if (opts.previewSize !== undefined) previews.setSize(opts.previewSize);
  /** The port each stage's preview goes under: the first its look shows. */
  let previewPorts = new Map<string, string>();

  const set = (next: Partial<LiveAudioRunnerState>) => {
    const merged = { ...state, ...next };
    if (merged.run === state.run && merged.playing === state.playing) return;
    if (merged.run !== state.run && merged.run !== undefined) previews.track(merged.run);
    state = merged;
    listeners.emit();
  };
  const publishErrors = (next: Readonly<Record<string, string>>) => {
    if (sameErrors(errors, next)) return;
    errors = next;
    set({ run: previews.carry(next, state.run) });
  };

  /** The input ports of each node in the graph, from the def it was built with. */
  const ports = new Map<string, ReadonlySet<string>>();
  /** Stages a landed structural edit left broken, by message, until a later one naming them lands. */
  const broken = new Map<string, string>();
  /** Stages in `broken` because their source failed to start, until the next play or reset. */
  const startFailed = new Set<string>();

  /** Brings the graph from `from` to the plan `pipeline` and `sources` now give. */
  const sync = (from: LivePlan) => {
    const planned = livePlan(pipeline, nodes, sources);
    previewPorts = new Map(uniqueStages(pipeline).flatMap((st) => {
      const port = shownPorts(st)[0]?.id;
      return port === undefined ? [] : [[st.id, port] as const];
    }));
    const build = (n: PlanNode) => getOwn(nodes, n.type)!.build(engine.context, n.settings, n.levels);
    const synced = syncGraph({ graph, ports, broken }, from, planned, build);
    plan = synced.plan;
    previews.follow(graph, synced.removed, Object.keys(plan.nodes));
    publishErrors(synced.errors);
  };

  sync(EMPTY_PLAN);

  return {
    get state() { return state; },
    setPipeline(next) {
      if (disposed) return;
      pipeline = next;
      sync(plan);
    },
    setSources(next) {
      if (disposed) return;
      sources = next;
      sync(plan);
    },
    async play() {
      if (disposed) return;
      const newest = transport.take();
      await engine.unlock();
      if (disposed || !newest()) return;
      const stale = startFailed.size > 0;
      for (const id of startFailed) broken.delete(id);
      startFailed.clear();
      const failure = startGraph(graph, Object.keys(plan.nodes), broken, startFailed);
      if (stale || startFailed.size > 0) sync(plan);
      set({ playing: true });
      if (failure !== undefined) throw failure;
    },
    pause() {
      if (disposed) return;
      transport.drop();
      graph.stop();
      set({ playing: false });
    },
    setPreviews(mode) {
      if (disposed) return;
      previews.setMode(mode, graph, Object.keys(plan.nodes));
      if (mode === 'off') set({ run: errorsRun(errors) });
    },
    setPreviewSize(size) {
      if (disposed) return;
      previews.setSize(size);
    },
    frame() {
      if (disposed) return;
      const run = previews.draw(errors, (id) => previewPorts.get(id));
      if (run !== undefined) set({ run });
    },
    drawn: previews.drawn,
    reset() {
      if (disposed) return;
      transport.drop();
      graph.dispose();
      graph = engine.graph(bus);
      broken.clear();
      startFailed.clear();
      previews.restart();
      sync(EMPTY_PLAN);
      set({ playing: false });
    },
    subscribe: listeners.subscribe,
    dispose() {
      if (disposed) return;
      disposed = true;
      previews.dispose();
      graph.dispose();
    },
  };
}
