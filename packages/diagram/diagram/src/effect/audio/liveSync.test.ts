import type { AudioEngine, GraphNodeDef } from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EffectPipeline, EffectStage } from '../types';
import { customStage, fakeGraph, kinds, osc, realSetup, setup, stage, wire, type FakeGraph } from './liveRunner.fixture';
import { createLiveAudioRunner } from './liveRunner';
import { audioStageNodes, type AudioStageNode, type AudioStageNodes } from './nodes';

afterEach(() => vi.restoreAllMocks());

const HELD = 'the stage\'s factory returned a node already in the graph or given to another stage';

/** A stage of the custom type `type` with one audio input and one audio output. */
const procStage = (id: string, type: string, values: Record<string, unknown> = {}): EffectStage => ({
  id, title: id, type,
  inputs: [{ id: 'in', type: 'audio', many: true }], outputs: [{ id: 'out', type: 'audio' }],
  params: Object.entries(values).map(([pid, value]) => ({ id: pid, label: pid, value: String(value) })),
});

/** A processor node type whose factory hands every stage `shared()`'s def, or a fresh one when it gives undefined. */
const procNode = (shared: (ctx: BaseAudioContext) => GraphNodeDef | undefined, dispose = vi.fn()): AudioStageNode => ({
  settings: (params) => ({ ...params }),
  levels: [],
  build: (ctx) => shared(ctx) ?? (() => { const g = ctx.createGain(); return { inputs: { in: g }, output: g, params: {}, dispose }; })(),
});

/** A source node type whose build throws while `fails()` says so. */
const flakySource = (fails: () => boolean): AudioStageNode => ({
  settings: (params) => ({ ...params }),
  levels: [],
  build: (ctx) => {
    if (fails()) throw new Error('no device');
    return { inputs: {}, output: ctx.createGain(), params: {}, start() {}, stop() {} };
  },
});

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
    expect(runner.state.run?.stages.osc?.error).toBe(HELD);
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

  describe('settling each built def against the plan it returns', () => {
    it('refuses a def the factory already gave another stage in the same update, and wraps and disposes it once', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      let def: GraphNodeDef | undefined;
      const start = vi.fn();
      const dispose = vi.fn();
      const cached: AudioStageNode = {
        settings: () => ({}), levels: [],
        build: (ctx) => (def ??= { inputs: {}, output: ctx.createGain(), params: {}, start, stop() {}, dispose }),
      };
      const { runner, graphs } = realSetup({ stages: [stage('out', 'audio.output')], wires: [] }, { cached });
      runner.setPipeline({
        stages: [customStage('a', 'cached'), customStage('b', 'cached'), stage('out', 'audio.output')],
        wires: [wire('a', 'out'), wire('b', 'out')],
      });
      expect(graphs[0]!.has('a')).toBe(true);
      expect(graphs[0]!.has('b')).toBe(false);
      expect(runner.state.run?.stages.b?.error).toBe(HELD);
      return runner.play().then(() => {
        expect(start).toHaveBeenCalledOnce();
        runner.dispose();
        expect(dispose).toHaveBeenCalledOnce();
      });
    });

    it('disposes a shared def once when a refused batch is released', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      let def: GraphNodeDef | undefined;
      const dispose = vi.fn();
      const nodes: AudioStageNodes = { ...audioStageNodes, cached: procNode((ctx) => (def ??= { inputs: { in: ctx.createGain() }, output: ctx.createGain(), params: {}, dispose })) };
      const graphs: FakeGraph[] = [];
      const engine = { context: createFakeAudioContext(), unlock: async () => {}, graph: () => { const g = fakeGraph(); graphs.push(g); return g; } } as never as AudioEngine;
      const runner = createLiveAudioRunner({ engine, pipeline: osc(), nodes });
      graphs[0]!.failWhen = (ps) => (ps.some((p) => p.kind === 'add') ? new Error('refused') : undefined);
      runner.setPipeline({
        stages: [stage('osc', 'audio.oscillator'), procStage('a', 'cached'), procStage('b', 'cached'), stage('out', 'audio.output')],
        wires: [wire('osc', 'a'), wire('osc', 'b'), wire('a', 'out'), wire('b', 'out')],
      });
      expect(dispose).toHaveBeenCalledOnce();
    });

    it('disposes a def built for a stage pruned because its feeder failed to build, and records none of it', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const dispose = vi.fn();
      const p: EffectPipeline = {
        stages: [customStage('mic', 'flaky'), procStage('fx', 'proc'), stage('out', 'audio.output')],
        wires: [wire('mic', 'fx'), wire('fx', 'out')],
      };
      const { runner, graphs } = realSetup(p, { flaky: flakySource(() => true), proc: procNode(() => undefined, dispose) });
      expect(runner.state.run?.stages.mic?.error).toBe('no device');
      expect(graphs[0]!.has('fx')).toBe(false);
      expect(dispose).toHaveBeenCalledOnce();
      runner.dispose();
      expect(dispose).toHaveBeenCalledOnce();
    });

    it('disposes a shared def once when the stage that claimed it is pruned', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      let def: GraphNodeDef | undefined;
      const dispose = vi.fn();
      const shared = procNode((ctx) => (def ??= { inputs: { in: ctx.createGain() }, output: ctx.createGain(), params: {}, dispose }));
      const { runner, graphs } = realSetup({
        stages: [customStage('mic', 'flaky'), stage('osc', 'audio.oscillator'), procStage('a', 'shared'), procStage('b', 'shared'), stage('out', 'audio.output')],
        wires: [wire('mic', 'a'), wire('osc', 'b'), wire('a', 'out'), wire('b', 'out')],
      }, { flaky: flakySource(() => true), shared });
      expect(graphs[0]!.has('a')).toBe(false);
      expect(graphs[0]!.has('b')).toBe(false);
      expect(runner.state.run?.stages.b?.error).toBe(HELD);
      expect(dispose).toHaveBeenCalledOnce();
    });

    it('prunes a kept node whose feeder fails to build, rather than restoring it unfed', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      let held: GraphNodeDef | undefined;
      let broken = false;
      const sticky = procNode((ctx) => (held ??= { inputs: { in: ctx.createGain() }, output: ctx.createGain(), params: {} }));
      // An edit to both stages rebuilds both: `mic` fails, and `fx`'s factory hands back the def the graph holds.
      const p = (gen: number): EffectPipeline => ({
        stages: [{ ...customStage('mic', 'flaky'), params: [{ id: 'gen', label: 'gen', value: String(gen) }] }, procStage('fx', 'sticky', { gen }), stage('out', 'audio.output')],
        wires: [wire('mic', 'fx'), wire('fx', 'out')],
      });
      const { runner, graphs } = realSetup(p(1), { flaky: flakySource(() => broken), sticky });
      expect(graphs[0]!.has('fx')).toBe(true);
      broken = true;
      runner.setPipeline(p(2));
      expect(runner.state.run?.stages.mic?.error).toBe('no device');
      expect(graphs[0]!.has('mic')).toBe(false);
      expect(graphs[0]!.has('fx')).toBe(false);
    });
  });

  describe('settling each structural patch by its own outcome', () => {
    /** A source type whose def's output cannot be wired in while `foreign()` says so; its settings follow its params. */
    const oddSource = (foreign: () => boolean, onDispose: (gen: unknown) => void): AudioStageNode => ({
      settings: (params) => ({ ...params }),
      levels: [],
      build: (ctx, settings) => {
        const output = foreign()
          ? { connect: () => { throw new Error('InvalidAccessError: a node from another context'); }, disconnect() {} } as never as AudioNode
          : ctx.createGain();
        return { inputs: {}, output, params: {}, dispose: () => onDispose(settings.gen) };
      },
    });
    const oddAt = (gen: number): EffectPipeline => ({
      stages: [{ ...customStage('odd', 'odd'), params: [{ id: 'gen', label: 'gen', value: String(gen) }] }, stage('out', 'audio.output')],
      wires: [wire('odd', 'out')],
    });

    it('keeps a node whose replace the graph refuses as unattachable, marks it, and replaces it with a corrected def on the next sync', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      let foreign = false;
      const disposed: unknown[] = [];
      const { runner, graphs } = realSetup(oddAt(1), { odd: oddSource(() => foreign, (gen) => disposed.push(gen)) });
      expect(graphs[0]!.has('odd')).toBe(true);
      foreign = true;
      runner.setPipeline(oddAt(2));
      expect(graphs[0]!.has('odd')).toBe(true);
      expect(runner.state.run?.stages.odd?.error).toMatch(/another context/);
      expect(disposed).toEqual(['2']);
      foreign = false;
      runner.setPipeline(oddAt(2));
      expect(graphs[0]!.has('odd')).toBe(true);
      expect(runner.state.run?.stages.odd?.error).toBeUndefined();
      expect(disposed.sort()).toEqual(['1', '2']);
    });

    it('connects again on the next sync a connection the graph could not wire, marking the stage until then', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const unwired: EffectPipeline = { stages: [stage('osc', 'audio.oscillator'), stage('out', 'audio.output')], wires: [] };
      const { runner, graphs, ctx } = realSetup(unwired);
      const graph = graphs[0]!;
      const apply = vi.spyOn(graph, 'apply');
      const createGain = ctx.createGain;
      ctx.createGain = () => {
        ctx.createGain = createGain;
        throw new Error('no gain');
      };
      runner.setPipeline(osc());
      expect(runner.state.run?.stages.osc?.error).toBe('no gain');
      apply.mockClear();
      runner.setPipeline(osc());
      expect(apply.mock.calls.flat(2)).toContainEqual({ kind: 'connect', from: 'osc', to: { output: true } });
      expect(runner.state.run?.stages.osc?.error).toBeUndefined();
      apply.mockClear();
      runner.setPipeline(osc());
      expect(apply).not.toHaveBeenCalled();
    });

    it('counts a replace as landed when the old def\'s dispose hook throws as it leaves', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const disposed: unknown[] = [];
      const { runner, graphs } = realSetup(oddAt(1), {
        odd: oddSource(() => false, (gen) => {
          disposed.push(gen);
          if (gen === '1') throw new Error('dispose hook');
        }),
      });
      const apply = vi.spyOn(graphs[0]!, 'apply');
      runner.setPipeline(oddAt(2));
      expect(warn).toHaveBeenCalled();
      expect(disposed).toEqual(['1']);
      expect(graphs[0]!.has('odd')).toBe(true);
      expect(runner.state.run?.stages.odd?.error).toBeUndefined();
      apply.mockClear();
      runner.setPipeline(oddAt(2));
      expect(apply).not.toHaveBeenCalled();
    });
  });
});
