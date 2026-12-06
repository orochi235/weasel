/** Fakes shared by the live audio runner's tests: stages, pipelines, and a graph that records what it is sent. Test-only. */
import type { AudioEngine, AudioGraph, GraphPatch } from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { getOwn } from '@weasel-js/registry';
import { vi } from 'vitest';
import type { EffectPipeline, EffectStage, EffectWire } from '../types';
import { createLiveAudioRunner } from './liveRunner';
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
    check(patches: readonly GraphPatch[]) {
      const err = g.landOnFail ? undefined : g.failWhen?.(patches);
      if (err !== undefined) throw err;
    },
    apply(patches: readonly GraphPatch[]) {
      g.applies.push([...patches]);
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
