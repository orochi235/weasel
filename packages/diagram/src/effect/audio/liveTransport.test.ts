import { afterEach, describe, expect, it, vi } from 'vitest';
import { customSource, customStage, realSetup, setup, stage, wire } from './liveRunner.fixture';

vi.mock('./scope', () => ({
  drawScope: () => ({ close: vi.fn() }),
  drawSpectrum: () => ({ close: vi.fn() }),
}));

afterEach(() => vi.restoreAllMocks());

/** A playing runner on real graphs showing a drawn preview. */
const previewed = async () => {
  const { runner, graphs } = realSetup({ stages: [stage('osc', 'audio.oscillator'), stage('out', 'audio.output')], wires: [wire('osc', 'out')] });
  runner.setPreviews('scope');
  await runner.play();
  runner.frame();
  expect(runner.state.run?.stages.osc?.previews).toBeDefined();
  return { runner, graphs };
};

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

  it('publishes a reset\'s fresh run and its stop in one notification', async () => {
    const { runner } = await previewed();
    const shown = runner.state.run;
    const seen: { fresh: boolean; playing: boolean }[] = [];
    runner.subscribe(() => seen.push({ fresh: runner.state.run !== shown, playing: runner.state.playing }));
    runner.reset();
    expect(seen).toEqual([{ fresh: true, playing: false }]);
    expect(runner.state.run?.stages.osc?.previews).toBeUndefined();
  });

  it('leaves what a subscriber does on a reset\'s notification as it left it', async () => {
    const { runner, graphs } = await previewed();
    runner.subscribe(() => { if (graphs.length === 2) runner.reset(); });
    runner.reset();
    expect(graphs).toHaveLength(3);
    expect(runner.state.playing).toBe(false);

    const second = await previewed();
    second.runner.subscribe(() => second.runner.dispose());
    second.runner.reset();
    expect(second.runner.state.playing).toBe(false);
    await second.runner.play();
    expect(second.runner.state.playing).toBe(false);
  });

  it('lets a subscriber play again from a reset\'s notification', async () => {
    const { runner, graphs } = await previewed();
    let again: Promise<void> | undefined;
    runner.subscribe(() => { again ??= runner.play(); });
    runner.reset();
    await again;
    expect(runner.state.playing).toBe(true);
    expect(graphs[1]!.isPlaying()).toBe(true);
  });
});
