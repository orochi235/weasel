import { describe, expect, it, vi } from 'vitest';
import { createBusGraph } from './buses';
import type { InsertEffect } from './inserts';
import { createFakeAudioContext, type FakeGain, type FakeNode } from './testing/fakeAudioContext';
import { allPaths, reachesCycle } from './testing/graphWalk';

const FADE = 20;

function harness({ running = true } = {}) {
  const ctx = createFakeAudioContext();
  if (running) ctx.state = 'running';
  const timers = new Map<number, () => void>();
  let nextId = 0;
  const graph = createBusGraph(ctx as never, ['sfx'], {
    fadeMs: FADE,
    setTimer: (cb) => { nextId += 1; timers.set(nextId, cb); return nextId; },
    clearTimer: (h) => { timers.delete(h as number); },
  });
  const input = graph.input('sfx') as never as FakeNode;
  const fader = graph.node('sfx') as never as FakeNode;
  const labels = new Map<FakeNode, string>();
  const fx = (label: string): InsertEffect => {
    const n = ctx.createGain();
    labels.set(n, label);
    return { input: n as never, output: n as never };
  };
  /** Run one round of due timers after the fade has elapsed on the audio clock. */
  const step = (): void => {
    ctx._advance(FADE);
    const due = [...timers.values()];
    timers.clear();
    for (const f of due) f();
  };
  const settle = (): void => {
    for (let i = 0; i < 100 && timers.size > 0; i += 1) step();
  };
  /** The effects on the route that passes through the most of them — the
   *  chain order, since a bypass only adds a shorter route beside it. */
  const order = (): string[] => {
    let best: string[] = [];
    for (const path of allPaths(input, fader)) {
      const got = path.flatMap((n) => labels.get(n) ?? []);
      if (got.length > best.length) best = got;
    }
    return best;
  };
  const chain = graph.bus('sfx').inserts;
  return { ctx, graph, chain, input, fader, fx, step, settle, order, timers };
}

describe('insert chain wiring', () => {
  it('routes the bus input to its fader through nothing when the chain is empty', () => {
    const { input, fader, order } = harness();
    expect(allPaths(input, fader)).toHaveLength(1);
    expect(order()).toEqual([]);
    expect((fader as FakeNode).connectedTo).toHaveLength(1);
  });

  it('puts an added effect between the input and the fader', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    h.settle();
    expect(h.order()).toEqual(['A']);
    // The direct route is gone once the splice lands; only the bypass route
    // through the slot's dry gain skips the effect.
    expect(allPaths(h.input, h.fader)).toHaveLength(2);
  });

  it('keeps chain order across adds, including an explicit index', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    h.chain.add(h.fx('B'));
    h.chain.add(h.fx('C'), { index: 0 });
    h.settle();
    expect(h.order()).toEqual(['C', 'A', 'B']);
    expect(h.chain.slots().map((s) => s.index())).toEqual([0, 1, 2]);
  });

  it('reports the edited order at once, before the audio graph catches up', () => {
    const h = harness();
    const a = h.chain.add(h.fx('A'));
    const b = h.chain.add(h.fx('B'));
    b.moveTo(0);
    expect(h.chain.slots()).toEqual([b, a]);
  });

  it('reorders the graph to match a move', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    h.chain.add(h.fx('B'));
    const c = h.chain.add(h.fx('C'));
    h.settle();
    c.moveTo(1);
    h.settle();
    expect(h.order()).toEqual(['A', 'C', 'B']);
  });

  it('keeps the neighbor of an adjacent move sounding: only the moved effect fades out', () => {
    const h = harness();
    const a = h.chain.add(h.fx('A'));
    const b = h.chain.add(h.fx('B'));
    h.settle();
    // The last effect's link to the fader fades out only if that effect is the one leaving.
    const intoFader = () => (h.fader.connectedFrom as FakeGain[]).at(-1)!;
    let last = intoFader();
    a.moveTo(1);
    expect(last.gain.ramps.at(-1)?.value).toBe(1);
    h.settle();
    expect(h.order()).toEqual(['B', 'A']);
    last = intoFader();
    b.moveTo(1);
    expect(last.gain.ramps.at(-1)?.value).toBe(1);
    h.settle();
    expect(h.order()).toEqual(['A', 'B']);
  });

  it('takes out only the moved effect of a swap, whichever of the two moves', () => {
    for (const mover of ['A', 'B'] as const) {
      const h = harness();
      const fx = { A: h.fx('A'), B: h.fx('B') };
      const slots = { A: h.chain.add(fx.A), B: h.chain.add(fx.B) };
      h.settle();
      const still = mover === 'A' ? fx.B : fx.A;
      slots[mover].moveTo(mover === 'A' ? 1 : 0);
      for (let i = 0; i < 20 && h.timers.size > 0; i += 1) {
        expect(allPaths(h.input, h.fader).some((p) => p.includes(still.input as never))).toBe(true);
        h.step();
      }
      expect(h.order()).toEqual(['B', 'A']);
    }
  });

  it('keeps an effect nobody moved sounding through two moves queued during one fade', () => {
    const h = harness();
    const fx = { A: h.fx('A'), B: h.fx('B'), C: h.fx('C') };
    const a = h.chain.add(fx.A);
    const b = h.chain.add(fx.B);
    h.chain.add(fx.C);
    h.settle();
    a.moveTo(2);
    b.moveTo(2);
    for (let i = 0; i < 20 && h.timers.size > 0; i += 1) {
      expect(allPaths(h.input, h.fader).some((p) => p.includes(fx.C.input as never))).toBe(true);
      h.step();
    }
    expect(h.order()).toEqual(['C', 'A', 'B']);
  });

  it('forgets a move there and back, so a later move takes out only the slot it moves', () => {
    const h = harness();
    const fx = { A: h.fx('A'), B: h.fx('B') };
    const a = h.chain.add(fx.A);
    const b = h.chain.add(fx.B);
    h.settle();
    a.moveTo(1);
    a.moveTo(0);
    h.settle();
    expect(h.order()).toEqual(['A', 'B']);
    b.moveTo(0);
    for (let i = 0; i < 20 && h.timers.size > 0; i += 1) {
      expect(allPaths(h.input, h.fader).some((p) => p.includes(fx.A.input as never))).toBe(true);
      h.step();
    }
    expect(h.order()).toEqual(['B', 'A']);
  });

  it('never forms a cycle while a move is in flight', () => {
    const h = harness();
    const a = h.chain.add(h.fx('A'));
    h.chain.add(h.fx('B'));
    h.chain.add(h.fx('C'));
    h.settle();
    a.moveTo(2);
    for (let i = 0; i < 20 && h.timers.size > 0; i += 1) {
      expect(reachesCycle(h.input)).toBe(false);
      h.step();
    }
    expect(h.order()).toEqual(['B', 'C', 'A']);
  });

  it('takes a removed effect out of the graph and disposes it', () => {
    const h = harness();
    const dispose = vi.fn();
    const a = h.chain.add({ ...h.fx('A'), dispose });
    h.chain.add(h.fx('B'));
    h.settle();
    const node = a.effect.input as never as FakeNode;
    a.remove();
    expect(a.index()).toBe(-1);
    expect(dispose).not.toHaveBeenCalled();
    h.settle();
    expect(h.order()).toEqual(['B']);
    expect([node.connectedTo, node.connectedFrom]).toEqual([[], []]);
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('cuts only its own edge from a consumer effect, leaving the consumer’s other wiring', () => {
    const h = harness();
    const effect = h.fx('A');
    const sidechain = h.ctx.createGain();
    (effect.output as never as FakeNode).connect(sidechain);
    const slot = h.chain.add(effect);
    h.settle();
    slot.remove();
    h.settle();
    expect((effect.output as never as FakeNode).connectedTo).toEqual([sidechain]);
  });

  it('clears every effect', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    h.chain.add(h.fx('B'));
    h.settle();
    h.chain.clear();
    h.settle();
    expect(h.order()).toEqual([]);
    expect(allPaths(h.input, h.fader)).toHaveLength(1);
  });

  it('rejects an effect that is already in a slot', () => {
    const h = harness();
    const a = h.fx('A');
    h.chain.add(a);
    expect(() => h.chain.add(a)).toThrow(/already/);
  });

  it('rejects an effect that is already in another chain', () => {
    const h = harness();
    const a = h.fx('A');
    h.chain.add(a);
    expect(() => harness().chain.add(a)).toThrow(/already/);
  });
});

describe('insert chain node ownership', () => {
  it('refuses a fresh wrapper around a node another slot holds, in this chain or another', () => {
    const h = harness();
    const shaper = h.ctx.createGain();
    h.chain.add({ input: shaper as never, output: shaper as never });
    expect(() => h.chain.add({ input: shaper as never, output: shaper as never })).toThrow(/node is already/);
    expect(() => harness().chain.add({ input: shaper as never, output: shaper as never })).toThrow(/node is already/);
    const other = h.ctx.createGain();
    expect(() => h.chain.add({ input: other as never, output: shaper as never })).toThrow(/node is already/);
    expect(h.chain.slots()).toHaveLength(1);
  });

  it('frees the nodes once the slot has left the graph, not when remove() is called', () => {
    const h = harness();
    const shaper = h.ctx.createGain();
    const slot = h.chain.add({ input: shaper as never, output: shaper as never });
    h.settle();
    slot.remove();
    expect(() => h.chain.add({ input: shaper as never, output: shaper as never })).toThrow(/node is already/);
    h.settle();
    h.chain.add({ input: shaper as never, output: shaper as never });
    h.settle();
    expect(h.chain.slots()).toHaveLength(1);
  });

  it('frees the nodes of every slot on dispose, and of an effect that could not be wired', () => {
    const h = harness();
    const shaper = h.ctx.createGain();
    h.chain.add({ input: shaper as never, output: shaper as never });
    h.graph.dispose();
    harness().chain.add({ input: shaper as never, output: shaper as never });
    const g = harness();
    const foreign = g.ctx.createGain();
    const out = g.ctx.createGain();
    out.connect = () => { throw new Error('InvalidAccessError: another context'); };
    expect(() => g.chain.add({ input: foreign as never, output: out as never })).toThrow(/InvalidAccessError/);
    g.chain.add({ input: foreign as never, output: g.ctx.createGain() as never });
  });
});

describe('insert chain transitions', () => {
  /** The gain nodes feeding `target`, excluding the slot's own dry and wet. */
  const feeds = (target: FakeNode) => target.connectedFrom as FakeGain[];

  it('crossfades a splice-in: the old route ramps out as the new one ramps in', () => {
    const h = harness();
    const [direct] = feeds(h.fader);
    h.chain.add(h.fx('A'));
    const [, incoming] = feeds(h.fader);
    expect(direct.gain.ramps).toEqual([{ value: 0, at: FADE / 1000 }]);
    expect(incoming.gain.holds[0]?.value ?? incoming.gain.value).toBe(0);
    expect(incoming.gain.ramps).toEqual([{ value: 1, at: FADE / 1000 }]);
    // Both routes stay wired until the fade is over.
    expect(feeds(h.fader)).toHaveLength(2);
    h.step();
    expect(feeds(h.fader)).toEqual([incoming]);
    expect(direct.connectedFrom).toEqual([]);
  });

  it.each(['in', 'out'] as const)('holds both routes of a splice-%s through a suspension that cuts its fade short', (kind) => {
    const h = harness();
    if (kind === 'out') {
      h.chain.add(h.fx('A'));
      h.settle();
      h.chain.slots()[0].remove();
    } else {
      h.chain.add(h.fx('A'));
    }
    const both = [...feeds(h.fader)];
    expect(both).toHaveLength(2);
    h.ctx._advance(FADE / 2);
    h.ctx._setState('suspended');
    for (const f of [...h.timers.values()]) f();
    expect(feeds(h.fader)).toEqual(both);
    h.ctx._setState('running');
    h.step();
    expect(feeds(h.fader)).toHaveLength(1);
    expect(h.timers.size).toBe(0);
    expect(h.ctx._listenerCount()).toBe(0);
  });

  it('crossfades a splice-out the same way, so the effect tail fades too', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    h.settle();
    const [fromSlot] = feeds(h.fader);
    h.chain.slots()[0].remove();
    expect(fromSlot.gain.ramps.at(-1)).toEqual({ value: 0, at: (2 * FADE) / 1000 });
    expect(feeds(h.fader)).toHaveLength(2);
    h.step();
    expect(feeds(h.fader)).not.toContain(fromSlot);
  });

  it('waits out the fade on the audio clock, not only the timer', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    // The timer fires but the audio clock has not reached the end of the ramp.
    const due = [...h.timers.values()];
    h.timers.clear();
    for (const f of due) f();
    expect(feeds(h.fader)).toHaveLength(2);
    expect(h.timers.size).toBe(1);
    h.step();
    expect(feeds(h.fader)).toHaveLength(1);
  });

  it('bypasses by crossfading the slot’s wet and dry, without rewiring', () => {
    const h = harness();
    const slot = h.chain.add(h.fx('A'));
    h.settle();
    const spy = vi.spyOn(h.ctx, 'createGain');
    const effectOut = slot.effect.output as never as FakeNode;
    const wet = effectOut.connectedTo[0] as FakeGain;
    const dry = (h.input.connectedTo[0].connectedTo[0] as FakeNode).connectedTo
      .find((n) => n !== (slot.effect.input as never)) as FakeGain;
    slot.bypass(true);
    expect(slot.bypassed()).toBe(true);
    const at = h.ctx.currentTime + FADE / 1000;
    expect(wet.gain.ramps.at(-1)).toEqual({ value: 0, at });
    expect(dry.gain.ramps.at(-1)).toEqual({ value: 1, at });
    expect(spy).not.toHaveBeenCalled();
    expect(h.timers.size).toBe(0);
  });

  it('settled() waits for a bypass crossfade to end on the audio clock', async () => {
    const h = harness();
    const slot = h.chain.add(h.fx('A'));
    h.settle();
    slot.bypass(true);
    let settled = false;
    void h.chain.settled().then(() => { settled = true; });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settled).toBe(false);
    h.ctx._setState('suspended');
    h.step();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settled).toBe(false);
    h.ctx._setState('running');
    h.settle();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settled).toBe(true);
  });

  it('resolves settled() when a suspended bypass edit erases the crossfade it waited on', async () => {
    const h = harness();
    const slot = h.chain.add(h.fx('A'));
    h.settle();
    slot.bypass(true);
    let before = false;
    void h.chain.settled().then(() => { before = true; });
    h.ctx._setState('suspended');
    slot.bypass(false);
    let after = false;
    void h.chain.settled().then(() => { after = true; });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect([before, after]).toEqual([true, true]);
  });

  it('resolves settled() when a slot mid-bypass is removed during a suspension', async () => {
    const h = harness();
    const slot = h.chain.add(h.fx('A'));
    h.settle();
    slot.bypass(true);
    let settled = false;
    void h.chain.settled().then(() => { settled = true; });
    h.ctx._setState('suspended');
    slot.remove();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settled).toBe(true);
    expect(h.chain.slots()).toHaveLength(0);
  });

  it('waits for the bypass left standing when a later one is erased', async () => {
    const h = harness();
    const a = h.chain.add(h.fx('A'));
    const b = h.chain.add(h.fx('B'));
    h.settle();
    a.bypass(true);
    h.ctx._advance(10);
    b.bypass(true);
    let settled = false;
    void h.chain.settled().then(() => { settled = true; });
    h.ctx._setState('suspended');
    b.bypass(false);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settled).toBe(false);
    h.ctx._setState('running');
    h.ctx._advance(10);
    const due = [...h.timers.values()];
    h.timers.clear();
    for (const f of due) f();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settled).toBe(true);
  });

  it('settles at once on a bypass written while the context is not running', async () => {
    const h = harness({ running: false });
    const slot = h.chain.add(h.fx('A'));
    slot.bypass(true);
    await expect(h.chain.settled()).resolves.toBeUndefined();
    expect(h.timers.size).toBe(0);
  });

  it('a dispose mid-bypass resolves settled() and leaves no timer', async () => {
    const h = harness();
    const slot = h.chain.add(h.fx('A'));
    h.settle();
    slot.bypass(true);
    const settled = h.chain.settled();
    expect(h.timers.size).toBe(1);
    h.graph.dispose();
    expect(h.timers.size).toBe(0);
    await expect(settled).resolves.toBeUndefined();
  });

  it('adds an effect already bypassed, passing the signal through untouched', () => {
    const h = harness();
    const slot = h.chain.add(h.fx('A'), { bypassed: true });
    const wet = (slot.effect.output as never as FakeNode).connectedTo[0] as FakeGain;
    expect(wet.gain.value).toBe(0);
    expect(slot.bypassed()).toBe(true);
  });

  it('rewires at once with no ramps while the context is not running', () => {
    const h = harness({ running: false });
    const [direct] = feeds(h.fader);
    h.chain.add(h.fx('A'));
    expect(h.timers.size).toBe(0);
    expect(direct.gain.ramps).toEqual([]);
    expect(h.order()).toEqual(['A']);
    expect(feeds(h.fader)).toHaveLength(1);
  });

  it('settles once the graph matches the chain', async () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    let settled = false;
    const done = h.chain.settled().then(() => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
    h.settle();
    await done;
    expect(settled).toBe(true);
  });

  it('disposes an effect removed before it was ever routed', () => {
    const h = harness();
    const first = vi.fn();
    const second = vi.fn();
    h.chain.add({ ...h.fx('A'), dispose: first });
    h.chain.add({ ...h.fx('B'), dispose: second });
    h.chain.clear();
    h.settle();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(h.order()).toEqual([]);
  });

  it('disposes an effect once when it is removed while fading out for a move', () => {
    const h = harness();
    const dispose = vi.fn();
    const a = h.chain.add({ ...h.fx('A'), dispose });
    h.chain.add(h.fx('B'));
    h.settle();
    a.moveTo(1);                 // A, the slot moved, leaves the graph to trade places
    a.remove();
    h.settle();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(h.order()).toEqual(['B']);
  });

  it('resolves settled() when the chain is disposed mid-transition', async () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    let settled = false;
    const done = h.chain.settled().then(() => { settled = true; });
    h.graph.dispose();
    await done;
    expect(settled).toBe(true);
  });

  it('resolves a settled() asked for after the chain was disposed mid-transition', async () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    h.graph.dispose();
    let settled = false;
    void h.chain.settled().then(() => { settled = true; });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(settled).toBe(true);
  });

  it('takes every effect out and disposes it once on dispose, whatever it was doing', () => {
    const h = harness();
    const routed = vi.fn();
    const arriving = vi.fn();
    const leaving = vi.fn();
    h.chain.add({ ...h.fx('A'), dispose: routed });
    const b = h.chain.add({ ...h.fx('B'), dispose: leaving });
    h.settle();
    b.remove();
    h.chain.add({ ...h.fx('C'), dispose: arriving });
    h.graph.dispose();
    expect(routed).toHaveBeenCalledTimes(1);
    expect(leaving).toHaveBeenCalledTimes(1);
    expect(arriving).toHaveBeenCalledTimes(1);
    expect(h.chain.slots()).toEqual([]);
    expect(allPaths(h.input, h.fader)).toHaveLength(1);
    expect(h.order()).toEqual([]);
  });

  it('disposes every effect after the caller cut the bus input\'s outgoing edges', () => {
    const h = harness();
    const a = vi.fn();
    const b = vi.fn();
    h.chain.add({ ...h.fx('A'), dispose: a });
    h.chain.add({ ...h.fx('B'), dispose: b });
    h.settle();
    // `input(name)` is public: a caller can cut its edges, and a targeted disconnect of an absent edge throws.
    h.input.disconnect();
    expect(() => h.graph.dispose()).not.toThrow();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect(h.chain.slots()).toEqual([]);
  });

  it('finishes a splice in flight after the caller cut the bus input\'s outgoing edges', async () => {
    const h = harness();
    const a = vi.fn();
    h.chain.add({ ...h.fx('A'), dispose: a });
    expect(h.timers.size).toBe(1);
    h.input.disconnect();
    expect(() => h.settle()).not.toThrow();
    await expect(h.chain.settled()).resolves.toBeUndefined();
    h.chain.slots()[0].remove();
    h.settle();
    expect(a).toHaveBeenCalledTimes(1);
  });

  it('cancels a pending transition on dispose', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    expect(h.timers.size).toBe(1);
    h.graph.dispose();
    expect(h.timers.size).toBe(0);
  });

  it('refuses an effect once disposed, and still settles', async () => {
    const h = harness();
    h.graph.dispose();
    expect(() => h.chain.add(h.fx('A'))).toThrow(/disposed/);
    expect(h.chain.slots()).toEqual([]);
    await expect(h.chain.settled()).resolves.toBeUndefined();
  });
});

describe('insert chain teardown past a throwing dispose hook', () => {
  const throwing = () => vi.fn(() => { throw new Error('dispose'); });

  it('clear removes every effect with no fade, then rethrows', () => {
    const h = harness({ running: false });
    const first = throwing();
    const second = vi.fn();
    h.chain.add({ ...h.fx('A'), dispose: first });
    h.chain.add({ ...h.fx('B'), dispose: second });
    expect(() => h.chain.clear()).toThrow('dispose');
    expect(h.chain.slots()).toEqual([]);
    expect(second).toHaveBeenCalledTimes(1);
    expect(h.order()).toEqual([]);
  });

  it('clear removes every effect under a running fade', async () => {
    const h = harness();
    const second = vi.fn();
    h.chain.add({ ...h.fx('A'), dispose: throwing() });
    h.chain.add({ ...h.fx('B'), dispose: second });
    h.settle();
    h.chain.clear();
    expect(h.chain.slots()).toEqual([]);
    expect(() => h.step()).toThrow('dispose');
    h.settle();
    expect(second).toHaveBeenCalledTimes(1);
    expect(h.order()).toEqual([]);
    await expect(h.chain.settled()).resolves.toBeUndefined();
  });

  it('removing an unrouted effect whose dispose throws still runs the pump', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    const b = h.chain.add({ ...h.fx('B'), dispose: throwing() });
    expect(() => b.remove()).toThrow('dispose');
    h.settle();
    expect(h.order()).toEqual(['A']);
  });

  it('dispose retires every slot and resolves a pending settled()', async () => {
    const h = harness();
    const second = vi.fn();
    h.chain.add({ ...h.fx('A'), dispose: throwing() });
    h.chain.add({ ...h.fx('B'), dispose: second });
    const settled = h.chain.settled();
    expect(() => h.graph.dispose()).toThrow('dispose');
    expect(second).toHaveBeenCalledTimes(1);
    expect(allPaths(h.input, h.fader)).toHaveLength(1);
    await expect(settled).resolves.toBeUndefined();
  });

  it('a bus graph disposes every bus\'s chain past one that throws', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['a', 'b']);
    const second = vi.fn();
    graph.bus('a').inserts.add({ input: ctx.createGain() as never, output: ctx.createGain() as never, dispose: throwing() });
    graph.bus('b').inserts.add({ input: ctx.createGain() as never, output: ctx.createGain() as never, dispose: second });
    expect(() => graph.dispose()).toThrow('dispose');
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('insert chain edits that cannot land', () => {
  it('leaves the chain as it was when an effect cannot be wired', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    const foreign = h.ctx.createGain();
    foreign.connect = () => { throw new Error('InvalidAccessError: another context'); };
    const bad: InsertEffect = { input: foreign as never, output: foreign as never };
    expect(() => h.chain.add(bad)).toThrow(/InvalidAccessError/);
    expect(h.chain.slots()).toHaveLength(1);
    h.settle();
    const b = h.chain.add(h.fx('B'));
    h.settle();
    expect(h.order()).toEqual(['A', 'B']);
    b.moveTo(0);
    h.settle();
    expect(h.order()).toEqual(['B', 'A']);
  });

  it('reads a fractional move to a slot\'s own place as no move, so the slot keeps sounding', () => {
    const h = harness();
    const fx = { A: h.fx('A'), B: h.fx('B'), C: h.fx('C') };
    const a = h.chain.add(fx.A);
    const b = h.chain.add(fx.B);
    h.chain.add(fx.C);
    h.settle();
    h.chain.add(h.fx('D'));      // an insertion fade in flight, so both moves wait behind it
    b.moveTo(0);
    a.moveTo(1.5);               // truncated to 1, where A already is
    expect(a.index()).toBe(1);
    for (let i = 0; i < 20 && h.timers.size > 0; i += 1) {
      expect(allPaths(h.input, h.fader).some((p) => p.includes(fx.A.input as never))).toBe(true);
      h.step();
    }
    expect(h.order()).toEqual(['B', 'A', 'C', 'D']);
  });

  it('ignores a bypass through a removed slot\'s handle while it fades out', () => {
    const h = harness();
    const a = h.chain.add(h.fx('A'));
    h.settle();
    const wet = (a.effect.output as never as FakeNode).connectedTo[0] as FakeGain;
    a.remove();
    const ramps = wet.gain.ramps.length;
    a.bypass(true);
    expect(a.bypassed()).toBe(false);
    expect(wet.gain.ramps).toHaveLength(ramps);
    h.settle();
    expect(h.order()).toEqual([]);
  });

  it('frees the nodes it claimed at add, even when the effect object is reassigned before removal', () => {
    const h = harness();
    const na = h.ctx.createGain();
    const nb = h.ctx.createGain();
    const effect = { input: na as never as AudioNode, output: na as never as AudioNode };
    const a = h.chain.add(effect);
    h.chain.add({ input: nb as never, output: nb as never });
    h.settle();
    // The consumer rebuilds its graph and points the descriptor at another slot's node.
    effect.input = nb as never;
    effect.output = nb as never;
    a.remove();
    h.settle();
    expect(na.connectedTo).toEqual([]);
    expect(() => h.chain.add({ input: na as never, output: na as never })).not.toThrow();
    expect(() => h.chain.add({ input: nb as never, output: nb as never })).toThrow(/already in an insert slot/);
    expect(nb.connectedTo).toHaveLength(1);
  });

  it('refuses a NaN index rather than putting the effect first', () => {
    const h = harness();
    h.chain.add(h.fx('A'));
    expect(() => h.chain.add(h.fx('B'), { index: NaN })).toThrow(RangeError);
    const b = h.chain.add(h.fx('B'));
    expect(() => b.moveTo(NaN)).toThrow(RangeError);
    h.settle();
    expect(h.order()).toEqual(['A', 'B']);
  });
});
