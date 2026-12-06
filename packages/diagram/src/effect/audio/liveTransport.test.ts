import { afterEach, describe, expect, it, vi } from 'vitest';
import { customSource, customStage, realSetup, setup, stage, wire } from './liveRunner.fixture';

afterEach(() => vi.restoreAllMocks());

describe('live runner transport', () => {
  it('resolves a play a pause overtook when its unlock then fails', async () => {
    const { runner, engine } = setup();
    let refuse = (_: unknown) => {};
    vi.mocked(engine.unlock).mockImplementation(() => new Promise<void>((_, r) => { refuse = r; }));
    const played = runner.play();
    runner.pause();
    refuse(new Error('not allowed'));
    await expect(played).resolves.toBeUndefined();
  });

  it('rejects a play whose own unlock fails', async () => {
    const { runner, engine } = setup();
    const err = new Error('not allowed');
    vi.mocked(engine.unlock).mockRejectedValue(err);
    await expect(runner.play()).rejects.toBe(err);
  });

  it('stays paused when a subscriber pauses on the errors a failed play publishes', async () => {
    const { node } = customSource(() => { throw new Error('device unavailable'); });
    const { runner, graphs } = realSetup({ stages: [customStage('mic', 'custom.src'), stage('out', 'audio.output')], wires: [wire('mic', 'out')] }, { 'custom.src': node });
    let paused = false;
    runner.subscribe(() => {
      if (paused || runner.state.run?.stages.mic?.error === undefined) return;
      paused = true;
      runner.pause();
    });
    await runner.play().catch(() => {});
    expect(paused).toBe(true);
    expect(graphs[0]!.isPlaying()).toBe(false);
    expect(runner.state.playing).toBe(false);
  });

  it('publishes a pause whose stop hook throws as not playing, and still throws', async () => {
    const { runner, graph } = setup();
    await runner.play();
    const err = new Error('stop hook');
    graph.stop = () => { graph.calls.push('stop'); throw err; };
    expect(() => runner.pause()).toThrow(err);
    expect(runner.state.playing).toBe(false);
  });

  it('resets onto a fresh graph when the old graph\'s teardown throws, and still throws', async () => {
    const { runner, graphs } = setup();
    const err = new Error('dispose hook');
    graphs[0]!.dispose = () => { throw err; };
    expect(() => runner.reset()).toThrow(err);
    expect(graphs).toHaveLength(2);
    expect(graphs[1]!.applies).toHaveLength(1);
    await runner.play();
    expect(graphs[1]!.calls).toEqual(['start']);
    expect(runner.state.playing).toBe(true);
  });
});
