import type { AudioEngine, AudioGraph } from '@weasel-js/audio';
import { createFakeAudioContext } from '@weasel-js/audio/testing/fakeAudioContext';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EffectPipeline, EffectRun } from '../types';
import type { AudioPreview } from './scope';
import type { LiveAudioRunner } from './liveRunner';
import { audioStageNodes, type AudioSources, type AudioStageNode } from './nodes';
import { AUDIO_STAGE_TYPES } from './stageTypes';
import { useFollowAudioRunner } from './useFollowAudioRunner';
import { useLiveAudioRunner } from './useLiveAudioRunner';

vi.mock('./scope', () => ({
  drawScope: () => ({ close: vi.fn() }),
  drawSpectrum: () => ({ close: vi.fn() }),
}));

const OSC = AUDIO_STAGE_TYPES.find((t) => t.type === 'audio.oscillator')!;
const PIPELINE: EffectPipeline = {
  stages: [{ id: 'osc', title: 'osc', type: OSC.type, outputs: OSC.outputs, params: OSC.params }],
  wires: [],
};

const fakeEngine = () => {
  const graph = {
    apply: vi.fn(),
    check: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
    tap: vi.fn(() => ({ dispose: vi.fn() })),
  } as never as AudioGraph;
  return { context: createFakeAudioContext(), unlock: async () => {}, graph: () => graph } as never as AudioEngine;
};

const FILE_TYPE = AUDIO_STAGE_TYPES.find((t) => t.type === 'audio.file')!;
const FILE_ONLY: EffectPipeline = { stages: [{ id: 'file', title: 'file', type: FILE_TYPE.type, outputs: FILE_TYPE.outputs }], wires: [] };

/** The error a lone file stage's run holds, from a runner on a fake engine. */
function FileErrors() {
  const { run } = useLiveAudioRunner({ engine: fakeEngine(), pipeline: FILE_ONLY, previews: 'off' });
  return <p>{run?.stages.file?.error}</p>;
}

/** A frame clock the test advances by hand. */
function fakeFrames() {
  let queued: FrameRequestCallback | null = null;
  return {
    requestFrame: (cb: FrameRequestCallback) => { queued = cb; return 1; },
    cancelFrame: () => { queued = null; },
    async fire(time: number) {
      const cb = queued;
      queued = null;
      await act(async () => { cb?.(time); await new Promise((r) => setTimeout(r, 0)); });
    },
  };
}

afterEach(cleanup);

describe('useLiveAudioRunner', () => {
  it('draws a frame per visible frame while playing with previews on, and never with them off', async () => {
    const frames = fakeFrames();
    const engine = fakeEngine();
    const { result, rerender } = renderHook(
      ({ previews }: { previews: AudioPreview }) => useLiveAudioRunner({ engine, pipeline: PIPELINE, previews, ...frames }),
      { initialProps: { previews: 'scope' as AudioPreview } },
    );
    await waitFor(() => expect(result.current.runner).not.toBeNull());
    const runner = result.current.runner!;
    const frame = vi.spyOn(runner, 'frame').mockImplementation(() => {});
    await act(() => runner.play());
    await frames.fire(1);
    await frames.fire(2);
    expect(frame).toHaveBeenCalledTimes(2);

    rerender({ previews: 'off' });
    await frames.fire(3);
    await frames.fire(4);
    expect(frame).toHaveBeenCalledTimes(2);

    rerender({ previews: 'spectrum' });
    await frames.fire(5);
    expect(frame).toHaveBeenCalledTimes(3);

    act(() => runner.pause());
    await frames.fire(6);
    expect(frame).toHaveBeenCalledTimes(3);
  });

  it('disposes the runner on unmount', async () => {
    const engine = fakeEngine();
    const { result, unmount } = renderHook(() => useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'off' }));
    await waitFor(() => expect(result.current.runner).not.toBeNull());
    const dispose = vi.spyOn(result.current.runner!, 'dispose');
    unmount();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it('plays under StrictMode, leaving one graph undisposed', async () => {
    const graphs: { start: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> }[] = [];
    const engine = {
      context: createFakeAudioContext(),
      unlock: async () => {},
      graph: () => {
        const g = { apply: vi.fn(), check: vi.fn(), start: vi.fn(), stop: vi.fn(), dispose: vi.fn(), tap: vi.fn(() => ({ dispose: vi.fn() })) };
        graphs.push(g);
        return g as never as AudioGraph;
      },
    } as never as AudioEngine;
    const { result } = renderHook(() => useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'off' }), { wrapper: StrictMode });
    await waitFor(() => expect(result.current.runner).not.toBeNull());
    await act(() => result.current.runner!.play());
    const live = graphs.filter((g) => g.dispose.mock.calls.length === 0);
    expect(live).toHaveLength(1);
    expect(live[0]!.start).toHaveBeenCalledOnce();
  });

  it('makes a new runner on a new engine and disposes the old one', async () => {
    const { result, rerender } = renderHook(
      ({ engine }: { engine: AudioEngine }) => useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'off' }),
      { initialProps: { engine: fakeEngine() } },
    );
    await waitFor(() => expect(result.current.runner).not.toBeNull());
    const first = result.current.runner!;
    const dispose = vi.spyOn(first, 'dispose');
    rerender({ engine: fakeEngine() });
    await waitFor(() => expect(result.current.runner).not.toBe(first));
    expect(dispose).toHaveBeenCalledOnce();
    expect(result.current.runner).not.toBeNull();
  });
  it('closes a replaced runner\'s previews only once a render shows the new runner\'s run', async () => {
    type Bitmap = { close: ReturnType<typeof vi.fn> };
    const outOf = (run: EffectRun | undefined) => run?.stages.osc?.previews?.out as unknown as Bitmap | undefined;
    const seen: { runner: LiveAudioRunner | null; closed: boolean }[] = [];
    let old: Bitmap | undefined;
    const { result, rerender } = renderHook(({ engine }: { engine: AudioEngine }) => {
      const handle = useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'scope' });
      if (old !== undefined) seen.push({ runner: handle.runner, closed: old.close.mock.calls.length > 0 });
      return handle;
    }, { initialProps: { engine: fakeEngine() } });
    await waitFor(() => expect(result.current.runner).not.toBeNull());
    const first = result.current.runner!;
    act(() => first.frame());
    old = outOf(result.current.run)!;
    expect(old).toBeDefined();
    rerender({ engine: fakeEngine() });
    await waitFor(() => expect(result.current.runner).not.toBe(first));
    expect(seen.find((s) => s.runner !== first)!.closed).toBe(false);
    expect(old.close).toHaveBeenCalledOnce();
  });

  it('keeps a replaced runner\'s previews open while the render that replaces it still shows them', async () => {
    type Bitmap = { close: ReturnType<typeof vi.fn> };
    const outOf = (run: EffectRun | undefined) => run?.stages.osc?.previews?.out as unknown as Bitmap | undefined;
    const seen: { runner: LiveAudioRunner | null; closed: boolean }[] = [];
    let last: Bitmap | undefined;
    const { result, rerender } = renderHook(({ engine }: { engine: AudioEngine }) => {
      const handle = useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'scope' });
      if (last !== undefined) seen.push({ runner: handle.runner, closed: last.close.mock.calls.length > 0 });
      return handle;
    }, { initialProps: { engine: fakeEngine() } });
    await waitFor(() => expect(result.current.runner).not.toBeNull());
    const first = result.current.runner!;
    act(() => first.frame());
    vi.spyOn(console, 'error').mockImplementation(() => {});
    first.frame();
    last = outOf(first.state.run)!;
    expect(last).not.toBe(outOf(result.current.run));
    act(() => rerender({ engine: fakeEngine() }));
    await waitFor(() => expect(result.current.runner).not.toBe(first));
    expect(seen.find((s) => s.runner !== first)!.closed).toBe(false);
    expect(last.close).toHaveBeenCalledOnce();
  });

  describe('when the old graph\'s dispose throws', () => {
    type Bitmap = { close: ReturnType<typeof vi.fn> };
    const outOf = (run: EffectRun | undefined) => run?.stages.osc?.previews?.out as unknown as Bitmap | undefined;
    const throwing = () => {
      const engine = fakeEngine();
      vi.mocked(engine.graph().dispose).mockImplementation(() => { throw new Error('dispose hook'); });
      return engine;
    };
    /** Runs `fn`, which React may report a cleanup's throw from. */
    const quietly = (fn: () => void) => {
      try { fn(); } catch { /* the dispose hook's error */ }
    };

    it('still closes a replaced runner\'s previews', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { result, rerender } = renderHook(
        ({ engine }: { engine: AudioEngine }) => useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'scope' }),
        { initialProps: { engine: throwing() } },
      );
      await waitFor(() => expect(result.current.runner).not.toBeNull());
      act(() => result.current.runner!.frame());
      const old = outOf(result.current.run)!;
      expect(old).toBeDefined();
      quietly(() => rerender({ engine: fakeEngine() }));
      await waitFor(() => expect(old.close).toHaveBeenCalledOnce());
    });

    it('still closes an unmounted runner\'s previews', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const engine = throwing();
      const { result, unmount } = renderHook(() => useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'scope' }));
      await waitFor(() => expect(result.current.runner).not.toBeNull());
      act(() => result.current.runner!.frame());
      const last = outOf(result.current.run)!;
      expect(last).toBeDefined();
      quietly(() => unmount());
      expect(last.close).toHaveBeenCalledOnce();
    });
  });

  it('keeps its runner across renders that rebuild equivalent nodes, and remakes it when they change', async () => {
    const engine = fakeEngine();
    const mine: AudioStageNode = { settings: () => ({}), levels: [], build: audioStageNodes['audio.oscillator']!.build };
    const other: AudioStageNode = { ...mine };
    const { result, rerender } = renderHook(
      ({ node }: { node: AudioStageNode }) =>
        useLiveAudioRunner({ engine, pipeline: PIPELINE, previews: 'off', nodes: { ...audioStageNodes, mine: node } }),
      { initialProps: { node: mine } },
    );
    await waitFor(() => expect(result.current.runner).not.toBeNull());
    const first = result.current.runner!;
    rerender({ node: mine });
    rerender({ node: mine });
    expect(result.current.runner).toBe(first);

    const dispose = vi.spyOn(first, 'dispose');
    rerender({ node: other });
    await waitFor(() => expect(result.current.runner).not.toBe(first));
    expect(dispose).toHaveBeenCalledOnce();
  });
});

describe('useFollowAudioRunner', () => {
  it('holds the plan\'s errors while there is no runner', () => {
    const FILE = AUDIO_STAGE_TYPES.find((t) => t.type === 'audio.file')!;
    const OUT = AUDIO_STAGE_TYPES.find((t) => t.type === 'audio.output')!;
    const pipeline: EffectPipeline = {
      stages: [
        { id: 'file', title: 'file', type: FILE.type, outputs: FILE.outputs },
        { id: 'out', title: 'out', type: OUT.type, inputs: OUT.inputs },
      ],
      wires: [{ from: { stage: 'file', port: 'out' }, to: { stage: 'out', port: 'in' } }],
    };
    const { result } = renderHook(() => useFollowAudioRunner(null, { pipeline, previews: 'off' }));
    expect(result.current).toEqual({ run: { stages: { file: { error: 'no source audio' } } }, playing: false });
  });

  it('tells a runner it owns no render shows it once it detaches', () => {
    const runner = {
      state: { run: { stages: {} }, playing: false },
      update: vi.fn(), setPreviews: vi.fn(), setPreviewSize: vi.fn(), frame: vi.fn(), drawn: vi.fn(),
      subscribe: () => () => {},
    } as never as LiveAudioRunner;
    const { unmount } = renderHook(() => useFollowAudioRunner(runner, { pipeline: PIPELINE, previews: 'off' }));
    const before = vi.mocked(runner.drawn).mock.calls.length;
    unmount();
    expect(vi.mocked(runner.drawn).mock.calls.slice(before)).toEqual([[undefined]]);
  });

  it('server-renders the plan\'s errors before a runner mounts', () => {
    expect(renderToString(<FileErrors />)).toContain('no source audio');
  });

  it('hands the runner no sources once they go back to undefined', () => {
    const runner = {
      state: { run: undefined, playing: false },
      update: vi.fn(), setPreviews: vi.fn(), setPreviewSize: vi.fn(), frame: vi.fn(), drawn: vi.fn(),
      subscribe: () => () => {},
    } as never as LiveAudioRunner;
    const audio = createFakeAudioContext().createBuffer(1, 8, 8000) as never as AudioBuffer;
    const { rerender } = renderHook(
      ({ sources }: { sources: AudioSources | undefined }) => useFollowAudioRunner(runner, { pipeline: PIPELINE, sources, previews: 'off' }),
      { initialProps: { sources: { audio } as AudioSources | undefined } },
    );
    rerender({ sources: undefined });
    expect(vi.mocked(runner.update).mock.calls.at(-1)).toEqual([{ pipeline: PIPELINE, sources: {} }]);
  });
});
