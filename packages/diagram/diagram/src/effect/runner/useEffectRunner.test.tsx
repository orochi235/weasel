import { act, cleanup, renderHook } from '@testing-library/react';
import { createClock } from '@weasel-js/clock';
import { afterEach, describe, expect, it } from 'vitest';
import type { EffectPipeline } from '../types';
import type { EffectEvaluators } from './types';
import { useEffectRunner } from './useEffectRunner';

const PIPELINE: EffectPipeline = { stages: [{ id: 't', title: 't', type: 'clock', outputs: [{ id: 'out', type: 'number' }] }], wires: [] };
const EVAL: EffectEvaluators = { clock: ({ time }) => ({ outputs: { out: time } }) };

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

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
  cleanup();
  setHidden(false);
});

describe('useEffectRunner', () => {
  it('plays on its frame source, and leaves the time spent hidden off the clock', async () => {
    const frames = fakeFrames();
    const { result } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, ...frames }));
    act(() => result.current.runner.play());
    await frames.fire(1000);
    await frames.fire(1100);
    expect(result.current.time).toBeCloseTo(0.1);
    expect(result.current.run?.stages.t?.values).toEqual({ out: '0.1' });

    act(() => setHidden(true));
    act(() => setHidden(false));
    await frames.fire(60_000);
    await frames.fire(60_100);
    expect(result.current.time).toBeCloseTo(0.2);

    act(() => result.current.runner.pause());
    await frames.fire(70_000);
    expect(result.current.time).toBeCloseTo(0.2);
  });

  it('plays on a clock when given one: its rate, seeks and frames move it, and play sets its rate', async () => {
    const frames = fakeFrames();
    const handle = createClock({});
    const { clock } = handle;
    const { result } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, clock: handle, ...frames }));
    const sync = async (t: number) => {
      await act(async () => { clock.sync(t); await new Promise((r) => setTimeout(r, 0)); });
    };

    act(() => result.current.runner.play());
    expect(clock.rate).toBe(1);
    await sync(1000);
    await sync(1250);
    expect(result.current.time).toBeCloseTo(0.25);
    expect(result.current.run?.stages.t?.values).toEqual({ out: '0.25' });
    await frames.fire(5000);
    expect(result.current.time).toBeCloseTo(0.25);

    act(() => { clock.rate = 0; });
    expect(result.current.playing).toBe(false);
    act(() => clock.seek(4000));
    await sync(9000);
    expect(result.current.time).toBe(4);
    expect(result.current.run?.stages.t?.values).toEqual({ out: '4' });

    act(() => { clock.rate = 2; });
    expect(result.current.playing).toBe(true);
    act(() => result.current.runner.pause());
    expect(clock.rate).toBe(0);
  });

  it('resets its clock with it, and keeps a step taken while a rate change waits for a frame', async () => {
    const handle = createClock({});
    const { clock } = handle;
    const { result } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, clock: handle }));
    const sync = async (t: number) => {
      await act(async () => { clock.sync(t); await new Promise((r) => setTimeout(r, 0)); });
    };

    act(() => result.current.runner.play());
    await sync(1000);
    await sync(3000);
    expect(result.current.time).toBeCloseTo(2);
    act(() => result.current.runner.reset());
    expect(clock.elapsed).toBe(0);
    await sync(3100);
    expect(result.current.time).toBe(0);
    expect(result.current.run).toBeUndefined();

    act(() => result.current.runner.play());
    await sync(4000);
    await sync(4500);
    act(() => result.current.runner.pause());
    await act(() => result.current.runner.step());
    expect(result.current.run?.at).toBe('t');
    await sync(4600);
    expect(result.current.run?.at).toBe('t');
  });

  it('lets go of an option the caller stops passing', async () => {
    const seen: unknown[] = [];
    const given: EffectEvaluators = { clock: ({ sources }) => { seen.push(sources.n); return { outputs: { out: 0 } }; } };
    const kinds = { number: { show: () => 'kind' } };
    const { result, rerender } = renderHook((props: { sources?: Record<string, unknown>; kinds?: typeof kinds }) => useEffectRunner({ pipeline: PIPELINE, evaluators: given, ...props }), {
      initialProps: { sources: { n: 1 }, kinds } as { sources?: Record<string, unknown>; kinds?: typeof kinds },
    });
    await act(() => result.current.runner.run());
    expect(result.current.run?.stages.t?.values).toEqual({ out: 'kind' });
    rerender({});
    await act(() => result.current.runner.run());
    expect(seen).toEqual([1, undefined]);
    expect(result.current.run?.stages.t?.values).toEqual({ out: '0' });
  });

  it('seeks its clock first and runs only at the time the clock accepted', async () => {
    const handle = createClock({ duration: 1000 });
    const times: number[] = [];
    const evaluators: EffectEvaluators = { clock: ({ time }) => { times.push(time); return { outputs: { out: time } }; } };
    const { result } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators, clock: handle }));
    await act(async () => { result.current.runner.seek(2); await result.current.runner.idle(); });
    expect(handle.clock.elapsed).toBe(1000);
    expect(result.current.time).toBe(1);
    expect(times).toEqual([1]);
    expect(result.current.run?.stages.t?.values).toEqual({ out: '1' });
  });

  it('keeps a seek made during a slow run while the clock plays on', async () => {
    const handle = createClock({});
    const { clock } = handle;
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const evaluators: EffectEvaluators = {
      clock: async ({ time }) => { if (time === 1) await gate; return { outputs: { out: time } }; },
    };
    const { result } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators, clock: handle }));
    const sync = async (t: number) => {
      await act(async () => { clock.sync(t); await new Promise((r) => setTimeout(r, 0)); });
    };
    act(() => result.current.runner.play());
    await sync(1000);
    await sync(2000);
    act(() => result.current.runner.seek(0.5));
    expect(clock.elapsed).toBe(500);
    await sync(2100);
    await act(async () => { release(); await result.current.runner.idle(); });
    expect(clock.elapsed).toBeCloseTo(600);
    expect(result.current.time).toBeCloseTo(0.6);
    expect(result.current.run?.stages.t?.values).toEqual({ out: '0.6' });
  });

  for (const [what, spec] of [
    ['playing at its opening rate', { seekable: false, rate: 1 }],
    ['opening past zero', { seekable: false, start: 500 }],
    ['opening past zero at its opening rate', { seekable: false, start: 500, rate: 1 }],
  ] as const) {
    it(`resets to rest, paused with no run, at the start of a clock that is not seekable, ${what}`, async () => {
      const handle = createClock(spec);
      const { clock } = handle;
      const times: number[] = [];
      const evaluators: EffectEvaluators = { clock: ({ time }) => { times.push(time); return { outputs: { out: time } }; } };
      const { result } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators, clock: handle }));
      const sync = async (t: number) => {
        await act(async () => { clock.sync(t); await new Promise((r) => setTimeout(r, 0)); });
      };
      const start = clock.elapsed;
      act(() => result.current.runner.play());
      await sync(0);
      await sync(1000);
      await act(() => result.current.runner.idle());
      const before = times.length;
      act(() => result.current.runner.reset());
      await act(() => result.current.runner.idle());
      expect(result.current.playing).toBe(false);
      expect(clock.rate).toBe(0);
      expect(clock.elapsed).toBe(start);
      expect(result.current.time).toBe(start / 1000);
      expect(result.current.run).toBeUndefined();
      await sync(1500);
      await act(() => result.current.runner.idle());
      expect(result.current.playing).toBe(false);
      expect(result.current.run).toBeUndefined();
      expect(times).toHaveLength(before);
    });
  }

  it('closes the previews of a run published and reset between two renders', async () => {
    const made: { closed: boolean }[] = [];
    const kinds = { number: { preview: () => {
      const b = { closed: false, close() { b.closed = true; } };
      made.push(b);
      return b as unknown as ImageBitmap;
    } } };
    const { result } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, kinds }));
    const { runner } = result.current;
    await act(() => runner.run());
    act(() => runner.reset());
    // Reset as it is published, so no render ever shows the run.
    runner.subscribe(() => { if (runner.state.run !== undefined) runner.reset(); });
    await act(() => runner.run());
    expect(result.current.run).toBeUndefined();
    expect(made.map((b) => b.closed)).toEqual([true, true]);
  });

  it('leaves its clock as it is when it unmounts', async () => {
    const handle = createClock({});
    const { clock } = handle;
    const { result, unmount } = renderHook(() => useEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, clock: handle }));
    act(() => result.current.runner.play());
    act(() => clock.seek(2000));
    unmount();
    expect(clock.rate).toBe(1);
    expect(clock.elapsed).toBe(2000);
  });
});

