import { describe, expect, it, vi } from 'vitest';
import type { EffectPipeline, EffectStage } from '../types';
import { createPass } from './pass';
import { runPipeline } from './runPipeline';

import type { EffectEvaluators } from './types';

const num = (id: string) => ({ id, type: 'number' });
const stage = (id: string, type: string, inputs: string[] = [], outputs: string[] = ['out'], extra: Partial<EffectStage> = {}): EffectStage => ({
  id, title: id, type, inputs: inputs.map(num), outputs: outputs.map(num), ...extra,
});
const wire = (from: string, to: string, fromPort = 'out', toPort = 'in') => ({ from: { stage: from, port: fromPort }, to: { stage: to, port: toPort } });

/** Numbers through: a source of 2, a doubler, an adder, and a sign test. */
const EVAL: EffectEvaluators = {
  two: () => ({ outputs: { out: 2 } }),
  double: ({ inputs }) => ({ outputs: { out: (inputs.in as number) * 2 } }),
  add: ({ inputs, params }) => ({ outputs: { out: (inputs.in as number) + (params.by as number) } }),
  sign: ({ inputs }) => {
    const v = inputs.in as number;
    return v > 0 ? { outputs: { pos: v }, taken: 'pos' } : { outputs: { neg: v }, taken: 'neg' };
  },
  fail: () => { throw new Error('broke'); },
  clock: ({ time }) => ({ outputs: { out: time } }),
  given: ({ sources }) => ({ outputs: { out: sources.n } }),
};

describe('runPipeline', () => {
  it('fails a stage whose type names an Object.prototype member as having no evaluator', async () => {
    const run = await runPipeline({ stages: [stage('a', 'toString')], wires: [] }, { evaluators: {} });
    expect(run.stages.a).toMatchObject({ error: 'no evaluator for type "toString"' });
  });

  it('feeds an input port named for an Object.prototype member, bypassed or not', async () => {
    const p: EffectPipeline = {
      stages: [stage('src', 'two'), stage('dbl', 'double', ['constructor']), stage('skip', 'double', ['toString'], ['out'], { bypassed: true })],
      wires: [wire('src', 'dbl', 'out', 'constructor'), wire('src', 'skip', 'out', 'toString')],
    };
    const evaluators = { ...EVAL, double: ({ inputs }: { inputs: Readonly<Record<string, unknown>> }) => ({ outputs: { out: (inputs['constructor'] as number) * 2 } }) };
    const run = await runPipeline(p, { evaluators });
    expect(run.stages.dbl!.values).toEqual({ out: '4' });
    expect(run.stages.skip!.values).toEqual({ out: '2' });
  });


  it('evaluates stages in order, feeding each its wired inputs and its params, and shows each value', async () => {
    const p: EffectPipeline = {
      stages: [
        stage('add', 'add', ['in'], ['out'], { params: [{ id: 'by', label: 'by', value: '1', control: { kind: 'number', value: 1 } }] }),
        stage('dbl', 'double', ['in']),
        stage('src', 'two'),
      ],
      wires: [wire('src', 'dbl'), wire('dbl', 'add')],
    };
    const run = await runPipeline(p, { evaluators: EVAL });
    expect(run.stages.src!.values).toEqual({ out: '2' });
    expect(run.stages.dbl!.values).toEqual({ out: '4' });
    expect(run.stages.add!.values).toEqual({ out: '5' });
    expect(run.stages.add!.cost).toBeGreaterThanOrEqual(0);
  });

  it('records the output a decision took, and skips the stages its other output feeds', async () => {
    const p: EffectPipeline = {
      stages: [stage('src', 'two'), stage('test', 'sign', ['in'], ['pos', 'neg']), stage('up', 'double', ['in']), stage('down', 'double', ['in'])],
      wires: [wire('src', 'test'), wire('test', 'up', 'pos'), wire('test', 'down', 'neg')],
    };
    const run = await runPipeline(p, { evaluators: EVAL });
    expect(run.stages.test!.taken).toBe('pos');
    expect(run.stages.up!.values).toEqual({ out: '4' });
    expect(run.stages.down).toBeUndefined();
  });

  it('skips a stage whose inputs nothing reaches, and runs one with no inputs at all', async () => {
    const p: EffectPipeline = { stages: [stage('lone', 'double', ['in']), stage('src', 'two')], wires: [] };
    const run = await runPipeline(p, { evaluators: EVAL });
    expect(Object.keys(run.stages)).toEqual(['src']);
  });

  it('passes a bypassed stage\'s first input of each output\'s type through, evaluating nothing', async () => {
    const double = vi.fn(EVAL.double!);
    const p: EffectPipeline = {
      stages: [stage('src', 'two'), stage('dbl', 'double', ['in'], ['out'], { bypassed: true }), stage('after', 'double', ['in'])],
      wires: [wire('src', 'dbl'), wire('dbl', 'after')],
    };
    const run = await runPipeline(p, { evaluators: { ...EVAL, double } });
    expect(run.stages.dbl).toEqual({ values: { out: '2' } });
    expect(run.stages.after!.values).toEqual({ out: '4' });
    expect(double).toHaveBeenCalledTimes(1);
  });

  it('records a throwing stage\'s error and leaves what it feeds unreached', async () => {
    const p: EffectPipeline = { stages: [stage('src', 'two'), stage('bad', 'fail', ['in']), stage('after', 'double', ['in'])], wires: [wire('src', 'bad'), wire('bad', 'after')] };
    const run = await runPipeline(p, { evaluators: EVAL });
    expect(run.stages.bad!.error).toBe('broke');
    expect(run.stages.bad!.cost).toBeGreaterThanOrEqual(0);
    expect(run.stages.after).toBeUndefined();
  });

  it('fails a stage whose type has no evaluator', async () => {
    const run = await runPipeline({ stages: [stage('x', 'mystery')], wires: [] }, { evaluators: EVAL });
    expect(run.stages.x!.error).toMatch(/mystery/);
  });

  it('never runs the stages of a cycle', async () => {
    const p: EffectPipeline = {
      stages: [stage('src', 'two'), stage('a', 'double', ['in', 'back']), stage('b', 'double', ['in'])],
      wires: [wire('src', 'a'), wire('a', 'b'), wire('b', 'a', 'out', 'back')],
    };
    const run = await runPipeline(p, { evaluators: EVAL });
    expect(Object.keys(run.stages)).toEqual(['src']);
  });

  it('hands every evaluator the time and the sources', async () => {
    const p: EffectPipeline = { stages: [stage('t', 'clock'), stage('g', 'given')], wires: [] };
    const run = await runPipeline(p, { evaluators: EVAL, time: 1.5, sources: { n: 7 } });
    expect(run.stages.t!.values).toEqual({ out: '1.5' });
    expect(run.stages.g!.values).toEqual({ out: '7' });
  });

  it('disposes every value and resolves its run when one disposer throws, reporting the throw', async () => {
    const report = vi.spyOn(globalThis, 'queueMicrotask').mockImplementation(() => {});
    const disposed: unknown[] = [];
    const dispose = (v: unknown) => {
      disposed.push(v);
      if (v === 2) throw new Error('stuck');
    };
    const p: EffectPipeline = { stages: [stage('a', 'two'), stage('b', 'double', ['in'])], wires: [wire('a', 'b')] };
    const run = await runPipeline(p, { evaluators: EVAL, kinds: { number: { dispose } } });
    const reported = report.mock.calls.length;
    report.mockRestore();
    expect(run.stages.b!.values).toEqual({ out: '4' });
    expect(disposed).toEqual([2, 4]);
    expect(reported).toBe(1);
  });

  it('shows, previews, and then disposes each value it made through its kind, but never a source', async () => {
    const shown = { kind: 'bitmap' } as unknown as ImageBitmap;
    const dispose = vi.fn();
    const source = 3;
    const p: EffectPipeline = { stages: [stage('g', 'given'), stage('dbl', 'double', ['in'])], wires: [wire('g', 'dbl')] };
    const run = await runPipeline(p, {
      evaluators: EVAL,
      sources: { n: source },
      kinds: { number: { show: (v) => `#${v as number}`, preview: () => shown, dispose } },
    });
    expect(run.stages.dbl).toMatchObject({ values: { out: '#6' }, previews: { out: shown } });
    expect(dispose.mock.calls).toEqual([[6]]);
  });

  it('shows and previews what reached a stage with no outputs, on its inputs', async () => {
    const shown = { kind: 'bitmap' } as unknown as ImageBitmap;
    const p: EffectPipeline = { stages: [stage('src', 'two'), stage('end', 'sink', ['in'], [])], wires: [wire('src', 'end')] };
    const run = await runPipeline(p, { evaluators: { ...EVAL, sink: () => ({ outputs: {} }) }, kinds: { number: { preview: () => shown } } });
    expect(run.stages.end).toMatchObject({ values: { in: '2' }, previews: { in: shown } });
  });

  it('rejects once its signal aborts, and evaluates nothing after', async () => {
    const controller = new AbortController();
    const after = vi.fn(EVAL.double!);
    const p: EffectPipeline = { stages: [stage('src', 'two'), stage('dbl', 'double', ['in'])], wires: [wire('src', 'dbl')] };
    const pending = runPipeline(p, {
      evaluators: { ...EVAL, two: () => { controller.abort(); return { outputs: { out: 2 } }; }, double: after },
      signal: controller.signal,
    });
    await expect(pending).rejects.toThrow();
    expect(after).not.toHaveBeenCalled();
  });
  it('marks only the stage whose kind\'s preview rejects, closing the previews it made for that stage and still feeding what follows', async () => {
    const close = vi.fn();
    const dispose = vi.fn();
    const two = (id: string, extra: Partial<EffectStage> = {}): EffectStage => ({
      id, title: id, type: 'pair', inputs: [num('in')], outputs: [num('a'), { id: 'b', type: 'bad' }], ...extra,
    });
    const p: EffectPipeline = {
      stages: [stage('src', 'two'), two('pair'), two('skip', { bypassed: true }), stage('after', 'double', ['in'])],
      wires: [wire('src', 'pair'), wire('src', 'skip'), wire('pair', 'after', 'a', 'in')],
    };
    const run = await runPipeline(p, {
      evaluators: { ...EVAL, pair: () => ({ outputs: { a: 1, b: 2 } }) },
      kinds: { number: { preview: () => ({ close }) as unknown as ImageBitmap, dispose }, bad: { preview: () => Promise.reject(new Error('no bitmap')) } },
    });
    expect(run.stages.pair).toMatchObject({ error: 'no bitmap' });
    expect(run.stages.after!.values).toEqual({ out: '2' });
    expect(run.stages.src!.previews?.out).toBeDefined();
    expect(close).toHaveBeenCalledTimes(1);
    expect(dispose.mock.calls).toEqual([[2], [1]]);
  });

  it('keeps a shared bitmap when a later stage cannot show all its ports', async () => {
    const close = vi.fn();
    const shared = { close } as unknown as ImageBitmap;
    const run = await runPipeline({
      stages: [stage('src', 'two'), {
        id: 'pair', title: 'pair', type: 'pair', inputs: [num('in')],
        outputs: [num('a'), { id: 'b', type: 'bad' }],
      }],
      wires: [wire('src', 'pair')],
    }, {
      evaluators: { ...EVAL, pair: () => ({ outputs: { a: 1, b: 2 } }) },
      kinds: { number: { preview: () => shared }, bad: { preview: () => { throw new Error('no bitmap'); } } },
    });
    expect(run.stages.pair?.error).toBe('no bitmap');
    expect(run.stages.src?.previews?.out).toBe(shared);
    expect(close).not.toHaveBeenCalled();
  });

  it('fails a stage whose kind\'s show throws, bypassed or not', async () => {
    const p: EffectPipeline = {
      stages: [stage('src', 'two'), stage('skip', 'double', ['in'], ['out'], { bypassed: true })],
      wires: [wire('src', 'skip')],
    };
    let calls = 0;
    const run = await runPipeline(p, { evaluators: EVAL, kinds: { number: { show: () => { if (calls++ > 0) throw new Error('no text'); return 'x'; } } } });
    expect(run.stages.skip).toMatchObject({ error: 'no text' });
  });

  it('hands a many input every reached wire\'s value, in wire order', async () => {
    const sum = { id: 'sum', title: 'sum', type: 'sum', inputs: [{ id: 'in', type: 'number', many: true }], outputs: [num('out')] };
    const p: EffectPipeline = {
      stages: [stage('a', 'two'), stage('b', 'given'), stage('c', 'fail'), sum, { ...sum, id: 'skip', bypassed: true }],
      wires: [wire('a', 'sum'), wire('c', 'sum'), wire('b', 'sum'), wire('b', 'skip'), wire('a', 'skip')],
    };
    const seen: unknown[] = [];
    const run = await runPipeline(p, {
      evaluators: { ...EVAL, sum: ({ inputs }) => { seen.push(inputs.in); return { outputs: { out: (inputs.in as number[]).reduce((x, y) => x + y, 0) } }; } },
      sources: { n: 5 },
    });
    expect(seen).toEqual([[2, 5]]);
    expect(run.stages.sum!.values).toEqual({ out: '7' });
    expect(run.stages.skip!.values).toEqual({ out: '5' });
  });
});

it('rejects an aborted run that has no stages to evaluate', async () => {
  await expect(runPipeline({ stages: [], wires: [] }, {
    evaluators: {}, signal: AbortSignal.abort(),
  })).rejects.toMatchObject({ name: 'AbortError' });
});

it('steps dependent stages in order when both steps are requested together', async () => {
  const pass = createPass({
    stages: [stage('source', 'two'), stage('sink', 'double', ['in'])],
    wires: [wire('source', 'sink')],
  }, { evaluators: EVAL });
  expect(await Promise.all([pass.step(), pass.step()])).toEqual(['source', 'sink']);
  pass.dispose();
});

it('releases values made by an evaluator that settles after disposal, the abandoned step rejecting', async () => {
  const dispose = vi.fn();
  const pass = createPass({ stages: [stage('source', 'two')], wires: [] }, {
    evaluators: EVAL, kinds: { number: { dispose } },
  });
  const step = pass.step();
  await Promise.resolve();
  pass.dispose();
  await expect(step).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
  expect(dispose).toHaveBeenCalledExactlyOnceWith(2);
  await expect(pass.step()).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
});

it('rejects a step still queued when its pass is disposed, evaluating nothing', async () => {
  const two = vi.fn(EVAL.two!);
  const pass = createPass({ stages: [stage('source', 'two')], wires: [] }, { evaluators: { two } });
  const step = pass.step();
  pass.dispose();
  await expect(step).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
  expect(two).not.toHaveBeenCalled();
});

it('answers no stage for a step after a finished pass is disposed', async () => {
  const pass = createPass({ stages: [stage('source', 'two')], wires: [] }, { evaluators: EVAL });
  expect(await pass.step()).toBe('source');
  pass.dispose();
  expect(await pass.step()).toBeUndefined();
});

it('neither shows nor previews what an evaluator hands back after its pass is abandoned', async () => {
  const kind = { show: vi.fn(() => 'x'), preview: vi.fn(() => undefined), dispose: vi.fn() };
  let settle!: () => void;
  const gate = new Promise<void>((r) => { settle = r; });
  const pass = createPass({ stages: [stage('source', 'two')], wires: [] }, {
    evaluators: { two: async () => { await gate; return { outputs: { out: 2 } }; } }, kinds: { number: kind },
  });
  const step = pass.step();
  await new Promise((r) => setTimeout(r, 0));
  pass.dispose();
  settle();
  await expect(step).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
  expect(kind.show).not.toHaveBeenCalled();
  expect(kind.preview).not.toHaveBeenCalled();
  expect(kind.dispose).toHaveBeenCalledExactlyOnceWith(2);
});

it('stops between ports when its pass is abandoned during a preview, closing the preview it made', async () => {
  const close = vi.fn();
  let settle!: () => void;
  const gate = new Promise<void>((r) => { settle = r; });
  const preview = vi.fn(async () => { await gate; return { close } as unknown as ImageBitmap; });
  const pass = createPass({ stages: [stage('source', 'pair', [], ['a', 'b'])], wires: [] }, {
    evaluators: { pair: () => ({ outputs: { a: 1, b: 2 } }) }, kinds: { number: { preview } },
  });
  const step = pass.step();
  await new Promise((r) => setTimeout(r, 0));
  pass.dispose();
  settle();
  await expect(step).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
  expect(preview).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalledTimes(1);
});

for (const [where, ids] of [['after', ['up', 'down']], ['before', ['down', 'up']]] as const) {
  it(`leaves the signal alone once every reachable stage has run, an untaken sink sorted ${where} the taken one`, async () => {
    let signal!: AbortSignal;
    const pass = createPass({
      stages: [stage('src', 'two'), stage('test', 'sign', ['in'], ['pos', 'neg']), ...ids.map((id) => stage(id, 'sink', ['in'], []))],
      wires: [wire('src', 'test'), wire('test', 'up', 'pos'), wire('test', 'down', 'neg')],
    }, { evaluators: { ...EVAL, sink: (ctx) => { signal = ctx.signal; return { outputs: {} }; } } });
    await pass.step();
    await pass.step();
    expect(await pass.step()).toBe('up');
    pass.dispose();
    expect(signal.aborted).toBe(false);
  });
}

it('skips a sink whose only wire names an input it no longer has', async () => {
  const sink = vi.fn(() => ({ outputs: {} }));
  const run = await runPipeline({
    stages: [stage('src', 'two'), stage('end', 'sink', ['image'], [])], wires: [wire('src', 'end', 'out', 'old')],
  }, { evaluators: { ...EVAL, sink } });
  expect(sink).not.toHaveBeenCalled();
  expect(run.stages.end).toBeUndefined();
});

it('shows an output saved with `many` as the one value it is', async () => {
  const old = { ...stage('src', 'two'), outputs: [{ ...num('out'), many: true }] };
  const run = await runPipeline({ stages: [old], wires: [] }, { evaluators: EVAL });
  expect(run.stages.src).toMatchObject({ values: { out: '2' } });
  expect(run.stages.src!.error).toBeUndefined();
});

for (const types of [['plain', 'held'], ['held', 'plain']] as const) {
  it(`disposes a value put out through a ${types[0]} port and then a ${types[1]} one, once`, async () => {
    const value = {};
    const dispose = vi.fn();
    await runPipeline({
      stages: [{ id: 's', title: 's', type: 'both', outputs: types.map((type, i) => ({ id: `o${i}`, type })) }], wires: [],
    }, { evaluators: { both: () => ({ outputs: { o0: value, o1: value } }) }, kinds: { plain: { show: () => '' }, held: { dispose } } });
    expect(dispose).toHaveBeenCalledExactlyOnceWith(value);
  });
}

it('shows each value that reaches a many-input sink', async () => {
  const show = vi.fn((value: unknown) => String(value));
  const preview = vi.fn();
  const run = await runPipeline({
    stages: [
      stage('a', 'two'), stage('b', 'two'),
      stage('sink', 'given', [], [], { inputs: [{ ...num('in'), many: true }] }),
    ],
    wires: [wire('a', 'sink'), wire('b', 'sink')],
  }, { evaluators: { ...EVAL, given: () => ({ outputs: {} }) }, kinds: { number: { show, preview } } });
  expect(show.mock.calls).toEqual([[2], [2], [2], [2]]);
  expect(preview).toHaveBeenCalledTimes(2);
  expect(run.stages.sink?.values).toEqual({ in: '2, 2' });
});

describe('a value whose preview is the value itself', () => {
  const bitmap = () => ({ close: vi.fn() }) as unknown as ImageBitmap;
  const kindOf = () => ({ preview: (v: unknown) => v as ImageBitmap, dispose: vi.fn((v: unknown) => { (v as ImageBitmap).close(); }) });
  const made = (value: ImageBitmap) => ({ two: () => ({ outputs: { out: value } }) });
  const one: EffectPipeline = { stages: [stage('source', 'two')], wires: [] };

  it('is left open for the caller of runPipeline, who holds it as a preview', async () => {
    const [value, kind] = [bitmap(), kindOf()];
    const run = await runPipeline(one, { evaluators: made(value), kinds: { number: kind } });
    expect(run.stages.source!.previews!.out).toBe(value);
    expect(kind.dispose).not.toHaveBeenCalled();
    expect(value.close).not.toHaveBeenCalled();
  });

  it('is left open for the caller of createPass, while a value with no preview is disposed', async () => {
    const [value, other, kind] = [bitmap(), bitmap(), kindOf()];
    const pass = createPass({ stages: [stage('source', 'two', [], ['out', 'hidden'])], wires: [] }, {
      evaluators: { two: () => ({ outputs: { out: value, hidden: other } }) },
      kinds: { number: { ...kind, preview: (v) => (v === value ? value : undefined) } },
    });
    await pass.step();
    pass.dispose();
    expect(kind.dispose).toHaveBeenCalledExactlyOnceWith(other);
    expect(value.close).not.toHaveBeenCalled();
  });

  it('is disposed once by a run that is aborted', async () => {
    const [value, kind, abort] = [bitmap(), kindOf(), new AbortController()];
    const two: EffectPipeline = { stages: [stage('source', 'two'), stage('end', 'stop', ['in'])], wires: [wire('source', 'end')] };
    const evaluators = { ...made(value), stop: () => { abort.abort(); return { outputs: {} }; } };
    await expect(runPipeline(two, { evaluators, kinds: { number: kind }, signal: abort.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(value.close).toHaveBeenCalledTimes(1);
  });

  it('stays open for the stages after it when a later port\'s preview fails', async () => {
    const value = bitmap();
    const next = vi.fn(() => { expect(value.close).not.toHaveBeenCalled(); return { outputs: {} }; });
    const run = await runPipeline({ stages: [stage('source', 'pair', [], ['a', 'b']), stage('end', 'next', ['in'], [])], wires: [wire('source', 'end', 'a')] }, {
      evaluators: { pair: () => ({ outputs: { a: value, b: 'bad' } }), next },
      kinds: { number: { show: () => '', preview: (v) => { if (v === 'bad') throw new Error('no picture'); return v as ImageBitmap; } } },
      previews: true,
    });
    expect(run.stages.source!.error).toBe('no picture');
    expect(next).toHaveBeenCalledTimes(1);
    expect(run.stages.end!.error).toBeUndefined();
  });
});
