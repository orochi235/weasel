import { describe, expect, it } from 'vitest';
import {
  createFakeAudioContext, type FakeBiquad, type FakeCompressor, type FakeConvolver, type FakeDelay,
  type FakeGain, type FakeNode, type FakePanner,
} from '../testing/fakeAudioContext';
import { allPaths } from '../testing/graphWalk';
import {
  createCompressorNode, createGainNode, createMixNode, createPanNode, createDelayNode, createFilterNode, createReverbNode,
} from './processors';
import { createAudioGraph } from './createAudioGraph';

const FADE = 10;

const setup = () => {
  const ctx = createFakeAudioContext();
  ctx.state = 'running';
  return ctx as never as ReturnType<typeof createFakeAudioContext> & BaseAudioContext;
};

describe('gain and pan', () => {
  it('expose their one param', () => {
    const ctx = setup();
    const g = createGainNode(ctx, { gain: 0.5 });
    const gain = g.output as never as FakeGain;
    expect(gain.gain.value).toBe(0.5);
    expect(g.inputs.in).toBe(g.output);
    g.params.gain(1, FADE);
    expect(gain.gain.ramps).toEqual([{ value: 1, at: FADE / 1000 }]);

    const p = createPanNode(ctx, { pan: -0.5 });
    const pan = p.output as never as FakePanner;
    expect(pan.pan.value).toBe(-0.5);
    p.params.pan(0.5, FADE);
    expect(pan.pan.ramps).toEqual([{ value: 0.5, at: FADE / 1000 }]);
  });

  it('anchor a ramp before the first render at their starting value', () => {
    // Proxy for a real param, whose `value` does not follow `setValueAtTime` until it renders.
    const ctx = setup();
    const make = ctx.createGain.bind(ctx);
    ctx.createGain = (() => {
      const g = make();
      g.gain.setValueAtTime = (value: number, at: number) => { g.gain.holds.push({ value, at }); return g.gain; };
      return g;
    }) as never;
    const g = createGainNode(ctx, { gain: 0.5 });
    g.params.gain(1, 15);
    const gain = (g.output as never as FakeGain).gain;
    expect(gain.holds.at(-1)).toEqual({ value: 0.5, at: 0 });
    expect(gain.ramps).toEqual([{ value: 1, at: 0.015 }]);
  });

  it('default to unity gain and center pan', () => {
    const ctx = setup();
    expect((createGainNode(ctx, {}).output as never as FakeGain).gain.value).toBe(1);
    expect((createPanNode(ctx, {}).output as never as FakePanner).pan.value).toBe(0);
  });

  it('retargets a ramp in flight from where it is (proxy: the fake does not evaluate ramps)', () => {
    const ctx = setup();
    const g = createGainNode(ctx, {});
    const param = (g.output as never as FakeGain).gain;
    g.params.gain(0.2, FADE);
    ctx._advance(5);
    const before = param.value;
    param.holds.length = 0;
    g.params.gain(0.8, FADE);
    expect(param.holds).toEqual([{ value: before, at: 0.005 }]);
    expect(param.ramps.at(-1)).toEqual({ value: 0.8, at: 0.015 });
    expect(param.cancels.at(-1)).toBe(0.005);
  });
});

describe('mix', () => {
  it('has one port and one level per input', () => {
    const ctx = setup();
    const m = createMixNode(ctx, { inputs: ['a', 'b'] });
    expect(Object.keys(m.inputs)).toEqual(['a', 'b']);
    expect(Object.keys(m.params)).toEqual(['a', 'b']);
    const a = m.inputs.a as never as FakeGain;
    const b = m.inputs.b as never as FakeGain;
    expect(a.gain.value).toBe(1);
    m.params.b(0.3, 0);
    expect(b.gain.value).toBe(0.3);
    expect(a.gain.holds).toEqual([]);
    expect(allPaths(a, m.output as never as FakeNode)).toHaveLength(1);
    expect(allPaths(b, m.output as never as FakeNode)).toHaveLength(1);
  });

  it('throws on no inputs', () => {
    expect(() => createMixNode(setup(), { inputs: [] })).toThrow(/@weasel-js\/audio: /);
  });

  it('throws on a duplicate input name', () => {
    const make = () => createMixNode(setup(), { inputs: ['a', 'b', 'a'] });
    expect(make).toThrow(RangeError);
    expect(make).toThrow(/^@weasel-js\/audio: .*"a"/);
  });
});

describe('the effect adapters', () => {
  it('map delay params onto the effect', () => {
    const ctx = setup();
    const d = createDelayNode(ctx, {});
    expect(Object.keys(d.inputs)).toEqual(['in']);
    const input = d.inputs.in as never as FakeNode;
    const dry = input.connectedTo[0] as never as FakeGain;
    const delay = input.connectedTo[1] as never as FakeDelay;
    const wet = delay.connectedTo[0] as never as FakeGain;
    const loop = delay.connectedTo[1] as never as FakeGain;

    d.params.time(500, 0);
    expect(delay.delayTime.value).toBe(0.5);
    d.params.feedback(0.5, 0);
    expect(loop.gain.value).toBe(0.5);
    d.params.mix(1, 0);
    expect(wet.gain.value).toBe(1);
    expect(dry.gain.value).toBe(0);
    expect(() => d.params.feedback(1, 0)).toThrow(RangeError);
  });

  it('lets a delay with no maxTime take any time up to 2000 ms', () => {
    const d = createDelayNode(setup(), { time: 300 });
    expect(() => d.params.time(2000, 0)).not.toThrow();
    expect(() => createDelayNode(setup(), { time: 3000 }).params.time(3000, 0)).not.toThrow();
  });

  it('map filter params onto the biquad', () => {
    const ctx = setup();
    const f = createFilterNode(ctx, { type: 'peaking' });
    const biquad = f.inputs.in as never as FakeBiquad;
    expect(f.output).toBe(f.inputs.in);
    f.params.frequency(1200, 0);
    f.params.Q(4, 0);
    f.params.gain(6, FADE);
    expect(biquad.frequency.value).toBe(1200);
    expect(biquad.Q.value).toBe(4);
    expect(biquad.gain.ramps).toEqual([{ value: 6, at: FADE / 1000 }]);
  });

  it('map compressor attack and release from ms to seconds', () => {
    const ctx = setup();
    const c = createCompressorNode(ctx, {});
    const comp = c.inputs.in as never as FakeCompressor;
    const makeup = c.output as never as FakeGain;
    c.params.attack(20, 0);
    c.params.release(250, 0);
    c.params.threshold(-30, 0);
    c.params.knee(10, 0);
    c.params.ratio(8, 0);
    c.params.makeup(2, 0);
    expect(comp.attack.value).toBeCloseTo(0.02);
    expect(comp.release.value).toBeCloseTo(0.25);
    expect(comp.threshold.value).toBe(-30);
    expect(comp.knee.value).toBe(10);
    expect(comp.ratio.value).toBe(8);
    expect(makeup.gain.value).toBe(2);
  });

  it('forwards dispose: a delay node disconnects its feedback loop', () => {
    const ctx = setup();
    const d = createDelayNode(ctx, {});
    const delay = (d.inputs.in as never as FakeNode).connectedTo[1] as never as FakeDelay;
    const loop = delay.connectedTo[1];
    expect(loop.connectedTo).toContain(delay);
    d.dispose!();
    expect(loop.connectedTo).toHaveLength(0);
  });

  it('restores delay feedback after removing and reattaching the definition', () => {
    const ctx = setup();
    const graph = createAudioGraph(ctx, ctx.destination as never, { fadeMs: 0 });
    const delayDef = createDelayNode(ctx, { feedback: 0.5 });
    const delay = (delayDef.inputs.in as never as FakeNode).connectedTo[1] as never as FakeDelay;
    const loop = delay.connectedTo[1] as FakeGain;
    graph.add('d', delayDef);
    graph.apply([{ kind: 'remove', id: 'd' }, { kind: 'add', id: 'e', def: delayDef }]);
    expect(loop.connectedTo).toEqual([delay]);
    expect(loop.gain.value).toBe(0.5);
    graph.remove('e');
    expect(loop.connectedTo).toEqual([]);
    const other = createAudioGraph(ctx, ctx.destination as never, { fadeMs: 0 });
    other.add('d', delayDef);
    expect(loop.connectedTo).toEqual([delay]);
    other.dispose();
    graph.dispose();
  });

  it('leaves dispose unset for an effect without one', () => {
    expect(createFilterNode(setup(), {}).dispose).toBeUndefined();
  });
});

describe('createReverbNode', () => {
  const convolverOf = (def: ReturnType<typeof createReverbNode>) =>
    (def.inputs.in as never as FakeNode).connectedTo[1] as never as FakeConvolver;

  it('builds its impulse from seconds, defaulting to 2', () => {
    const ctx = setup();
    expect((convolverOf(createReverbNode(ctx, { seconds: 1 })).buffer as { duration: number }).duration).toBe(1);
    expect((convolverOf(createReverbNode(ctx, {})).buffer as { duration: number }).duration).toBe(2);
  });

  it('uses a given impulse as is, and maps mix', () => {
    const ctx = setup();
    const impulse = ctx.createBuffer(1, 100, 48000);
    const r = createReverbNode(ctx, { impulse: impulse as never, mix: 0 });
    expect(convolverOf(r).buffer).toBe(impulse);
    const input = r.inputs.in as never as FakeNode;
    r.params.mix(0.25, 0);
    expect((input.connectedTo[0] as never as FakeGain).gain.value).toBe(0.75);
  });
});

describe('a graph check on a built-in param', () => {
  const graphOn = () => {
    const ctx = setup();
    const graph = createAudioGraph(ctx, ctx.destination as never, { fadeMs: FADE });
    return { ctx, graph };
  };

  it('refuses a value a delay or reverb param refuses, before any patch lands', () => {
    const { ctx, graph } = graphOn();
    const amp = createGainNode(ctx);
    graph.add('amp', amp);
    graph.add('delay', createDelayNode(ctx));
    graph.add('verb', createReverbNode(ctx, { seconds: 0.1 }));
    const gain = amp.output as never as FakeGain;
    for (const bad of [
      { id: 'delay', param: 'time', value: 2500 },
      { id: 'delay', param: 'feedback', value: 1 },
      { id: 'delay', param: 'mix', value: 2 },
      { id: 'verb', param: 'mix', value: -0.5 },
    ]) {
      const patches = [
        { kind: 'set', id: 'amp', param: 'gain', value: 0.25 },
        { kind: 'set', ...bad },
      ] as const;
      expect(() => graph.check(patches)).toThrow(RangeError);
      expect(() => graph.apply(patches)).toThrow(RangeError);
      expect(gain.gain.ramps).toEqual([]);
    }
    graph.check([{ kind: 'set', id: 'delay', param: 'time', value: 2000 }]);
  });

  it('refuses a compressor write past the range the node runs', () => {
    const { ctx, graph } = graphOn();
    const comp = createCompressorNode(ctx);
    graph.add('comp', comp);
    for (const [param, value] of [['release', 2000], ['attack', -1], ['ratio', 0.5], ['knee', 41], ['threshold', 1]] as const) {
      expect(() => graph.check([{ kind: 'set', id: 'comp', param, value }])).toThrow(RangeError);
    }
    const patch = { kind: 'set', id: 'comp', param: 'ratio', value: 25 } as const;
    expect(() => graph.set('comp', 'ratio', 25)).toThrow(RangeError);
    expect(() => graph.check([patch])).toThrow(RangeError);
    expect(() => graph.apply([patch])).toThrow(RangeError);
    expect(() => comp.params.ratio(25, 0)).toThrow(RangeError);
    graph.check([{ kind: 'set', id: 'comp', param: 'release', value: 1000 }, { kind: 'set', id: 'comp', param: 'makeup', value: 4 }]);
  });

  it('checks a node added or replaced earlier in the same batch', () => {
    const { ctx, graph } = graphOn();
    graph.add('fx', createGainNode(ctx));
    expect(() => graph.check([
      { kind: 'add', id: 'd', def: createDelayNode(ctx, { maxTime: 500 }) },
      { kind: 'set', id: 'd', param: 'time', value: 600 },
    ])).toThrow(RangeError);
    expect(() => graph.check([
      { kind: 'replace', id: 'fx', def: createDelayNode(ctx) },
      { kind: 'set', id: 'fx', param: 'feedback', value: -1 },
    ])).toThrow(RangeError);
  });

  it('passes the graph fade as the ramp when a set gives none', () => {
    const { ctx, graph } = graphOn();
    const seen: number[] = [];
    const def = { ...createGainNode(ctx), checkParam: (_p: string, _v: number, rampMs: number) => { seen.push(rampMs); } };
    graph.add('g', def);
    graph.check([{ kind: 'set', id: 'g', param: 'gain', value: 1 }, { kind: 'set', id: 'g', param: 'gain', value: 1, rampMs: 3 }]);
    expect(seen).toEqual([FADE, 3]);
  });
});
