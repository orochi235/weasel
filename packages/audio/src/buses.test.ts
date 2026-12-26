import { describe, expect, it } from 'vitest';
import { createBusGraph } from './buses';
import { createFakeAudioContext, type FakeParam } from './testing/fakeAudioContext';

describe('createBusGraph', () => {
  it('routes every named bus to master and master to the destination', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const wiredTo = (n: AudioNode) => (n as never as { connectedTo: unknown[] }).connectedTo;
    expect(wiredTo(graph.node('sfx'))).toContain(graph.master);
    expect(wiredTo(graph.node('music'))).toContain(graph.master);
    expect(wiredTo(graph.master)).toContain(ctx.destination);
  });

  it('sets a bus gain', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    graph.bus('sfx').setGain(0.25);
    expect((graph.node('sfx') as never as { gain: { value: number } }).gain.value).toBe(0.25);
  });

  it('refuses a gain past float32 range, keeping the gain it had', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    graph.bus('sfx').setGain(0.4);
    expect(() => graph.bus('sfx').setGain(1e39, 200)).toThrow(RangeError);
    expect(graph.bus('sfx').gain()).toBe(0.4);
    graph.bus('sfx').mute(true);
    expect(() => graph.bus('sfx').mute(false)).not.toThrow();
  });

  it('mutes a bus to zero and restores the prior gain on unmute', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    const gain = () => (graph.node('sfx') as never as { gain: { value: number } }).gain.value;
    graph.bus('sfx').setGain(0.4);
    graph.bus('sfx').mute(true);
    expect(gain()).toBe(0);
    graph.bus('sfx').mute(false);
    expect(gain()).toBe(0.4);
  });

  it('soloing one bus silences the others', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const gain = (n: string) => (graph.node(n) as never as { gain: { value: number } }).gain.value;
    graph.bus('sfx').solo(true);
    expect(gain('sfx')).toBe(1);
    expect(gain('music')).toBe(0);
  });

  it('clearing the last solo restores every bus', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const gain = (n: string) => (graph.node(n) as never as { gain: { value: number } }).gain.value;
    graph.bus('sfx').solo(true);
    graph.bus('sfx').solo(false);
    expect(gain('music')).toBe(1);
  });

  it('keeps a muted bus silent when it is also soloed', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    const gain = () => (graph.node('sfx') as never as { gain: { value: number } }).gain.value;
    graph.bus('sfx').mute(true);
    graph.bus('sfx').solo(true);
    expect(gain()).toBe(0);
  });

  it('ramps a bus gain instead of jumping to it', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const graph = createBusGraph(ctx as never, ['sfx']);
    const gain = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    ctx._advance(1000);
    graph.bus('sfx').setGain(0.25, 200);
    expect(gain.ramps).toEqual([{ value: 0.25, at: 1.2 }]);
    // The recomputation that follows must not write the target underneath it.
    expect(gain.value).toBe(1);
  });

  it('anchors every ramp at the current value and time', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const graph = createBusGraph(ctx as never, ['sfx']);
    const gain = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').setGain(0.25, 200);
    ctx._advance(500);
    graph.bus('sfx').setGain(1, 200);
    expect(gain.cancels).toEqual([0, 0.5]);
    expect(gain.holds.map((h) => h.at)).toEqual([0, 0.5]);
  });

  it('ramps only the bus that was set, not the ones a solo recomputes', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const music = (graph.node('music') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').setGain(0.5, 200);
    expect(music.ramps).toEqual([]);
  });

  it("leaves another bus's ramp in flight when one bus changes", () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const music = (graph.node('music') as never as { gain: FakeParam }).gain;
    graph.bus('music').setGain(0, 3000);
    ctx._advance(1000);
    graph.bus('sfx').setGain(0.5);
    graph.bus('sfx').mute(true);
    expect(music.cancels).toEqual([0]);
  });

  it('writes mute through the scheduled path, not behind it', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    const gain = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').mute(true);
    expect(gain.holds).toEqual([{ value: 0, at: 0 }]);
  });

  it('reports gain, mute and solo back', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    const sfx = graph.bus('sfx');
    expect([sfx.gain(), sfx.muted(), sfx.soloed(), sfx.audible()]).toEqual([1, false, false, true]);
    sfx.setGain(0.25);
    sfx.mute(true);
    sfx.solo(true);
    expect([sfx.gain(), sfx.muted(), sfx.soloed(), sfx.audible()]).toEqual([
      0.25,
      true,
      true,
      false,
    ]);
  });

  it('reads live state through a handle held across a change', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    const held = graph.bus('sfx');
    graph.bus('sfx').setGain(0.5);
    expect(held.gain()).toBe(0.5);
  });

  it("goes inaudible under another bus's solo and audible again when it clears", () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const sfx = graph.bus('sfx');
    graph.bus('music').solo(true);
    expect(sfx.audible()).toBe(false);
    expect([sfx.muted(), sfx.soloed()]).toEqual([false, false]);
    graph.bus('music').solo(false);
    expect(sfx.audible()).toBe(true);
  });

  it('refuses a non-finite gain or ramp and keeps the gain it had', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const sfx = graph.bus('sfx');
    sfx.setGain(0.5);
    expect(() => sfx.setGain(Number.NaN)).toThrow(RangeError);
    expect(() => sfx.setGain(Infinity)).toThrow(RangeError);
    expect(() => sfx.setGain(0.2, Infinity)).toThrow(RangeError);
    expect(sfx.gain()).toBe(0.5);
    graph.bus('music').mute(true);
    expect((graph.node('sfx') as never as { gain: { value: number } }).gain.value).toBe(0.5);
  });

  it('throws for an unknown bus name', () => {
    const ctx = createFakeAudioContext();
    const graph = createBusGraph(ctx as never, ['sfx']);
    expect(() => graph.bus('nope')).toThrow(/nope/);
  });
});

describe('createBusGraph bus names', () => {
  it('steps a bus to the value a ramp in flight is heading for', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const graph = createBusGraph(ctx as never, ['sfx']);
    const gain = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').setGain(0, 2000);
    ctx._advance(500);
    graph.bus('sfx').setGain(0);
    expect(gain.cancels).toEqual([0, 0.5]);
    expect(gain.holds.at(-1)).toEqual({ value: 0, at: 0.5 });
    expect(gain.ramps).toHaveLength(1);
  });

  it('resumes a bus ramp to its own end when a mute or solo lets it be heard again', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const graph = createBusGraph(ctx as never, ['sfx', 'music']);
    const sfx = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').setGain(0.2, 3000);
    ctx._advance(1000);
    graph.bus('music').solo(true);
    ctx._advance(500);
    graph.bus('music').solo(false);
    expect(sfx.ramps.at(-1)).toEqual({ value: 0.2, at: expect.closeTo(3, 9) });
    graph.bus('sfx').mute(true);
    ctx._advance(2000);
    graph.bus('sfx').mute(false);
    expect(sfx.ramps).toHaveLength(2);
    expect(sfx.holds.at(-1)).toEqual({ value: 0.2, at: 3.5 });
  });

  it('picks a ramp up from the level it reached when a mute or another bus\'s solo partway lets it be heard again', () => {
    // A fall from 1 to 0.5 over a second and a rise from 0 to 1, each silenced at 250 ms and heard at 500 ms: the
    // fader steps to the level the ramp has reached, 0.75 or 0.5, and ramps on to the same end, not up from 0.
    for (const silence of ['mute', 'solo'] as const) {
      for (const [from, to, at500] of [[1, 0.5, 0.75], [0, 1, 0.5]]) {
        const ctx = createFakeAudioContext();
        ctx.state = 'running';
        const graph = createBusGraph(ctx as never, ['sfx', 'music']);
        const sfx = (graph.node('sfx') as never as { gain: FakeParam }).gain;
        graph.bus('sfx').setGain(from);
        graph.bus('sfx').setGain(to, 1000);
        ctx._advance(250);
        if (silence === 'mute') graph.bus('sfx').mute(true);
        else graph.bus('music').solo(true);
        expect(sfx.value).toBe(0);
        ctx._advance(250);
        if (silence === 'mute') graph.bus('sfx').mute(false);
        else graph.bus('music').solo(false);
        expect(sfx.holds.at(-1)).toEqual({ value: expect.closeTo(at500, 9), at: 0.5 });
        expect(sfx.ramps.at(-1)).toEqual({ value: to, at: expect.closeTo(1, 9) });
      }
    }
  });

  it('runs a ramp set while muted on its own clock, from the gain the bus had, and resumes it on unmute', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const graph = createBusGraph(ctx as never, ['sfx']);
    const sfx = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').mute(true);
    graph.bus('sfx').setGain(0.2, 2000);
    // Muted, the fader stays silent.
    expect(sfx.ramps.map((r) => r.value)).toEqual([0]);
    ctx._advance(1000);
    graph.bus('sfx').mute(false);
    expect(sfx.holds.at(-1)).toEqual({ value: expect.closeTo(0.6, 9), at: 1 });
    expect(sfx.ramps.at(-1)).toEqual({ value: 0.2, at: expect.closeTo(2, 9) });
  });

  it('starts a second ramp set while muted from the level the first had reached', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const graph = createBusGraph(ctx as never, ['sfx']);
    const sfx = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').mute(true);
    graph.bus('sfx').setGain(0, 2000);
    ctx._advance(1000);
    // The first ramp is at 0.5 here, so the second runs from 0.5 at 1 s to 1 at 2 s.
    graph.bus('sfx').setGain(1, 1000);
    ctx._advance(500);
    graph.bus('sfx').mute(false);
    expect(sfx.holds.at(-1)).toEqual({ value: expect.closeTo(0.75, 9), at: 1.5 });
    expect(sfx.ramps.at(-1)).toEqual({ value: 1, at: expect.closeTo(2, 9) });
  });

  it('steps a bus heard again after its ramp has ended straight to its gain', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const graph = createBusGraph(ctx as never, ['sfx']);
    const sfx = (graph.node('sfx') as never as { gain: FakeParam }).gain;
    graph.bus('sfx').setGain(0.3, 500);
    graph.bus('sfx').mute(true);
    ctx._advance(1000);
    const ramps = sfx.ramps.length;
    graph.bus('sfx').mute(false);
    expect(sfx.ramps).toHaveLength(ramps);
    expect(sfx.holds.at(-1)).toEqual({ value: 0.3, at: 1 });
  });

  it('cuts a fade to zero when the bus is muted or another bus soloed partway, and leaves a third bus ramping', () => {
    for (const silence of ['mute', 'solo'] as const) {
      const ctx = createFakeAudioContext();
      ctx.state = 'running';
      const graph = createBusGraph(ctx as never, ['sfx', 'music', 'ui']);
      const sfx = (graph.node('sfx') as never as { gain: FakeParam }).gain;
      const ui = (graph.node('ui') as never as { gain: FakeParam }).gain;
      graph.bus('ui').setGain(0.5, 2000);
      graph.bus('sfx').setGain(0, 1000);
      ctx._advance(500);
      if (silence === 'mute') graph.bus('sfx').mute(true);
      else graph.bus('music').solo(true);
      expect(graph.bus('sfx').audible()).toBe(false);
      expect(sfx.cancels.at(-1)).toBe(0.5);
      expect(sfx.holds.at(-1)).toEqual({ value: 0, at: 0.5 });
      expect(sfx.ramps).toHaveLength(1);
      if (silence === 'mute') {
        expect(ui.cancels).toEqual([0]);
      }
    }
  });

  it('refuses a bad insert fade before wiring the master to the destination', () => {
    const ctx = createFakeAudioContext();
    expect(() => createBusGraph(ctx as never, ['sfx'], { fadeMs: -1 })).toThrow(RangeError);
    expect(ctx.destination.connectedFrom).toEqual([]);
  });

  it.each([
    ['setTimer alone', { setTimer: () => 0 }],
    ['clearTimer alone', { clearTimer: () => {} }],
  ])('refuses %s before wiring anything', (_, opts) => {
    const ctx = createFakeAudioContext();
    const made: { connectedTo: unknown[] }[] = [];
    const createGain = ctx.createGain.bind(ctx);
    ctx.createGain = () => {
      const g = createGain();
      made.push(g as never);
      return g;
    };
    expect(() => createBusGraph(ctx as never, ['sfx', 'music'], opts as never)).toThrow(TypeError);
    expect(ctx.destination.connectedFrom).toEqual([]);
    for (const g of made) expect(g.connectedTo).toEqual([]);
  });

  it('refuses a name given twice', () => {
    const ctx = createFakeAudioContext();
    expect(() => createBusGraph(ctx as never, ['sfx', 'music', 'sfx'])).toThrow(/"sfx" is named twice/);
  });
});
