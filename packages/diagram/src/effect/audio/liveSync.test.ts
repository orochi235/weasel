import type { AudioEngine, GraphNodeDef } from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeGraph, kinds, osc, realSetup, setup, stage, wire, type FakeGraph } from './liveRunner.fixture';
import { createLiveAudioRunner } from './liveRunner';
import { audioStageNodes, type AudioStageNode, type AudioStageNodes } from './nodes';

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

  it('keeps the live node, and marks its stage, when a factory hands back the def the graph holds', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const shipped = audioStageNodes['audio.oscillator']!;
    let held: GraphNodeDef | undefined;
    const dispose = vi.fn();
    const sticky: AudioStageNode = { ...shipped, build: (...args) => (held ??= { ...shipped.build(...args), dispose }) };
    const tone = (wave: string) => ({ stages: [stage('osc', 'audio.oscillator', { wave }), stage('out', 'audio.output')], wires: [wire('osc', 'out')] });
    const { runner, graphs } = realSetup(tone('sine'), { 'audio.oscillator': sticky });
    runner.setPipeline(tone('square'));
    expect(dispose).not.toHaveBeenCalled();
    expect(graphs[0]!.has('osc')).toBe(true);
    expect(runner.state.run?.stages.osc?.error).toBe('the stage\'s factory returned a node already in the graph');
  });

  it('leaves no phantom node when wiring a new node in throws, and adds a corrected one on the next sync', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let foreign = true;
    const disposed = vi.fn();
    const odd: AudioStageNode = {
      settings: () => ({}),
      levels: [],
      build: (ctx) => {
        const output = foreign
          ? { connect: () => { throw new Error('InvalidAccessError: a node from another context'); }, disconnect() {} } as never as AudioNode
          : ctx.createGain();
        return { inputs: {}, output, params: {}, dispose: disposed };
      },
    };
    const p = { stages: [{ id: 'odd', title: 'odd', type: 'odd', outputs: [{ id: 'out', type: 'audio' }] }, stage('out', 'audio.output')], wires: [wire('odd', 'out')] };
    const { runner, graphs } = realSetup(p, { odd });
    expect(warn).toHaveBeenCalled();
    expect(graphs[0]!.has('odd')).toBe(false);
    expect(runner.state.run?.stages.odd?.error).toMatch(/another context/);
    expect(disposed).toHaveBeenCalledOnce();
    expect(() => runner.setPreviews('scope')).not.toThrow();
    foreign = false;
    runner.setPipeline(p);
    expect(graphs[0]!.has('odd')).toBe(true);
    expect(runner.state.run?.stages.odd?.error).toBeUndefined();
  });

  it('leaves out what only a stage whose build fails feeds, as planning does', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { runner, graphs } = realSetup({
      stages: [stage('osc', 'audio.oscillator'), stage('verb', 'audio.reverb', { seconds: 0 }), stage('delay', 'audio.delay'), stage('out', 'audio.output')],
      wires: [wire('osc', 'verb'), wire('verb', 'delay'), wire('delay', 'out')],
    });
    expect(runner.state.run?.stages.verb?.error).toBeDefined();
    expect(graphs[0]!.has('delay')).toBe(false);
    expect(runner.state.run?.stages.delay?.error).toBeUndefined();
  });

  it('writes a lower delay time to a delay built for a longer one, and rebuilds only past what it was built for', () => {
    const delayed = (time: number) => ({
      stages: [stage('osc', 'audio.oscillator'), stage('delay', 'audio.delay', { time }), stage('out', 'audio.output')],
      wires: [wire('osc', 'delay'), wire('delay', 'out')],
    });
    const { runner, graph } = setup(delayed(2500));
    runner.setPipeline(delayed(2400));
    expect(graph.applies.at(-1)).toEqual([{ kind: 'set', id: 'delay', param: 'time', value: 2400 }]);
    runner.setPipeline(delayed(2450));
    expect(graph.applies.at(-1)).toEqual([{ kind: 'set', id: 'delay', param: 'time', value: 2450 }]);
    runner.setPipeline(delayed(300));
    expect(graph.applies.at(-1)).toEqual([{ kind: 'set', id: 'delay', param: 'time', value: 300 }]);
    runner.setPipeline(delayed(2600));
    expect(kinds(graph.applies.at(-1)!)).toEqual(['replace delay']);
  });
});
