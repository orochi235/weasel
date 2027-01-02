import { describe, expect, it } from 'vitest';
import { createFakeAudioContext } from '../testing/fakeAudioContext';
import { harness, testNode } from '../testing/graphHarness';
import { allPaths } from '../testing/graphWalk';
import { createAudioGraph } from './createAudioGraph';
import { createOscillatorNode } from './sources';
import type { GraphPatch } from './types';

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

describe('edits made from source hooks', () => {
  it('runs an edit from a stop hook after all preflighted patches have landed', () => {
    const { ctx, graph } = harness({ running: false });
    const a = testNode(ctx, [], true);
    const b = testNode(ctx);
    a.stop.mockImplementation(() => graph.remove('b'));
    graph.add('a', a.def);
    graph.add('b', b.def);
    graph.start();
    graph.apply([{ kind: 'remove', id: 'a' }, { kind: 'set', id: 'b', param: 'level', value: 0.5 }]);
    expect(b.level).toHaveBeenCalledWith(0.5, 0);
    expect(graph.ids()).toEqual([]);
  });

  it('refuses to free a definition in a batch from within its own source hook', () => {
    const { ctx, graph } = harness({ running: false });
    const a = testNode(ctx, [], true);
    a.start.mockImplementation(() => {
      expect(() => graph.apply([
        { kind: 'remove', id: 'a' },
        { kind: 'add', id: 'b', def: a.def },
      ])).toThrow(/already in a graph/);
    });
    graph.add('a', a.def);
    graph.start();
    expect(graph.ids()).toEqual(['a']);
    expect(a.dispose).not.toHaveBeenCalled();
  });

  it('does not start a replacement after the old definition stops the graph', () => {
    const { ctx, graph } = harness({ running: false });
    const a = testNode(ctx, [], true);
    const b = testNode(ctx, [], true);
    a.dispose.mockImplementation(() => graph.stop());
    graph.add('a', a.def);
    graph.start();
    graph.replace('a', b.def);
    expect(graph.isPlaying()).toBe(false);
    expect(b.start).not.toHaveBeenCalled();
  });

  it('releases the tap when a source disconnects itself during stop', async () => {
    const { ctx, graph } = harness({ running: false });
    const a = testNode(ctx, [], true);
    a.stop.mockImplementation(() => a.output.disconnect());
    graph.add('a', a.def);
    const tap = graph.tap('a');
    graph.start();
    graph.remove('a');
    expect((tap.node as never as { connectedFrom: unknown[] }).connectedFrom).toHaveLength(0);
    expect(a.dispose).toHaveBeenCalledOnce();
    await expect(graph.settled()).resolves.toBeUndefined();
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

describe('createAudioGraph defs that cannot attach', () => {
  /** A def built on another context, as one kept across a context rebuild is. */
  const foreign = () => testNode(createFakeAudioContext(), ['in'], true);

  it('check and apply refuse a def from another context before anything changes', () => {
    const { ctx, graph, settle, dest } = harness();
    const a = testNode(ctx, [], true);
    graph.add('a', a.def);
    graph.connect('a', { output: true });
    settle();
    const patches = [
      { kind: 'remove', id: 'a' },
      { kind: 'add', id: 'b', def: foreign().def },
    ] as const;
    expect(() => graph.check(patches)).toThrow(/"b" cannot be attached: its output belongs to another context/);
    expect(() => graph.apply(patches)).toThrow(/another context/);
    expect(graph.ids()).toEqual(['a']);
    expect(allPaths(a.output, dest)).toHaveLength(1);
  });

  it('add and replace refuse a def whose input or output cannot be wired, leaving the node playing', async () => {
    const { ctx, graph, settle, dest } = harness();
    const a = testNode(ctx);
    graph.add('a', a.def);
    graph.connect('a', { output: true });
    graph.start();
    settle();
    const input = testNode(ctx);
    input.inputs.in.context = createFakeAudioContext();
    expect(() => graph.add('b', input.def)).toThrow(/input "in" belongs to another context/);
    expect(() => graph.replace('a', foreign().def)).toThrow(/another context/);
    const silent = testNode(ctx);
    silent.output.numberOfOutputs = 0;
    expect(() => graph.replace('a', silent.def)).toThrow(/has no output/);
    const deaf = testNode(ctx);
    deaf.inputs.in.numberOfInputs = 0;
    expect(() => graph.replace('a', deaf.def)).toThrow(/takes no input/);
    expect(allPaths(a.output, dest)).toHaveLength(1);
    await expect(graph.settled()).resolves.toBeUndefined();
    input.inputs.in.context = ctx;
    graph.replace('a', input.def);
  });

  it('a replace whose faders fail partway leaves the old def live, connected and not leaving', async () => {
    const { ctx, graph, settle, dest } = harness();
    const up = testNode(ctx, []);
    const b = testNode(ctx, ['x', 'y']);
    graph.add('up', up.def);
    graph.add('b', b.def);
    graph.connect('up', { node: 'b', port: 'x' });
    graph.connect('b', { output: true });
    settle();
    const createGain = ctx.createGain;
    let calls = 0;
    ctx.createGain = () => {
      calls += 1;
      if (calls === 3) throw new Error('wire');
      return createGain();
    };
    expect(() => graph.replace('b', testNode(ctx, ['x', 'z']).def)).toThrow('wire');
    ctx.createGain = createGain;
    expect(allPaths(up.output, dest)).toHaveLength(1);
    expect(allPaths(up.output, dest)[0]).toContain(b.output);
    await expect(graph.settled()).resolves.toBeUndefined();
    graph.remove('b');
    settle();
    expect(b.dispose).toHaveBeenCalledTimes(1);
  });

  it('an add whose second port fails leaves the first port unwired', () => {
    const { ctx, graph } = harness();
    const n = testNode(ctx, ['x', 'y']);
    const createGain = ctx.createGain;
    const made: ReturnType<typeof createGain>[] = [];
    let calls = 0;
    ctx.createGain = () => {
      calls += 1;
      // 1: out; 2: port x's gain; 3: x's fader; 4: port y's gain; 5: y's fader.
      if (calls === 5) throw new Error('wire');
      const g = createGain();
      made.push(g);
      return g;
    };
    expect(() => graph.add('n', n.def)).toThrow('wire');
    ctx.createGain = createGain;
    expect(graph.has('n')).toBe(false);
    expect(n.inputs.x.connectedFrom).toHaveLength(0);
    expect(n.inputs.y.connectedFrom).toHaveLength(0);
    for (const g of made) expect(g.connectedTo).toHaveLength(0);
    expect(() => graph.add('n', n.def)).not.toThrow();
  });
});

describe('createAudioGraph check frees a def an edit releases at once', () => {
  type Setup = (h: ReturnType<typeof harness>) => { patches: GraphPatch[] };
  /** Whether `check` refuses the batch exactly when calling the methods one by one throws, on a fresh graph each. */
  const agrees = (running: boolean, setup: Setup): boolean => {
    const checked = harness({ running });
    const { patches } = setup(checked);
    let refused = false;
    try {
      checked.graph.check(patches);
    } catch {
      refused = true;
    }
    const called = harness({ running });
    const { patches: same } = setup(called);
    let threw = false;
    try {
      for (const p of same) {
        switch (p.kind) {
          case 'add': called.graph.add(p.id, p.def); break;
          case 'remove': called.graph.remove(p.id); break;
          case 'replace': called.graph.replace(p.id, p.def); break;
          case 'connect': called.graph.connect(p.from, p.to); break;
          case 'disconnect': called.graph.disconnect(p.from, p.to); break;
          case 'set': called.graph.set(p.id, p.param, p.value, p.rampMs); break;
        }
      }
    } catch {
      threw = true;
    }
    expect(refused).toBe(threw);
    return !refused;
  };

  const removeThenAdd = (edge: boolean): Setup => (h) => {
    const a = testNode(h.ctx);
    h.graph.add('a', a.def);
    if (edge) h.graph.connect('a', { output: true });
    h.settle();
    return { patches: [{ kind: 'remove', id: 'a' }, { kind: 'add', id: 'b', def: a.def }] };
  };

  it('a remove then an add of the same def passes when the removal releases at once', () => {
    expect(agrees(true, removeThenAdd(false))).toBe(true);
    expect(agrees(false, removeThenAdd(false))).toBe(true);
    expect(agrees(false, removeThenAdd(true))).toBe(true);
    expect(agrees(true, removeThenAdd(true))).toBe(false);
  });

  it('a replace frees the def it replaces only at a zero fade', () => {
    const replaceThenAdd: Setup = (h) => {
      const a = testNode(h.ctx);
      h.graph.add('n', a.def);
      return { patches: [{ kind: 'replace', id: 'n', def: testNode(h.ctx).def }, { kind: 'add', id: 'm', def: a.def }] };
    };
    expect(agrees(false, replaceThenAdd)).toBe(true);
    expect(agrees(true, replaceThenAdd)).toBe(false);
  });

  it('an edge closing on a timer keeps a removed node\'s def held, and an edge added in the batch does too while fading', () => {
    const closingThenSuspended: Setup = (h) => {
      const a = testNode(h.ctx);
      h.graph.add('a', a.def);
      h.graph.add('b', testNode(h.ctx).def);
      h.graph.connect('b', { node: 'a', port: 'in' });
      h.settle();
      h.graph.disconnect('b', { node: 'a', port: 'in' });
      h.ctx.state = 'suspended';
      return { patches: [{ kind: 'remove', id: 'a' }, { kind: 'add', id: 'c', def: a.def }] };
    };
    expect(agrees(true, closingThenSuspended)).toBe(false);
    const connectedInBatch: Setup = (h) => {
      const a = testNode(h.ctx);
      h.graph.add('a', a.def);
      return { patches: [
        { kind: 'connect', from: 'a', to: { output: true } },
        { kind: 'remove', id: 'a' },
        { kind: 'add', id: 'c', def: a.def },
      ] };
    };
    expect(agrees(true, connectedInBatch)).toBe(false);
    expect(agrees(false, connectedInBatch)).toBe(true);
  });

  it('a def taken in the batch and released in it can be taken again', () => {
    const takeTwice: Setup = (h) => {
      const a = testNode(h.ctx);
      return { patches: [
        { kind: 'add', id: 'x', def: a.def },
        { kind: 'remove', id: 'x' },
        { kind: 'add', id: 'y', def: a.def },
      ] };
    };
    expect(agrees(true, takeTwice)).toBe(true);
  });
});
