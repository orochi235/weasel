import { describe, expect, it } from 'vitest';
import type { FakeGain, FakeNode } from '../testing/fakeAudioContext';
import { edgeCount, FADE, harness, testNode, type TestNode } from '../testing/graphHarness';
import { allPaths } from '../testing/graphWalk';
import { disposeNow } from './createAudioGraph';

/** The fader a def's output feeds: the first gain on its way to `to`. */
const outFaderOf = (n: TestNode, to: FakeNode): FakeGain => allPaths(n.output, to)[0][1] as FakeGain;

const through = (paths: FakeNode[][], n: TestNode): boolean =>
  paths.some((p) => p.includes(n.output));

const tick = (): Promise<void> => new Promise((r) => { setTimeout(r, 0); });

/** a → b → output. */
function chain(opts?: { running?: boolean }) {
  const h = harness(opts);
  const a = testNode(h.ctx, []);
  const b = testNode(h.ctx);
  h.graph.add('a', a.def);
  h.graph.add('b', b.def);
  h.graph.connect('a', { node: 'b', port: 'in' });
  h.graph.connect('b', { output: true });
  h.settle();
  return { ...h, a, b };
}

describe('replace', () => {
  it('keeps connections and taps across a replace', () => {
    const { ctx, graph, settle, dest, a, b } = chain();
    const tap = graph.tap('b');
    const analyser = tap.node as never as FakeNode;
    const next = testNode(ctx);
    graph.replace('b', next.def);
    settle();
    const paths = allPaths(a.output, dest);
    expect(paths).toHaveLength(1);
    expect(through(paths, next)).toBe(true);
    expect(through(paths, b)).toBe(false);
    expect(allPaths(next.output, analyser)).toHaveLength(1);
    expect(allPaths(b.output, analyser)).toHaveLength(0);
  });

  it('crossfades rather than switches', () => {
    const { ctx, graph, dest, a, b } = chain();
    const next = testNode(ctx);
    const now = ctx.currentTime;
    graph.replace('b', next.def);
    expect(allPaths(a.output, next.inputs.in)).toHaveLength(1);
    expect(allPaths(a.output, b.inputs.in)).toHaveLength(1);
    expect(outFaderOf(b, dest).gain.ramps.at(-1)).toEqual({ value: 0, at: now + FADE / 1000 });
    expect(outFaderOf(next, dest).gain.ramps.at(-1)).toEqual({ value: 1, at: now + FADE / 1000 });
  });

  it('fades each def once, at its output: input faders open at once and stay open while the old output closes', () => {
    const { ctx, graph, dest, a, b } = chain();
    const oldIn = allPaths(a.output, b.inputs.in)[0].at(-2) as FakeGain;
    const next = testNode(ctx);
    graph.replace('b', next.def);
    const newIn = allPaths(a.output, next.inputs.in)[0].at(-2) as FakeGain;
    expect(newIn.gain.ramps).toEqual([]);
    expect(newIn.gain.value).toBe(1);
    expect(oldIn.gain.value).toBe(1);
    expect(oldIn.gain.ramps.some((r) => r.value === 0)).toBe(false);
    expect(outFaderOf(b, dest).gain.ramps.at(-1)?.value).toBe(0);
    expect(outFaderOf(next, dest).gain.ramps.at(-1)?.value).toBe(1);
  });

  it('disposes the old def once, after the fade', () => {
    const { ctx, graph, settle, b } = chain();
    const next = testNode(ctx);
    graph.replace('b', next.def);
    expect(b.dispose).not.toHaveBeenCalled();
    settle();
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(next.dispose).not.toHaveBeenCalled();
  });

  it('replaces twice inside one fade', async () => {
    const { ctx, graph, settle, timers, dest, a, b } = chain();
    const d2 = testNode(ctx);
    const d3 = testNode(ctx);
    graph.replace('b', d2.def);
    ctx._advance(FADE / 2);
    graph.replace('b', d3.def);
    const d2Fader = outFaderOf(d2, dest).gain;
    expect(d2Fader.ramps.map((r) => r.value)).toEqual([1, 0]);
    let done = false;
    void graph.settled().then(() => { done = true; });
    ctx._advance(FADE / 2);
    const due = [...timers.values()];
    timers.clear();
    for (const f of due) f();
    await tick();
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(d2.dispose).not.toHaveBeenCalled();
    expect(done).toBe(false);
    settle();
    await tick();
    expect(done).toBe(true);
    const paths = allPaths(a.output, dest);
    expect(paths).toHaveLength(1);
    expect(through(paths, d3)).toBe(true);
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(d2.dispose).toHaveBeenCalledTimes(1);
    expect(d3.dispose).not.toHaveBeenCalled();
  });

  it('keeps every overlap at unity across three successive replacements', () => {
    const { ctx, graph, dest, b } = chain();
    const added = [testNode(ctx), testNode(ctx), testNode(ctx)];
    const origin = ctx.currentTime;
    const step = FADE / 4;
    const sample = (param: FakeGain['gain'], at: number, closing: boolean): number => {
      let previous = param.holds.at(-1)!;
      const points = closing ? param.ramps.slice(-1) : param.ramps;
      for (const point of points) {
        if (at <= point.at) {
          const t = (at - previous.at) / (point.at - previous.at);
          return previous.value + (point.value - previous.value) * t;
        }
        previous = point;
      }
      return previous.value;
    };

    graph.replace('b', added[0].def);
    for (let i = 1; i < added.length; i += 1) {
      ctx._advance(step);
      const outgoing = outFaderOf(added[i - 1], dest).gain;
      // The fake AudioParam records automation without advancing its current value.
      outgoing.value = sample(outgoing, ctx.currentTime, false);
      graph.replace('b', added[i].def);
    }
    const closing = [b, ...added.slice(0, -1)].map((node) => outFaderOf(node, dest).gain);
    const opening = outFaderOf(added[2], dest).gain;
    for (let ms = 2 * step; ms <= FADE + 2 * step; ms += 1) {
      const at = origin + ms / 1000;
      const total = closing.reduce((sum, gain) => sum + sample(gain, at, true), sample(opening, at, false));
      expect(total).toBeCloseTo(1, 10);
    }
  });

  it('starts a replacement source when the graph is playing', () => {
    const { ctx, graph, settle } = harness();
    const old = testNode(ctx, [], true);
    graph.add('src', old.def);
    graph.connect('src', { output: true });
    graph.start();
    const next = testNode(ctx, [], true);
    graph.replace('src', next.def);
    expect(next.start).toHaveBeenCalledWith(ctx.currentTime, expect.any(Function));
    expect(old.stop).not.toHaveBeenCalled();
    settle();
    expect(old.stop).toHaveBeenCalledTimes(1);
    expect(old.dispose).toHaveBeenCalledTimes(1);
    graph.stop();
    settle();
    expect(next.stop).toHaveBeenCalledTimes(1);
  });

  it('does not start a replacement source while stopped', () => {
    const { ctx, graph, settle } = harness();
    graph.add('src', testNode(ctx, [], true).def);
    const next = testNode(ctx, [], true);
    graph.replace('src', next.def);
    settle();
    expect(next.start).not.toHaveBeenCalled();
    graph.start();
    expect(next.start).toHaveBeenCalledTimes(1);
  });

  it("a replace inside stop's fade stops the old source with the rest", () => {
    const { ctx, graph, settle, timers } = harness();
    const old = testNode(ctx, [], true);
    graph.add('src', old.def);
    graph.connect('src', { output: true });
    graph.start();
    settle();
    graph.stop();
    ctx._advance(FADE / 2);
    graph.replace('src', testNode(ctx, [], true).def);
    ctx._advance(FADE / 2);
    const due = [...timers.values()];
    timers.clear();
    for (const f of due) f();
    expect(old.stop).toHaveBeenCalledWith(ctx.currentTime);
  });

  it('closes edges into a port the new def lacks', () => {
    const { ctx, graph, settle, dest } = harness();
    const a = testNode(ctx, []);
    const b = testNode(ctx, ['in', 'side']);
    graph.add('a', a.def);
    graph.add('b', b.def);
    graph.connect('a', { node: 'b', port: 'side' });
    graph.connect('b', { output: true });
    settle();
    const edge = allPaths(a.output, b.inputs.side)[0][3] as FakeGain;
    const next = testNode(ctx, ['in']);
    graph.replace('b', next.def);
    expect(() => graph.connect('a', { node: 'b', port: 'side' })).toThrow(/"side"/);
    expect(edge.gain.ramps.map(({ value }) => value)).toEqual([1]);
    settle();
    expect(allPaths(a.output, dest)).toHaveLength(0);
    // a.output → its out fader → its stable out, and nothing past that.
    expect(edgeCount(a.output)).toBe(2);
  });

  it('starts a port the new def adds unconnected', () => {
    const { ctx, graph, settle, a } = chain();
    const next = testNode(ctx, ['in', 'extra']);
    graph.replace('b', next.def);
    settle();
    expect(allPaths(a.output, next.inputs.extra)).toHaveLength(0);
    graph.connect('a', { node: 'b', port: 'extra' });
    expect(allPaths(a.output, next.inputs.extra)).toHaveLength(1);
  });

  it('throws on an unknown id', () => {
    const { ctx, graph } = harness();
    expect(() => graph.replace('nope', testNode(ctx).def)).toThrow(/@weasel-js\/audio: .*"nope"/);
  });

  it('replaces at once on a suspended context', async () => {
    const { ctx, graph, timers, dest, a, b } = chain({ running: false });
    const next = testNode(ctx);
    graph.replace('b', next.def);
    expect(timers.size).toBe(0);
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(through(allPaths(a.output, dest), next)).toBe(true);
    await expect(graph.settled()).resolves.toBeUndefined();
  });

  it('settled waits for the crossfade', async () => {
    const { ctx, graph, settle } = chain();
    graph.replace('b', testNode(ctx).def);
    let done = false;
    void graph.settled().then(() => { done = true; });
    await tick();
    expect(done).toBe(false);
    settle();
    await tick();
    expect(done).toBe(true);
  });

  it('removes a node mid-crossfade, disposing each def once', () => {
    const { ctx, graph, settle, b } = chain();
    const next = testNode(ctx);
    graph.replace('b', next.def);
    graph.remove('b');
    settle();
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(next.dispose).toHaveBeenCalledTimes(1);
  });

  it('teardown mid-crossfade stops and disposes the outgoing def', () => {
    const { ctx, graph, timers } = harness();
    const old = testNode(ctx, [], true);
    graph.add('src', old.def);
    graph.connect('src', { output: true });
    graph.start();
    const next = testNode(ctx, [], true);
    graph.replace('src', next.def);
    disposeNow(graph);
    expect(timers.size).toBe(0);
    expect(old.stop).toHaveBeenCalledTimes(1);
    expect(old.dispose).toHaveBeenCalledTimes(1);
    expect(next.stop).toHaveBeenCalledTimes(1);
    expect(next.dispose).toHaveBeenCalledTimes(1);
  });

  it('leaves the node as it was when the new def cannot be wired in, disposing the old def once on removal', () => {
    const { ctx, graph, settle, dest, a, b } = chain();
    const next = testNode(ctx);
    next.output.connect = () => { throw new Error('a node from another context'); };
    expect(() => graph.replace('b', next.def)).toThrow('another context');
    settle();
    const paths = allPaths(a.output, dest);
    expect(paths).toHaveLength(1);
    expect(through(paths, b)).toBe(true);
    expect(allPaths(a.output, next.inputs.in)).toHaveLength(0);
    expect(b.dispose).not.toHaveBeenCalled();
    graph.remove('b');
    settle();
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(next.dispose).not.toHaveBeenCalled();
  });

  it('starts the new source when the old def\'s dispose throws as it leaves at once', () => {
    const { ctx, graph } = harness({ running: false });
    const old = testNode(ctx, [], true);
    old.dispose.mockImplementation(() => { throw new Error('dispose hook'); });
    graph.add('src', old.def);
    graph.connect('src', { output: true });
    graph.start();
    const next = testNode(ctx, [], true);
    expect(() => graph.replace('src', next.def)).toThrow('dispose hook');
    expect(old.dispose).toHaveBeenCalledTimes(1);
    expect(next.start).toHaveBeenCalledTimes(1);
    expect(graph.isPlaying()).toBe(true);
  });

  it('at a zero fade, closes the edges into a dropped port and starts the new source past an old hook that throws', () => {
    const { ctx, graph, dest } = harness({ running: false });
    const up = testNode(ctx, [], true);
    const old = testNode(ctx, ['in'], true);
    old.stop.mockImplementation(() => { throw new Error('stop hook'); });
    old.dispose.mockImplementation(() => { throw new Error('dispose hook'); });
    graph.add('up', up.def);
    graph.add('n', old.def);
    graph.connect('up', { node: 'n', port: 'in' });
    graph.connect('n', { output: true });
    graph.start();
    const next = testNode(ctx, [], true);
    expect(() => graph.replace('n', next.def)).toThrow('stop hook');
    expect(old.dispose).toHaveBeenCalledTimes(1);
    expect(next.start).toHaveBeenCalledTimes(1);
    expect(allPaths(up.output, dest)).toHaveLength(0);
    expect(allPaths(next.output, dest)).toHaveLength(1);
    expect(() => graph.connect('up', { node: 'n', port: 'in' })).toThrow(/no input port/);
  });
});
