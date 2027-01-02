import { describe, expect, it, vi } from 'vitest';
import type { EffectPipeline, EffectStage } from '../types';
import { createEffectRunner } from './runner';
import type { EffectEvaluator, EffectEvaluators, EffectValueKinds } from './types';
import type { EffectRunner } from './runner';

const num = (id: string) => ({ id, type: 'number' });
const stage = (id: string, type: string, inputs: string[] = []): EffectStage => ({
  id, title: id, type, inputs: inputs.map(num), outputs: [num('out')],
});
const PIPELINE: EffectPipeline = {
  stages: [stage('t', 'clock'), stage('a', 'inc', ['in']), stage('b', 'inc', ['in'])],
  wires: [
    { from: { stage: 't', port: 'out' }, to: { stage: 'a', port: 'in' } },
    { from: { stage: 'a', port: 'out' }, to: { stage: 'b', port: 'in' } },
  ],
};
const EVAL: EffectEvaluators = {
  clock: ({ time }) => ({ outputs: { out: time } }),
  inc: ({ inputs }) => ({ outputs: { out: (inputs.in as number) + 1 } }),
};

/** A stand-in bitmap that records being closed. */
const bitmap = () => {
  const b = { closed: false, close: vi.fn(() => { b.closed = true; }) };
  return b as unknown as ImageBitmap & { closed: boolean };
};
const PREVIEWED: EffectValueKinds = { number: { preview: () => bitmap() } };

const settled = () => new Promise((r) => setTimeout(r, 0));

describe('createEffectRunner', () => {
  it('runs the whole pipeline and tells its subscribers', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL });
    const heard = vi.fn();
    runner.subscribe(heard);
    await runner.run();
    expect(runner.state.run?.stages.b?.values).toEqual({ out: '2' });
    expect(heard).toHaveBeenCalled();
  });

  it('settles idle once the runs queued before it have finished, whether or not they failed', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const runner = createEffectRunner({
      pipeline: PIPELINE,
      evaluators: { ...EVAL, clock: async ({ time }) => { await gate; throw new Error(`no clock at ${time}`); } },
    });
    void runner.run();
    let idle = false;
    void runner.idle().then(() => { idle = true; });
    await settled();
    expect(idle).toBe(false);
    release();
    await vi.waitFor(() => expect(idle).toBe(true));
  });

  it('steps one stage at a time, at the stage it just evaluated, and starts over after the last', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL });
    await runner.step();
    expect(runner.state.run).toMatchObject({ at: 't' });
    expect(Object.keys(runner.state.run!.stages)).toEqual(['t']);
    await runner.step();
    await runner.step();
    expect(runner.state.run).toMatchObject({ at: 'b' });
    expect(runner.state.run!.stages.b!.values).toEqual({ out: '2' });
    await runner.step();
    expect(runner.state.run).toMatchObject({ at: 't' });
    expect(Object.keys(runner.state.run!.stages)).toEqual(['t']);
  });

  it('seeks without playing, and a seek behind a run still going is run once after it, at the latest time', async () => {
    const times: number[] = [];
    const runner = createEffectRunner({
      pipeline: PIPELINE,
      evaluators: { ...EVAL, clock: ({ time }) => { times.push(time); return { outputs: { out: time } }; } },
    });
    runner.seek(1);
    runner.seek(2);
    runner.seek(3);
    await settled();
    await settled();
    expect(times).toEqual([1, 3]);
    expect(runner.state).toMatchObject({ playing: false, time: 3 });
    expect(runner.state.run?.stages.b?.values).toEqual({ out: '5' });
  });

  /** A runner whose first evaluation waits for `release`, and the times it evaluated at. */
  const slowFirst = () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const times: number[] = [];
    const runner = createEffectRunner({
      pipeline: PIPELINE,
      evaluators: { ...EVAL, clock: async ({ time }) => { times.push(time); if (times.length === 1) await gate; return { outputs: { out: time } }; } },
    });
    return { runner, times, release };
  };

  it('runs a seek made after a queued run behind it, so the newest seek is the result shown', async () => {
    const { runner, times, release } = slowFirst();
    void runner.run();
    runner.seek(1);
    void runner.run();
    runner.seek(2);
    runner.seek(3);
    release();
    await runner.idle();
    expect(times).toEqual([0, 1, 1, 3]);
    expect(runner.state.run?.stages.t?.values).toEqual({ out: '3' });
  });

  it('runs a waiting seek at its own target, not where playback has moved the clock since', async () => {
    const { runner, times, release } = slowFirst();
    runner.play();
    runner.advance(1);
    runner.seek(10);
    runner.advance(0.5);
    runner.pause();
    release();
    await runner.idle();
    expect(times).toEqual([1, 10]);
    expect(runner.state.time).toBe(10.5);
  });

  it('tells its subscribers of a seek and a played frame while an evaluator is still going', () => {
    const { runner } = slowFirst();
    const heard: number[] = [];
    runner.play();
    runner.subscribe(() => { heard.push(runner.state.time); });
    runner.advance(1);
    runner.advance(1);
    runner.seek(5);
    expect(heard).toEqual([1, 2, 5]);
  });

  it('ends on the seek a subscriber makes on hearing of one', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL });
    runner.subscribe(() => { if (runner.state.time === 1) runner.seek(2); });
    runner.seek(1);
    await runner.idle();
    expect(runner.state.time).toBe(2);
    expect(runner.state.run?.stages.t?.values).toEqual({ out: '2' });
  });

  it('resets to no run, no play, and the clock at zero', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL });
    runner.play();
    runner.advance(2);
    await settled();
    runner.reset();
    expect(runner.state).toMatchObject({ run: undefined, playing: false, time: 0 });
  });

  it('plays: each frame advances the clock and starts a run only once the last has finished', async () => {
    let finish!: () => void;
    const slow: EffectEvaluators = { ...EVAL, inc: async (ctx) => { await new Promise<void>((r) => { finish = r; }); return EVAL.inc!(ctx); } };
    const runner = createEffectRunner({ pipeline: { ...PIPELINE, stages: PIPELINE.stages.slice(0, 2) }, evaluators: slow });
    const clock = vi.fn(EVAL.clock!);
    runner.setOptions({ evaluators: { ...slow, clock } });
    runner.advance(1);
    expect(clock).not.toHaveBeenCalled();
    runner.play();
    runner.advance(0.5);
    runner.advance(0.25);
    await settled();
    expect(clock).toHaveBeenCalledTimes(1);
    finish();
    await settled();
    expect(runner.state.run!.stages.t!.values).toEqual({ out: '0.5' });
    runner.advance(0.25);
    await settled();
    expect(clock).toHaveBeenCalledTimes(2);
    expect(runner.state.time).toBe(1);
    finish();
    await settled();
    expect(runner.state.run!.stages.a!.values).toEqual({ out: '2' });
    runner.pause();
    runner.advance(5);
    await settled();
    expect(clock).toHaveBeenCalledTimes(2);
  });

  it('follows a new pipeline on the next run', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL });
    runner.setPipeline({ ...PIPELINE, stages: [PIPELINE.stages[0]!], wires: [] });
    await runner.run();
    expect(Object.keys(runner.state.run!.stages)).toEqual(['t']);
  });

  it('closes an older run\'s previews once a newer run is drawn, keeping any the newer one still shows', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, kinds: PREVIEWED });
    await runner.step();
    const first = runner.state.run!;
    const kept = first.stages.t!.previews!.out as ImageBitmap & { closed: boolean };
    await runner.step();
    await runner.run();
    const third = runner.state.run!;
    expect(kept.closed).toBe(false);
    runner.drawn(runner.state);
    expect(kept.closed).toBe(true);
    const current = third.stages.b!.previews!.out as ImageBitmap & { closed: boolean };
    expect(current.closed).toBe(false);
    runner.dispose();
    expect(current.closed).toBe(true);
  });

  it('keeps previews shared by a run newer than the drawn run', async () => {
    const a = bitmap();
    const b = bitmap();
    let current = a;
    const runner = createEffectRunner({
      pipeline: PIPELINE, evaluators: EVAL, kinds: { number: { preview: () => current } },
    });
    await runner.run();
    current = b;
    await runner.run();
    const middle = runner.state;
    current = a;
    await runner.run();
    runner.drawn(middle);
    expect(a.closed).toBe(false);
    runner.dispose();
    expect(a.closed).toBe(true);
    expect(b.closed).toBe(true);
  });

  it('keeps a published bitmap when dropping an active step pass that also uses it', async () => {
    const shared = bitmap();
    const runner = createEffectRunner({
      pipeline: PIPELINE, evaluators: EVAL, kinds: { number: { preview: () => shared } },
    });
    await runner.run();
    let ready!: () => void;
    let resume!: () => void;
    const started = new Promise<void>((resolve) => { ready = resolve; });
    const paused = new Promise<void>((resolve) => { resume = resolve; });
    runner.setOptions({ kinds: { number: { preview: async () => {
      ready();
      await paused;
      return shared;
    } } } });
    const step = runner.step();
    await started;
    runner.reset();
    resume();
    await step;
    expect(shared.close).not.toHaveBeenCalled();
    runner.dispose();
    expect(shared.close).toHaveBeenCalledTimes(1);
  });

  it('releases by the state drawn, however many clears went unseen, late, or acknowledged twice', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, kinds: PREVIEWED });
    const publish = async () => {
      await runner.run();
      return runner.state.run!.stages.t!.previews!.out as ReturnType<typeof bitmap>;
    };
    const first = await publish();
    runner.reset();
    const firstClear = runner.state;
    const second = await publish();
    runner.reset();
    const secondClear = runner.state;
    const third = await publish();
    runner.drawn(firstClear);
    runner.drawn(firstClear);
    expect([first.closed, second.closed, third.closed]).toEqual([true, false, false]);
    runner.drawn(secondClear);
    runner.drawn(firstClear);
    expect([second.closed, third.closed]).toEqual([true, false]);
    runner.reset();
    const fourth = await publish();
    runner.reset();
    runner.drawn(runner.state);
    expect([third.closed, fourth.closed]).toEqual([true, true]);
  });

  it('keeps the previews a step run carries forward from one step to the next', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, kinds: PREVIEWED });
    await runner.step();
    const t = runner.state.run!.stages.t!.previews!.out as ImageBitmap & { closed: boolean };
    await runner.step();
    runner.drawn(runner.state);
    expect(t.closed).toBe(false);
  });

  it('disposes when its dispose is called on its own', () => {
    const { dispose } = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL });
    expect(() => dispose()).not.toThrow();
  });

  it('closes the previews of a whole run reset partway', async () => {
    let finish!: () => void;
    const made: (ImageBitmap & { closed: boolean })[] = [];
    const kinds: EffectValueKinds = { number: { preview: () => { const b = bitmap(); made.push(b); return b; } } };
    const slow: EffectEvaluators = { ...EVAL, inc: async (ctx) => { await new Promise<void>((r) => { finish = r; }); return EVAL.inc!(ctx); } };
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: slow, kinds });
    void runner.run();
    await settled();
    runner.reset();
    finish();
    await settled();
    expect(made.length).toBeGreaterThan(0);
    expect(made.every((b) => b.closed)).toBe(true);
  });

  it('starts a step under way over on a pipeline set meanwhile, and frees what the old step made', async () => {
    let finish!: () => void;
    const disposed: unknown[] = [];
    const kinds: EffectValueKinds = { number: { dispose: (v) => { disposed.push(v); } } };
    const slow: EffectEvaluators = { ...EVAL, inc: async (ctx) => { await new Promise<void>((r) => { finish = r; }); return EVAL.inc!(ctx); } };
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: slow, kinds });
    await runner.step();
    const stepping = runner.step();
    await settled();
    const only: EffectPipeline = { stages: [stage('u', 'clock')], wires: [] };
    runner.setPipeline(only);
    finish();
    await stepping;
    expect(disposed).toContain(1);
    expect(runner.state.run).toMatchObject({ at: 'u' });
    expect(Object.keys(runner.state.run!.stages)).toEqual(['u']);
  });

  it('ends a step under way for good when it is reset or disposed, rather than starting it over', async () => {
    let finish!: () => void;
    const slow: EffectEvaluators = { ...EVAL, inc: async (ctx) => { await new Promise<void>((r) => { finish = r; }); return EVAL.inc!(ctx); } };
    const clock = vi.fn(EVAL.clock!);
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: { ...slow, clock } });
    await runner.step();
    const heard = vi.fn();
    runner.subscribe(heard);
    const stepping = runner.step();
    await settled();
    runner.dispose();
    heard.mockClear();
    finish();
    await stepping;
    expect(clock).toHaveBeenCalledTimes(1);
    expect(heard).not.toHaveBeenCalled();
    expect(runner.state.run).toBeUndefined();
  });

  it('starts a step under way over when an option changes, and a key set to undefined goes back to its default', async () => {
    const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: EVAL, previews: false, kinds: PREVIEWED });
    await runner.step();
    await runner.step();
    expect(runner.state.run).toMatchObject({ at: 'a' });
    runner.setOptions({ evaluators: { ...EVAL, inc: ({ inputs }) => ({ outputs: { out: (inputs.in as number) + 10 } }) } });
    await runner.step();
    await runner.step();
    expect(runner.state.run).toMatchObject({ at: 'a', stages: { a: { values: { out: '10' } } } });
    expect(runner.state.run!.stages.a!.previews).toBeUndefined();
    runner.setOptions({ previews: undefined });
    await runner.run();
    expect(runner.state.run!.stages.a!.previews?.out).toBeDefined();
    runner.setSources({ n: 1 });
    runner.setSources(undefined);
    await runner.step();
    expect(runner.state.run).toMatchObject({ at: 't' });
  });
});

describe('abandoning a step under way', () => {
  const changes: Record<string, (runner: EffectRunner) => void> = {
    setPipeline: (runner) => runner.setPipeline({ ...PIPELINE }),
    setSources: (runner) => runner.setSources({ n: 1 }),
    setOptions: (runner) => runner.setOptions({ previews: false }),
    reset: (runner) => runner.reset(),
  };
  for (const [name, change] of Object.entries(changes)) {
    for (const heeds of [true, false]) {
      it(`aborts the signal its evaluator was handed on ${name}, the evaluator ${heeds ? 'rejecting on it' : 'ignoring it'}`, async () => {
        const signals: AbortSignal[] = [];
        let finish!: () => void;
        let held = true;
        const inc: EffectEvaluator = async (ctx) => {
          signals.push(ctx.signal);
          if (held) {
            held = false;
            await new Promise<void>((resolve, reject) => {
              finish = resolve;
              if (heeds) ctx.signal.addEventListener('abort', () => { reject(ctx.signal.reason as Error); });
            });
          }
          return EVAL.inc!(ctx);
        };
        const runner = createEffectRunner({ pipeline: PIPELINE, evaluators: { ...EVAL, inc } });
        await runner.step();
        const stepping = runner.step();
        await settled();
        expect(signals[0]!.aborted).toBe(false);
        change(runner);
        expect(signals[0]!.aborted).toBe(true);
        finish();
        await stepping;
        if (name === 'reset') expect(runner.state.run).toBeUndefined();
        else expect(runner.state.run).toMatchObject({ at: 't' });
        expect(signals.slice(1).every((signal) => !signal.aborted)).toBe(true);
      });
    }
  }

  it('aborts nothing when a pass that ran to its end is dropped', async () => {
    const signals: AbortSignal[] = [];
    const runner = createEffectRunner({
      pipeline: PIPELINE, evaluators: { ...EVAL, inc: (ctx) => { signals.push(ctx.signal); return EVAL.inc!(ctx); } },
    });
    await runner.step();
    await runner.step();
    await runner.step();
    runner.setPipeline({ ...PIPELINE });
    expect(signals).toHaveLength(2);
    expect(signals.some((signal) => signal.aborted)).toBe(false);
  });
});

describe('a value whose preview is the value itself', () => {
  const ONE: EffectPipeline = { stages: [stage('t', 'clock')], wires: [] };
  const setup = (make: EffectEvaluator, pipeline = ONE, more: EffectEvaluators = {}) => {
    const dispose = vi.fn((v: unknown) => { (v as ImageBitmap).close(); });
    const kinds: EffectValueKinds = { number: { preview: (v) => v as ImageBitmap, dispose } };
    return { dispose, runner: createEffectRunner({ pipeline, evaluators: { clock: make, ...more }, kinds }) };
  };

  it('is disposed by its kind, once, when the last run showing it is let go', async () => {
    const [shared, third] = [bitmap(), bitmap()];
    const { runner, dispose } = setup(({ time }) => ({ outputs: { out: time < 2 ? shared : third } }));
    await runner.run();
    runner.seek(1);
    await runner.idle();
    runner.drawn(runner.state);
    expect(dispose).not.toHaveBeenCalled();
    runner.seek(2);
    await runner.idle();
    expect(dispose).not.toHaveBeenCalled();
    runner.drawn(runner.state);
    expect(dispose).toHaveBeenCalledExactlyOnceWith(shared);
    expect(shared.close).toHaveBeenCalledTimes(1);
    runner.dispose();
    expect(third.close).toHaveBeenCalledTimes(1);
  });

  it('stays open between steps', async () => {
    const value = bitmap();
    const { runner } = setup(() => ({ outputs: { out: value } }));
    await runner.step();
    runner.setPipeline({ ...ONE });
    expect(value.closed).toBe(false);
    runner.dispose();
    expect(value.close).toHaveBeenCalledTimes(1);
  });

  it('is disposed once when the run is reset partway', async () => {
    const value = bitmap();
    let finish!: () => void;
    const pipeline = { stages: [stage('t', 'clock'), stage('a', 'inc', ['in'])], wires: PIPELINE.wires.slice(0, 1) };
    const { runner } = setup(() => ({ outputs: { out: value } }), pipeline, {
      inc: async () => { await new Promise<void>((r) => { finish = r; }); return { outputs: {} }; },
    });
    void runner.run();
    await settled();
    runner.reset();
    expect(value.closed).toBe(false);
    finish();
    await settled();
    expect(value.close).toHaveBeenCalledTimes(1);
  });

  it('is never closed when it is one of the sources', async () => {
    const source = bitmap();
    const { runner, dispose } = setup(({ sources }) => ({ outputs: { out: sources.image ?? bitmap() } }));
    runner.setSources({ image: source });
    await runner.run();
    runner.setSources(undefined);
    await runner.run();
    runner.drawn(runner.state);
    runner.dispose();
    expect(source.closed).toBe(false);
    expect(dispose).toHaveBeenCalledTimes(1);
  });
});
