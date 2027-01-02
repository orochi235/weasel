import type { AnalyserTap, AudioEngine, AudioGraph, GraphPatch } from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { describe, expect, it, vi } from 'vitest';
import type { EffectPipeline, EffectStage } from '../types';
import { createLiveAudioRunner, type LiveAudioRunnerOptions } from './liveRunner';
import { audioStageNodes } from './nodes';
import { AUDIO_STAGE_TYPES } from './stageTypes';

vi.mock('./scope', () => ({
  drawScope: (_tap: unknown, size: unknown) => ({ close: vi.fn(), kind: 'scope', size }),
  drawSpectrum: (_tap: unknown, size: unknown) => ({ close: vi.fn(), kind: 'spectrum', size }),
}));

const stage = (id: string, type: string): EffectStage => {
  const t = AUDIO_STAGE_TYPES.find((x) => x.type === type)!;
  return { id, title: id, type, inputs: t.inputs, outputs: t.outputs, params: t.params as never };
};
const pipeline = (...ids: string[]): EffectPipeline => ({
  stages: [...ids.map((id) => stage(id, 'audio.oscillator')), stage('out', 'audio.output')],
  wires: ids.map((id) => ({ from: { stage: id, port: 'out' }, to: { stage: 'out', port: 'in' } })),
});

/** A graph that knows which ids are live, so a tap on a removed node throws as the real one does. */
function fakeGraph() {
  const live = new Set<string>();
  const taps: { id: string; dispose: ReturnType<typeof vi.fn> }[] = [];
  const g = {
    taps,
    check() {},
    apply(patches: readonly GraphPatch[]) {
      for (const p of patches) {
        if (p.kind === 'add') live.add(p.id);
        if (p.kind === 'remove') live.delete(p.id);
      }
    },
    tap: vi.fn((id: string) => {
      if (!live.has(id)) throw new Error(`no node "${id}"`);
      const t = { id, dispose: vi.fn() };
      taps.push(t);
      return t as never as AnalyserTap;
    }),
    start: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
  };
  return g as typeof g & AudioGraph;
}

const setup = (p: EffectPipeline = pipeline('a'), opts: Partial<LiveAudioRunnerOptions> = {}) => {
  const graphs: ReturnType<typeof fakeGraph>[] = [];
  const engine = {
    context: createFakeAudioContext(),
    unlock: async () => {},
    graph: () => { const g = fakeGraph(); graphs.push(g); return g; },
  } as never as AudioEngine;
  const runner = createLiveAudioRunner({ engine, pipeline: p, ...opts });
  return { runner, graphs, graph: graphs[0]! };
};

describe('live runner previews', () => {
  it('taps nothing until previews are on, then every planned node and each one added later', () => {
    const { runner, graph } = setup();
    expect(graph.tap).not.toHaveBeenCalled();
    runner.setPreviews('scope');
    expect(graph.taps.map((t) => t.id)).toEqual(['a']);
    runner.setPipeline(pipeline('a', 'b'));
    expect(graph.taps.map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('taps a node again once it is removed and added back, and when its type changes', () => {
    const { runner, graph } = setup(pipeline('a', 'b'));
    runner.setPreviews('scope');
    runner.setPipeline(pipeline('a'));
    runner.setPipeline(pipeline('a', 'b'));
    expect(graph.taps.map((t) => t.id)).toEqual(['a', 'b', 'b']);
    const both = pipeline('a', 'b');
    runner.setPipeline({ ...both, stages: [both.stages[0]!, stage('b', 'audio.noise'), both.stages[2]!] });
    expect(graph.taps.map((t) => t.id)).toEqual(['a', 'b', 'b', 'b']);
  });

  it('disposes every tap when previews go off, and frames draw nothing', () => {
    const { runner, graph } = setup();
    runner.setPreviews('spectrum');
    runner.setPreviews('off');
    expect(graph.taps[0]!.dispose).toHaveBeenCalled();
    const run = runner.state.run;
    runner.frame();
    expect(runner.state.run).toBe(run);
  });

  it('publishes a frame with previews.out per tapped stage and keeps the errors', () => {
    const { runner } = setup({ stages: [stage('a', 'audio.oscillator'), stage('f', 'audio.file')], wires: [] });
    runner.setPreviews('scope');
    runner.frame();
    const stages = runner.state.run!.stages;
    expect(stages.a?.previews?.out).toMatchObject({ kind: 'scope' });
    expect(stages.f?.error).toBe('no source audio');
    expect(stages.f?.previews).toBeUndefined();
  });

  it('taps the fresh graph after a reset', () => {
    const { runner, graphs } = setup();
    runner.setPreviews('scope');
    runner.reset();
    expect(graphs[1]!.taps.map((t) => t.id)).toEqual(['a']);
  });

  it('closes the bitmaps of runs before the drawn one, and on dispose those of runs between the drawn and the newest', () => {
    const { runner } = setup();
    runner.setPreviews('scope');
    runner.frame();
    const first = runner.state.run!;
    runner.frame();
    const second = runner.state.run!;
    runner.frame();
    const third = runner.state.run!;
    runner.frame();
    const fourth = runner.state.run!;
    const bitmap = (r: typeof first) => r.stages.a!.previews!.out as unknown as { close: ReturnType<typeof vi.fn> };
    runner.drawn(second);
    expect(bitmap(first).close).toHaveBeenCalledOnce();
    expect(bitmap(second).close).not.toHaveBeenCalled();
    runner.dispose();
    expect(bitmap(second).close).not.toHaveBeenCalled();
    expect(bitmap(third).close).toHaveBeenCalledOnce();
    expect(bitmap(fourth).close).not.toHaveBeenCalled();
    runner.drawn(fourth);
    expect(bitmap(second).close).toHaveBeenCalledOnce();
    runner.drawn(undefined);
    expect(bitmap(fourth).close).toHaveBeenCalledOnce();
  });

  it('closes every bitmap on dispose once no render shows a run, keeping the newest until then', () => {
    const { runner } = setup();
    runner.setPreviews('scope');
    runner.frame();
    const first = runner.state.run!;
    runner.frame();
    const second = runner.state.run!;
    const bitmap = (r: typeof first) => r.stages.a!.previews!.out as unknown as { close: ReturnType<typeof vi.fn> };
    runner.drawn(undefined);
    expect(bitmap(first).close).toHaveBeenCalledOnce();
    expect(bitmap(second).close).not.toHaveBeenCalled();
    runner.dispose();
    expect(bitmap(second).close).toHaveBeenCalledOnce();
  });

  it('disposes the taps before the graph on dispose', () => {
    const { runner, graph } = setup();
    runner.setPreviews('scope');
    runner.dispose();
    expect(graph.taps[0]!.dispose.mock.invocationCallOrder[0]).toBeLessThan(graph.dispose.mock.invocationCallOrder[0]!);
  });

  it('draws each preview under its stage\'s first output, whatever that port is named', () => {
    const osc = stage('a', 'audio.oscillator');
    const p: EffectPipeline = { stages: [{ ...osc, type: 'sig', outputs: [{ id: 'signal', type: 'audio' }] }], wires: [] };
    const { runner } = setup(p, { nodes: { sig: audioStageNodes['audio.oscillator']! } });
    runner.setPreviews('scope');
    runner.frame();
    expect(Object.keys(runner.state.run!.stages.a!.previews!)).toEqual(['signal']);
  });

  it('draws at the preview size it is given, and at a new one from the next frame', () => {
    const { runner } = setup(pipeline('a'), { previewSize: { width: 160, height: 48 } });
    runner.setPreviews('scope');
    runner.frame();
    expect(runner.state.run!.stages.a!.previews!.out).toMatchObject({ size: { width: 160, height: 48 } });
    runner.setPreviewSize(96);
    runner.frame();
    expect(runner.state.run!.stages.a!.previews!.out).toMatchObject({ size: { width: 96, height: 96 } });
  });

  it('keeps the previews up through an edit that changes the errors while paused', () => {
    const { runner } = setup(pipeline('a', 'b'));
    runner.setPreviews('scope');
    runner.frame();
    const shown = runner.state.run!.stages.a!.previews!.out;
    const both = pipeline('a', 'b');
    runner.setPipeline({ ...both, stages: [both.stages[0]!, stage('b', 'audio.file'), both.stages[2]!] });
    expect(runner.state.run!.stages.b?.error).toBe('no source audio');
    expect(runner.state.run!.stages.a!.previews!.out).toBe(shown);
  });

  it('drops a removed stage\'s preview from the run when the edit leaves the errors as they were', () => {
    const { runner } = setup(pipeline('a', 'b'));
    runner.setPreviews('scope');
    runner.frame();
    runner.setPipeline(pipeline('a'));
    expect(runner.state.run!.stages.b).toBeUndefined();
    runner.setPipeline(pipeline());
    runner.setPipeline({ stages: [stage('out', 'audio.output')], wires: [] });
    expect(runner.state.run!.stages).toEqual({});
  });

  it('moves a kept stage\'s preview under its new first output while paused', () => {
    const osc = stage('a', 'audio.oscillator');
    const named = (port: string): EffectPipeline => ({ stages: [{ ...osc, type: 'sig', outputs: [{ id: port, type: 'audio' }] }], wires: [] });
    const { runner } = setup(named('signal'), { nodes: { sig: audioStageNodes['audio.oscillator']! } });
    runner.setPreviews('scope');
    runner.frame();
    const shown = runner.state.run!.stages.a!.previews!.signal;
    runner.setPipeline(named('wave'));
    expect(runner.state.run!.stages.a!.previews).toEqual({ wave: shown });
  });

  it('shows no preview after a reset until the next frame draws one', () => {
    const { runner } = setup();
    runner.setPreviews('scope');
    runner.frame();
    runner.reset();
    expect(runner.state.run!.stages.a?.previews).toBeUndefined();
    runner.frame();
    expect(runner.state.run!.stages.a?.previews?.out).toMatchObject({ kind: 'scope' });
  });

  it('holds only the newest run\'s bitmaps while detached, and attaches again to it', () => {
    const { runner } = setup();
    runner.setPreviews('scope');
    runner.frame();
    const shown = runner.state.run!;
    const bitmap = (r: typeof shown) => r.stages.a!.previews!.out as unknown as { close: ReturnType<typeof vi.fn> };
    runner.drawn(undefined);
    const runs = [1, 2, 3].map(() => { runner.frame(); return runner.state.run!; });
    expect(bitmap(shown).close).toHaveBeenCalledOnce();
    expect(bitmap(runs[0]!).close).toHaveBeenCalledOnce();
    expect(bitmap(runs[1]!).close).toHaveBeenCalledOnce();
    expect(bitmap(runs[2]!).close).not.toHaveBeenCalled();
    runner.drawn(runs[2]);
    runner.frame();
    const next = runner.state.run!;
    expect(bitmap(runs[2]!).close).not.toHaveBeenCalled();
    runner.drawn(next);
    expect(bitmap(runs[2]!).close).toHaveBeenCalledOnce();
    expect(bitmap(next).close).not.toHaveBeenCalled();
  });

  it('keeps a bitmap an edit carries into a new run while detached', () => {
    const { runner } = setup(pipeline('a', 'b'));
    runner.setPreviews('scope');
    runner.frame();
    const shown = runner.state.run!.stages.a!.previews!.out as unknown as { close: ReturnType<typeof vi.fn> };
    runner.drawn(undefined);
    const both = pipeline('a', 'b');
    runner.setPipeline({ ...both, stages: [both.stages[0]!, stage('b', 'audio.file'), both.stages[2]!] });
    expect(runner.state.run!.stages.a!.previews!.out).toBe(shown);
    expect(shown.close).not.toHaveBeenCalled();
    runner.frame();
    expect(shown.close).toHaveBeenCalledOnce();
  });
});
