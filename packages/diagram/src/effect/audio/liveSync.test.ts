import type { AudioEngine } from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeGraph, osc, stage, wire, type FakeGraph } from './liveRunner.fixture';
import { createLiveAudioRunner } from './liveRunner';
import { audioStageNodes, type AudioStageNodes } from './nodes';

afterEach(() => vi.restoreAllMocks());

/** A runner on fake graphs whose nodes' defs have `dispose` run `onDispose` with their stage type. */
const disposing = (onDispose: (type: string) => void) => {
  const nodes: AudioStageNodes = Object.fromEntries(Object.entries(audioStageNodes).map(([type, n]) => [type, {
    ...n,
    build: (...args: Parameters<typeof n.build>) => ({ ...n.build(...args), dispose: () => onDispose(type) }),
  }]));
  const graphs: FakeGraph[] = [];
  const engine = { context: createFakeAudioContext(), unlock: async () => {}, graph: () => { const g = fakeGraph(); graphs.push(g); return g; } } as never as AudioEngine;
  const runner = createLiveAudioRunner({ engine, pipeline: osc(), nodes });
  return { runner, graph: graphs[0]! };
};

describe('live runner sync', () => {
  it('disposes every def a refused batch built when one dispose hook throws, and still sends the writes', () => {
    const disposed: string[] = [];
    const { runner, graph } = disposing((type) => {
      disposed.push(type);
      if (type === 'audio.delay') throw new Error('dispose hook');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    graph.failWhen = (ps) => (ps.some((p) => p.kind === 'add') ? new Error('refused') : undefined);
    runner.setPipeline({
      stages: [stage('osc', 'audio.oscillator', { frequency: 220 }), stage('delay', 'audio.delay'), stage('gain', 'audio.gain'), stage('out', 'audio.output')],
      wires: [wire('osc', 'delay'), wire('delay', 'gain'), wire('gain', 'out')],
    });
    expect(disposed.sort()).toEqual(['audio.delay', 'audio.gain']);
    expect(graph.applies.at(-1)).toEqual([{ kind: 'set', id: 'osc', param: 'frequency', value: 220 }]);
  });
});
