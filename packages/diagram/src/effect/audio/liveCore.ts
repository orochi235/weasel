/** What a live audio runner's methods share: its graph and plan, the run it published, and how it syncs and publishes. */
import type { AudioEngine } from '@weasel-js/audio';
import { createEmitter, createLatest, getOwn, type Emitter, type Latest } from '@weasel-js/registry';
import { shownPorts, uniqueStages, type PreviewSize } from '../draw';
import type { EffectPipeline, EffectRun } from '../types';
import { audioStageNodes, type AudioSources, type AudioStageNodes } from './nodes';
import { createLivePreviews, sameShown, type LivePreviews } from './livePreviews';
import { syncGraph, type GraphBook } from './liveSync';
import { withBuiltCapacities } from './patches';
import { EMPTY_PLAN, livePlan, type LivePlan, type PlanNode } from './plan';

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

export interface LiveCore {
  readonly engine: AudioEngine;
  readonly bus: string | undefined;
  pipeline: EffectPipeline;
  sources: AudioSources;
  /** The graph, the ports of its nodes, and the stages a landed edit left broken. */
  readonly book: GraphBook;
  plan: LivePlan;
  errors: Readonly<Record<string, string>>;
  state: LiveAudioRunnerState;
  disposed: boolean;
  /** Taken by every play and dropped by pause and reset, so a play whose unlock a later one overtook starts nothing. */
  readonly transport: Latest;
  /** Replaced by an empty one on dispose, which drops every subscriber. */
  listeners: Emitter;
  readonly previews: LivePreviews;
  /** The port each stage's preview goes under: the first its look shows. */
  previewPort(id: string): string | undefined;
  /** Publishes `next` over the state, notifying subscribers when it changed. */
  set(next: Partial<LiveAudioRunnerState>): void;
  /** Brings the graph from `from` to the plan `pipeline` and `sources` now give, carrying the previews shown
   *  unless `fresh`, as after a reset, when the graph they were drawn from is gone. Publishes the run it makes
   *  together with `playing`, when given, in one notification. */
  sync(from: LivePlan, opts?: { fresh?: boolean; playing?: boolean }): void;
}

/** The core of a runner over `opts.pipeline`, holding a fresh graph on `opts.engine` synced to it. */
export function createLiveCore(opts: LiveAudioRunnerOptions): LiveCore {
  const { engine } = opts;
  const nodes = opts.nodes ?? audioStageNodes;
  const previews = createLivePreviews();
  if (opts.previewSize !== undefined) previews.setSize(opts.previewSize);
  let previewPorts = new Map<string, string>();
  const book: GraphBook = {
    graph: engine.graph(opts.bus), ports: new Map(), broken: new Map(), startFailed: new Set(), starts: new Map(), hooks: new Set(), owned: new WeakSet(),
  };

  const core: LiveCore = {
    engine,
    bus: opts.bus,
    pipeline: opts.pipeline,
    sources: opts.sources ?? {},
    book,
    plan: EMPTY_PLAN,
    errors: {},
    state: { run: { stages: {} }, playing: false },
    disposed: false,
    transport: createLatest(),
    listeners: createEmitter(),
    previews,
    previewPort: (id) => previewPorts.get(id),
    set(next) {
      const { state } = core;
      const merged = { ...state, ...next };
      if (merged.run === state.run && merged.playing === state.playing) return;
      if (merged.run !== state.run && merged.run !== undefined) previews.track(merged.run);
      core.state = merged;
      core.listeners.emit();
    },
    sync(from, { fresh = false, playing } = {}) {
      const planned = withBuiltCapacities(from, livePlan(core.pipeline, nodes, core.sources), nodes);
      previewPorts = new Map(uniqueStages(core.pipeline).flatMap((st) => {
        const port = shownPorts(st)[0]?.id;
        return port === undefined ? [] : [[st.id, port] as const];
      }));
      const build = (n: PlanNode) => getOwn(nodes, n.type)!.build(engine.context, n.settings, n.levels);
      const synced = syncGraph(book, from, planned, build);
      core.plan = synced.plan;
      previews.follow(book.graph, synced.removed, Object.keys(core.plan.nodes));
      core.errors = synced.errors;
      const run = previews.carry(synced.errors, fresh ? undefined : core.state.run, core.previewPort);
      core.set({ ...(sameShown(run, core.state.run) ? {} : { run }), ...(playing === undefined ? {} : { playing }) });
    },
  };
  core.sync(EMPTY_PLAN);
  return core;
}
