/** Fakes shared by the live audio runner's tests: stages, pipelines, and a graph that records what it is sent. Test-only. */
import { createAudioGraph, type AudioEngine, type AudioGraph, type GraphPatch } from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { getOwn } from '@weasel-js/registry';
import { vi } from 'vitest';
import type { EffectPipeline, EffectStage, EffectWire } from '../types';
import { createLiveAudioRunner } from './liveRunner';
import { audioStageNodes, type AudioStageNode } from './nodes';
import { AUDIO_STAGE_TYPES } from './stageTypes';

export const stage = (id: string, type: string, values: Record<string, unknown> = {}): EffectStage => {
  const t = AUDIO_STAGE_TYPES.find((x) => x.type === type)!;
  const params = (t.params ?? []).map((p) => (p.id !== undefined && Object.hasOwn(values, p.id) ? { ...p, control: { ...p.control!, value: getOwn(values, p.id) } } : p));
  return { id, title: id, type, inputs: t.inputs, outputs: t.outputs, params: params as never };
};
export const wire = (from: string, to: string): EffectWire => ({ from: { stage: from, port: 'out' }, to: { stage: to, port: 'in' } });
export const osc = (frequency = 440): EffectPipeline => ({
  stages: [stage('osc', 'audio.oscillator', { frequency }), stage('out', 'audio.output')],
  wires: [wire('osc', 'out')],
});

export interface FakeGraph extends AudioGraph {
  /** What each edit sent: a structural batch, which the runner applies a patch at a time after one `check`, as one
   *  entry, and each write as its own. */
  applies: GraphPatch[][];
  calls: string[];
  failWhen: ((patches: readonly GraphPatch[]) => unknown) | undefined;
  /** `failWhen` is a start that fails after the patches land, which `check` passes, not a refused batch. */
  landOnFail: boolean;
}
export const fakeGraph = (): FakeGraph => {
  const g = {
    applies: [] as GraphPatch[][],
    calls: [] as string[],
    failWhen: undefined as FakeGraph['failWhen'],
    landOnFail: false,
    live: new Set<string>(),
    batch: undefined as GraphPatch[] | undefined,
    check(patches: readonly GraphPatch[]) {
      const err = g.landOnFail ? undefined : g.failWhen?.(patches);
      if (err !== undefined) throw err;
      g.batch = [];
      g.applies.push(g.batch);
    },
    apply(patches: readonly GraphPatch[]) {
      if (g.batch !== undefined && patches.every((p) => p.kind !== 'set')) g.batch.push(...patches);
      else {
        g.batch = undefined;
        g.applies.push([...patches]);
      }
      const err = g.failWhen?.(patches);
      if (err === undefined || g.landOnFail) {
        for (const p of patches) {
          if (p.kind === 'add') g.live.add(p.id);
          if (p.kind === 'remove') g.live.delete(p.id);
        }
      }
      if (err !== undefined) throw err;
    },
    has: (id: string) => g.live.has(id),
    start: () => { g.calls.push('start'); },
    stop: () => { g.calls.push('stop'); },
    dispose: () => { g.calls.push('dispose'); },
  };
  return g as never;
};

export const setup = (pipeline: EffectPipeline = osc()) => {
  const ctx = createFakeAudioContext();
  const graphs: FakeGraph[] = [];
  const order: string[] = [];
  const engine = {
    context: ctx,
    unlock: vi.fn(async () => { order.push('unlock'); }),
    graph: vi.fn(() => { const g = fakeGraph(); graphs.push(g); return g; }),
  } as never as AudioEngine;
  const runner = createLiveAudioRunner({ engine, pipeline });
  const buffer = () => ctx.createBuffer(1, 8, 8000) as never as AudioBuffer;
  return { runner, engine, graphs, graph: graphs[0]!, buffer, order };
};
export const withGain = (frequency: number): EffectPipeline => ({
  stages: [stage('osc', 'audio.oscillator', { frequency }), stage('gain', 'audio.gain'), stage('out', 'audio.output')],
  wires: [wire('osc', 'gain'), wire('gain', 'out')],
});
export const kinds = (patches: GraphPatch[]) => patches.map((p) => `${p.kind} ${'id' in p ? p.id : p.from}`);

/** A runner on real graphs over a fake, suspended context, so edits land at once; `nodes` go beside the shipped ones. */
export const realSetup = (pipeline: EffectPipeline, nodes: Record<string, AudioStageNode> = {}) => {
  const ctx = createFakeAudioContext();
  const graphs: AudioGraph[] = [];
  const engine = {
    context: ctx,
    unlock: vi.fn(async () => {}),
    graph: vi.fn(() => {
      const g = createAudioGraph(ctx as never as BaseAudioContext, ctx.destination as never as AudioNode);
      graphs.push(g);
      return g;
    }),
  } as never as AudioEngine;
  const runner = createLiveAudioRunner({ engine, pipeline, nodes: { ...audioStageNodes, ...nodes } });
  return { runner, ctx, graphs, engine };
};

/** A source stage type whose node's `start` runs `start`, so a test can make it throw; `built` counts its builds. */
export const customSource = (start: () => void) => {
  const built: unknown[] = [];
  const node: AudioStageNode = {
    settings: (params) => ({ ...params }),
    levels: [],
    build: (ctx, settings) => {
      built.push(settings);
      return { inputs: {}, output: ctx.createGain(), params: {}, start, stop() {} };
    },
  };
  return { node, built };
};

/** A stage of the custom type `type` with one audio output. */
export const customStage = (id: string, type: string): EffectStage =>
  ({ id, title: id, type, outputs: [{ id: 'out', type: 'audio' }] });
