import { describe, expect, it } from 'vitest';
import { harness, testNode } from '../testing/graphHarness';

/** Fire every armed timer without moving the clock, as wall time passing on a stopped context does. */
const fireArmed = (timers: Map<number, () => void>): void => {
  for (const [id, cb] of [...timers]) {
    if (timers.delete(id)) cb();
  }
};

describe('createAudioGraph dispose on a clock that stops', () => {
  it('finishes tearing down when the context suspends during its fade', () => {
    const { ctx, graph, dest, timers, step } = harness();
    const a = testNode(ctx, [], true);
    graph.add('a', a.def);
    graph.connect('a', { output: true });
    graph.start();
    step();
    graph.dispose();
    ctx._setState('suspended');
    fireArmed(timers);
    expect(a.stop).toHaveBeenCalledTimes(1);
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(dest.connectedFrom).toHaveLength(0);
    expect(timers.size).toBe(0);
    expect(ctx._listenerCount()).toBe(0);
  });
});

const throwing = (n: ReturnType<typeof testNode>, hook: 'dispose' | 'stop'): void => {
  n[hook].mockImplementation(() => { throw new Error(`${hook} boom`); });
};

describe('createAudioGraph a def whose hook throws', () => {
  it('a sweep releases every leaving node past one whose dispose throws, then settles', async () => {
    const { ctx, graph, settle } = harness();
    const a = testNode(ctx, []);
    const b = testNode(ctx);
    graph.add('a', a.def);
    graph.add('b', b.def);
    graph.connect('a', { node: 'b', port: 'in' });
    settle();
    throwing(a, 'dispose');
    graph.remove('a');
    graph.remove('b');
    expect(() => settle()).toThrow('dispose boom');
    expect(b.dispose).toHaveBeenCalledTimes(1);
    await expect(graph.settled()).resolves.toBeUndefined();
  });
});

describe('createAudioGraph a source whose stop throws', () => {
  it('stop stops every other source, then settles', async () => {
    const { ctx, graph, settle } = harness();
    const a = testNode(ctx, [], true);
    const b = testNode(ctx, [], true);
    graph.add('a', a.def);
    graph.add('b', b.def);
    graph.start();
    settle();
    throwing(a, 'stop');
    graph.stop();
    expect(() => settle()).toThrow('stop boom');
    expect(b.stop).toHaveBeenCalledTimes(1);
    await expect(graph.settled()).resolves.toBeUndefined();
  });
});

describe('createAudioGraph a replaced def whose stop throws', () => {
  it('still cuts its faders and disposes it', async () => {
    const { ctx, graph, settle } = harness();
    const a = testNode(ctx, [], true);
    graph.add('n', a.def);
    graph.connect('n', { output: true });
    graph.start();
    settle();
    throwing(a, 'stop');
    graph.replace('n', testNode(ctx, [], true).def);
    expect(() => settle()).toThrow('stop boom');
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(a.output.connectedTo).toHaveLength(0);
    await expect(graph.settled()).resolves.toBeUndefined();
  });
});

describe('createAudioGraph dispose past a def whose hook throws', () => {
  it('releases every other def, disconnects the output and settles', async () => {
    const { ctx, graph, dest } = harness();
    const a = testNode(ctx, []);
    const b = testNode(ctx, []);
    graph.add('a', a.def);
    graph.add('b', b.def);
    graph.connect('a', { output: true });
    graph.connect('b', { output: true });
    throwing(a, 'dispose');
    let done = false;
    void graph.settled().then(() => { done = true; });
    expect(() => graph.dispose()).toThrow('dispose boom');
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(dest.connectedFrom).toHaveLength(0);
    await Promise.resolve();
    expect(done).toBe(true);
  });
});
