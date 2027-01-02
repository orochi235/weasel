import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EffectPipeline } from '../types';
import { customSource, customStage, realSetup, stage, wire } from './liveRunner.fixture';

afterEach(() => vi.restoreAllMocks());

const played = (...ids: string[]): EffectPipeline => ({
  stages: [...ids.map((id) => customStage(id, 'custom.src')), stage('out', 'audio.output')],
  wires: ids.map((id) => wire(id, 'out')),
});

describe('live runner start failures', () => {
  it('marks the stage whose source throws on play, whatever its message says', async () => {
    const fail = new Error('device unavailable');
    const { node } = customSource(() => { throw fail; });
    const { runner } = realSetup(played('mic'), { 'custom.src': node });
    await expect(runner.play()).rejects.toBe(fail);
    expect(runner.state.run?.stages.mic?.error).toBe('device unavailable');
  });

  it('marks every source that throws on play, not just the first', async () => {
    const { node } = customSource(() => { throw new Error('device unavailable'); });
    const { runner } = realSetup(played('a', 'b'), { 'custom.src': node });
    await runner.play().catch(() => {});
    expect(runner.state.run?.stages.a?.error).toBe('device unavailable');
    expect(runner.state.run?.stages.b?.error).toBe('device unavailable');
  });

  it('marks the stage whose source throws when it is added while playing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { node } = customSource(() => { throw new Error('device unavailable'); });
    const { runner } = realSetup({ stages: [stage('out', 'audio.output')], wires: [] }, { 'custom.src': node });
    await runner.play();
    runner.setPipeline(played('mic'));
    expect(runner.state.run?.stages.mic?.error).toBe('device unavailable');
  });

  it('plays when one source fails to start and the rest start, and clears its stage once a later play starts it', async () => {
    let refuse = true;
    const { node } = customSource(() => { if (refuse) throw new Error('device unavailable'); });
    const p = played('mic');
    const { runner } = realSetup({ ...p, stages: [...p.stages, stage('osc', 'audio.oscillator')], wires: [...p.wires, wire('osc', 'out')] }, { 'custom.src': node });
    await expect(runner.play()).rejects.toThrow('device unavailable');
    expect(runner.state.playing).toBe(true);
    expect(runner.state.run?.stages.mic?.error).toBe('device unavailable');
    expect(runner.state.run?.stages.osc?.error).toBeUndefined();
    runner.pause();
    refuse = false;
    await runner.play();
    expect(runner.state.run?.stages.mic?.error).toBeUndefined();
  });

  it('keeps a stage a live add left broken through edits that leave it be, until one removes it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { node } = customSource(() => { throw new Error('device unavailable'); });
    const { runner } = realSetup({ stages: [stage('out', 'audio.output')], wires: [] }, { 'custom.src': node });
    await runner.play();
    runner.setPipeline(played('mic'));
    const more = played('mic');
    runner.setPipeline({ ...more, stages: [...more.stages, stage('osc', 'audio.oscillator')], wires: [...more.wires, wire('osc', 'out')] });
    expect(runner.state.run?.stages.mic?.error).toBe('device unavailable');
    runner.setPipeline({ stages: [stage('out', 'audio.output')], wires: [] });
    expect(runner.state.run?.stages.mic).toBeUndefined();
  });

  it('clears the error of a source added while playing once a later play starts it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let refuse = true;
    const { node } = customSource(() => { if (refuse) throw new Error('device unavailable'); });
    const { runner } = realSetup({ stages: [stage('out', 'audio.output')], wires: [] }, { 'custom.src': node });
    await runner.play();
    runner.setPipeline(played('mic'));
    expect(runner.state.run?.stages.mic?.error).toBe('device unavailable');
    runner.pause();
    refuse = false;
    await runner.play();
    expect(runner.state.run?.stages.mic?.error).toBeUndefined();
  });

  it('keeps a stopped source\'s error through an edit that only wires it somewhere new', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { node } = customSource(() => { throw new Error('device unavailable'); });
    const { runner } = realSetup({ stages: [stage('out', 'audio.output')], wires: [] }, { 'custom.src': node });
    await runner.play();
    runner.setPipeline(played('mic'));
    const p = played('mic');
    runner.setPipeline({ ...p, stages: [...p.stages, stage('gain', 'audio.gain')], wires: [...p.wires, wire('mic', 'gain'), wire('gain', 'out')] });
    expect(runner.state.run?.stages.mic?.error).toBe('device unavailable');
  });

  it('tries a failed source again on a second play while playing, and keeps its error until it starts', async () => {
    let refuse = true;
    let starts = 0;
    const { node } = customSource(() => {
      starts += 1;
      if (refuse) throw new Error('device unavailable');
    });
    const { runner } = realSetup(played('mic'), { 'custom.src': node });
    await runner.play().catch(() => {});
    await expect(runner.play()).rejects.toThrow('device unavailable');
    expect(starts).toBe(2);
    expect(runner.state.run?.stages.mic?.error).toBe('device unavailable');
    refuse = false;
    await runner.play();
    expect(starts).toBe(3);
    expect(runner.state.run?.stages.mic?.error).toBeUndefined();
  });

  it('rejects a play whose source throws undefined, marks its stage, and plays the rest', async () => {
    const { node } = customSource(() => { throw undefined; });
    const p = played('mic');
    const { runner, graphs } = realSetup({ ...p, stages: [...p.stages, stage('osc', 'audio.oscillator')], wires: [...p.wires, wire('osc', 'out')] }, { 'custom.src': node });
    const outcome = await runner.play().then(() => 'resolved', (err: unknown) => ({ rejected: err }));
    expect(outcome).toEqual({ rejected: undefined });
    expect(runner.state.run?.stages.mic?.error).toBe('undefined');
    expect(runner.state.playing).toBe(true);
    expect(graphs[0]!.isPlaying()).toBe(true);
  });
});
