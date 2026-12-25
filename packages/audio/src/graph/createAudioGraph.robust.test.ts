import { describe, expect, it } from 'vitest';
import { createFakeAudioContext } from '../testing/fakeAudioContext';
import { harness, testNode } from '../testing/graphHarness';
import { allPaths } from '../testing/graphWalk';
import { createAudioGraph } from './createAudioGraph';
import { createOscillatorNode } from './sources';

describe('createAudioGraph options', () => {
  it('refuses a fadeMs that is not finite or is negative', () => {
    const ctx = createFakeAudioContext();
    for (const fadeMs of [NaN, Infinity, -Infinity, -1]) {
      expect(() => createAudioGraph(ctx as never, ctx.destination as never, { fadeMs })).toThrow(RangeError);
    }
    expect(() => createAudioGraph(ctx as never, ctx.destination as never, { fadeMs: 0 })).not.toThrow();
  });
});

const failing = (ctx: Parameters<typeof testNode>[0]) => {
  const n = testNode(ctx, [], true);
  n.start.mockImplementation(() => { throw new Error('boom'); });
  return n;
};

describe('createAudioGraph sources whose start throws', () => {
  it('an oscillator refuses a non-finite frequency when it is built', () => {
    const ctx = createFakeAudioContext();
    for (const frequency of [NaN, Infinity]) {
      expect(() => createOscillatorNode(ctx as never, { frequency })).toThrow(RangeError);
    }
  });

  it('start starts every other source, then rethrows, and the failed one is not marked running', () => {
    const { ctx, graph } = harness();
    const bad = failing(ctx);
    const good = testNode(ctx, [], true);
    graph.add('bad', bad.def);
    graph.add('good', good.def);
    expect(() => graph.start()).toThrow('boom');
    expect(good.start).toHaveBeenCalledTimes(1);
    expect(graph.isPlaying()).toBe(true);
    graph.stop();
    bad.start.mockImplementation(() => {});
    graph.start();
    expect(bad.start).toHaveBeenCalledTimes(2);
    expect(bad.stop).not.toHaveBeenCalled();
  });

  it('a start while playing tries again each source whose start threw, and only those', () => {
    const { ctx, graph } = harness();
    const bad = failing(ctx);
    const good = testNode(ctx, [], true);
    graph.add('bad', bad.def);
    graph.add('good', good.def);
    expect(() => graph.start()).toThrow('boom');
    expect(() => graph.start()).toThrow('boom');
    expect(bad.start).toHaveBeenCalledTimes(2);
    bad.start.mockImplementation(() => {});
    graph.start();
    expect(bad.start).toHaveBeenCalledTimes(3);
    graph.start();
    expect(bad.start).toHaveBeenCalledTimes(3);
    expect(good.start).toHaveBeenCalledTimes(1);
  });

  it('a replace whose new source throws on start still fades the old def out', async () => {
    const { ctx, graph, settle } = harness();
    const old = testNode(ctx, [], true);
    graph.add('s', old.def);
    graph.start();
    expect(() => graph.replace('s', failing(ctx).def)).toThrow('boom');
    settle();
    expect(old.dispose).toHaveBeenCalledTimes(1);
    await expect(graph.settled()).resolves.toBeUndefined();
  });

  it('apply goes on past a source whose start throws, then rethrows', () => {
    const { ctx, graph } = harness();
    graph.start();
    expect(() => graph.apply([
      { kind: 'add', id: 'bad', def: failing(ctx).def },
      { kind: 'connect', from: 'bad', to: { output: true } },
      { kind: 'add', id: 'next', def: testNode(ctx, [], true).def },
    ])).toThrow('boom');
    expect(graph.ids()).toEqual(['bad', 'next']);
  });
});

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('createAudioGraph settling on a connection', () => {
  it('settled waits for a new connection to finish fading in', async () => {
    const { ctx, graph, step } = harness();
    graph.add('a', testNode(ctx, []).def);
    graph.connect('a', { output: true });
    let done = false;
    void graph.settled().then(() => { done = true; });
    await tick();
    expect(done).toBe(false);
    step();
    await tick();
    expect(done).toBe(true);
  });

  it('a connection closed while it fades in settles once the close lands', async () => {
    const { ctx, graph, settle } = harness();
    graph.add('a', testNode(ctx, []).def);
    graph.connect('a', { output: true });
    graph.disconnect('a', { output: true });
    settle();
    await expect(graph.settled()).resolves.toBeUndefined();
  });
});

describe('createAudioGraph a def held twice', () => {
  it('replace refuses the def the node already plays, or one it is still fading out', () => {
    const { ctx, graph, settle } = harness();
    const a = testNode(ctx, [], true);
    const b = testNode(ctx, [], true);
    graph.add('n', a.def);
    graph.start();
    expect(() => graph.replace('n', a.def)).toThrow(/already in a graph/);
    graph.replace('n', b.def);
    expect(() => graph.replace('n', a.def)).toThrow(/already in a graph/);
    settle();
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(b.dispose).not.toHaveBeenCalled();
    graph.replace('n', a.def);
  });

  it('add refuses a def another node holds, and apply refuses it before changing anything', () => {
    const { ctx, graph } = harness();
    const a = testNode(ctx);
    graph.add('a', a.def);
    expect(() => graph.add('b', a.def)).toThrow(/already in a graph/);
    const c = testNode(ctx).def;
    expect(() => graph.apply([
      { kind: 'add', id: 'c', def: c },
      { kind: 'add', id: 'd', def: c },
    ])).toThrow(/already in a graph/);
    expect(graph.ids()).toEqual(['a']);
  });

  it('a second graph refuses a def the first holds, until the first releases it', () => {
    const { ctx, graph, settle } = harness();
    const other = createAudioGraph(ctx as never, ctx.destination as never, { fadeMs: 0 });
    const a = testNode(ctx, [], true);
    const b = testNode(ctx, [], true);
    graph.add('n', a.def);
    graph.start();
    expect(() => other.add('m', a.def)).toThrow(/already in a graph/);
    expect(() => other.check([{ kind: 'add', id: 'm', def: a.def }])).toThrow(/already in a graph/);
    other.add('m', b.def);
    expect(() => other.replace('m', a.def)).toThrow(/already in a graph/);
    graph.replace('n', testNode(ctx, [], true).def);
    expect(() => other.add('k', a.def)).toThrow(/already in a graph/);
    settle();
    expect(a.dispose).toHaveBeenCalledTimes(1);
    other.add('k', a.def);
    expect(() => graph.add('x', a.def)).toThrow(/already in a graph/);
    other.dispose();
    graph.add('x', a.def);
    graph.add('y', b.def);
  });

  it('a def whose dispose throws is still freed once it is released', () => {
    const { ctx, graph } = harness({ running: false });
    const a = testNode(ctx);
    a.dispose.mockImplementation(() => { throw new Error('dispose'); });
    graph.add('a', a.def);
    expect(() => graph.remove('a')).toThrow('dispose');
    expect(() => graph.add('b', a.def)).not.toThrow();
  });

  it('a def whose add failed to attach is not held', () => {
    const { ctx, graph } = harness();
    const a = testNode(ctx);
    const createGain = ctx.createGain;
    ctx.createGain = () => { throw new Error('wire'); };
    expect(() => graph.add('a', a.def)).toThrow('wire');
    ctx.createGain = createGain;
    expect(() => graph.add('a', a.def)).not.toThrow();
  });
});

describe('createAudioGraph check on a set patch', () => {
  it('refuses a value or ramp a set would refuse, and apply changes nothing', () => {
    const { ctx, graph } = harness();
    for (const bad of [{ value: NaN }, { value: 1, rampMs: Infinity }]) {
      const patches = [
        { kind: 'add', id: 'g', def: testNode(ctx).def },
        { kind: 'set', id: 'g', param: 'level', ...bad },
      ] as const;
      expect(() => graph.check(patches)).toThrow(RangeError);
      expect(() => graph.apply(patches)).toThrow(RangeError);
      expect(graph.ids()).toEqual([]);
    }
  });
});

describe('createAudioGraph connections that cannot be wired', () => {
  it('leave no edge behind, so settling, disconnect, and a later connect still work', async () => {
    const { ctx, graph, settle, dest } = harness();
    const src = testNode(ctx, [], true);
    graph.add('src', src.def);
    const createGain = ctx.createGain;
    ctx.createGain = () => { throw new Error('wire'); };
    expect(() => graph.connect('src', { output: true })).toThrow('wire');
    ctx.createGain = createGain;
    const settled = graph.settled();
    settle();
    await expect(settled).resolves.toBeUndefined();
    expect(() => graph.disconnect('src', { output: true })).not.toThrow();
    graph.connect('src', { output: true });
    expect(allPaths(src.output, dest)).toHaveLength(1);
    expect(() => graph.dispose()).not.toThrow();
  });
});
