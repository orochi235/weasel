import { describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from './createAudioEngine';
import {
  createFakeAudioContext,
  type FakeGain, type FakeNode, type FakePanner, type FakeSource,
} from './testing/fakeAudioContext';
import { testNode } from './testing/graphHarness';
import { allPaths } from './testing/graphWalk';

function engineHarness(over: Record<string, unknown> = {}) {
  const ctx = createFakeAudioContext();
  let pass: (() => void) | null = null;
  const engine = createAudioEngine({
    context: ctx as never,
    setTimer: (cb) => { pass = cb; return 1; },
    clearTimer: () => { pass = null; },
    fetchFn: (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })) as never,
    ...over,
  });
  return { ctx, engine, tick: () => pass?.() };
}

/** source → panner → gain → bus, the chain `play()` builds. */
function chainOf(source: FakeSource) {
  const panner = source.connectedTo[0] as FakePanner;
  const gain = panner.connectedTo[0] as FakeGain;
  return { panner, gain, bus: gain.connectedTo[0] as FakeGain };
}

describe('createAudioEngine', () => {
  it('reports the suspended state before unlock', () => {
    const { engine } = engineHarness();
    expect(engine.state()).toBe('suspended');
  });

  it('resumes the context on unlock', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    expect(ctx.state).toBe('running');
    expect(engine.state()).toBe('running');
  });

  it('drops a play before unlock and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine } = engineHarness();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound);
    expect(voice.isPlaying()).toBe(false);
    expect(ctx._sources).toHaveLength(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('starts a source once unlocked and the scheduler passes', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound);
    tick();
    expect(ctx._sources).toHaveLength(1);
  });

  it('starts the source at the requested engine time, not at now', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { when: 50 });
    tick();
    // Engine ms → Web Audio seconds.
    expect(ctx._sources[0].started[0]).toBeCloseTo(0.05, 6);
  });

  it('reports engine time in ms from the audio clock in seconds', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    ctx._advance(250);
    expect(engine.now()).toBeCloseTo(250, 6);
  });

  it('routes a voice through its own gain and panner into its bus', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { bus: 'music', gain: 0.5, pan: -1 });
    tick();
    const { panner, gain, bus } = chainOf(ctx._sources[0]);
    expect(panner.kind).toBe('panner');
    expect(panner.pan.value).toBe(-1);
    expect(gain.kind).toBe('gain');
    expect(gain.gain.value).toBe(0.5);
    // The bus node, which the graph wires to master.
    expect(bus.connectedTo.map((n: FakeNode) => n.kind)).toEqual(['gain']);
  });

  it('applies the play-time rate and detune to the source', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { rate: 1.5, detune: 700, loop: true });
    tick();
    const source = ctx._sources[0];
    expect(source.playbackRate.value).toBe(1.5);
    expect(source.detune.value).toBe(700);
    expect(source.loop).toBe(true);
    expect(source.buffer).not.toBeNull();
  });

  it('stops every voice sharing a cancel key', async () => {
    const { engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const a = engine.play(sound, { cancelKey: 'steps' });
    const b = engine.play(sound, { cancelKey: 'steps' });
    tick();
    engine.cancelKey('steps');
    expect(a.isPlaying()).toBe(false);
    expect(b.isPlaying()).toBe(false);
  });

  it('cancels a voice scheduled but not yet started', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { when: 10_000, cancelKey: 'late' });
    engine.cancelKey('late');
    ctx._advance(10_000);
    tick();
    expect(ctx._sources).toHaveLength(0);
  });

  it('drops a queued voice stopped through its handle, with no cancel key', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { when: 10_000 });
    voice.stop();
    ctx._advance(10_000);
    tick();
    expect(ctx._sources).toHaveLength(0);
  });

  it('applies spatialized pan from a position and the listener', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    engine.setListener({ x: 0, y: 0 });
    const sound = await engine.load('/a.wav');
    engine.play(sound, { position: { x: 250, y: 0 } });
    tick();
    expect(chainOf(ctx._sources[0]).panner.pan.value).toBeCloseTo(0.5, 6);
  });

  it('moves playing voices when the listener moves', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    engine.setListener({ x: 0, y: 0 });
    const sound = await engine.load('/a.wav');
    engine.play(sound, { position: { x: 250, y: 0 }, loop: true });
    tick();
    const { panner, gain } = chainOf(ctx._sources[0]);
    expect(panner.pan.value).toBeCloseTo(0.5, 6);
    engine.setListener({ x: 500, y: 0 });
    expect(panner.pan.value).toBeCloseTo(-0.5, 6);
    expect(gain.gain.value).toBeCloseTo(1 / 250, 6);
  });

  it('takes new spatial options with the listener', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { position: { x: 250, y: 0 }, loop: true });
    tick();
    engine.setListener({ x: 0, y: 0 }, { panWidth: 250 });
    expect(chainOf(ctx._sources[0]).panner.pan.value).toBeCloseTo(1, 6);
  });

  it('keeps the listener, its options and every position as submitted, whatever the caller does to them after', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const at = { x: 0, y: 0 };
    const right = { x: 1, y: 0 };
    const opts = { panWidth: 500, right };
    engine.setListener(at, opts);
    const played = { x: 250, y: 0 };
    engine.play(sound, { position: played, loop: true });
    const moved = engine.play(sound, { loop: true });
    tick();
    const moving = { x: 250, y: 0 };
    moved.setPosition(moving);
    const first = chainOf(ctx._sources[0]).panner;
    const second = chainOf(ctx._sources[1]).panner;
    expect([first.pan.value, second.pan.value]).toEqual([expect.closeTo(0.5, 6), expect.closeTo(0.5, 6)]);

    at.x = 500;
    opts.panWidth = 250;
    right.x = -1;
    played.x = -250;
    moving.x = -250;
    // A later voice, and a respatialize from an unrelated call, read what was submitted.
    engine.play(sound, { position: { x: 250, y: 0 }, loop: true });
    tick();
    expect(chainOf(ctx._sources[2]).panner.pan.value).toBeCloseTo(0.5, 6);
    engine.setListener({ x: 0, y: 0 });
    expect([first.pan.value, second.pan.value]).toEqual([expect.closeTo(0.5, 6), expect.closeTo(0.5, 6)]);
  });

  it('stops re-spatializing a voice once it has ended', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { position: { x: 250, y: 0 } });
    tick();
    const { gain } = chainOf(ctx._sources[0]);
    ctx._advance(1000);   // the buffer runs out
    const writes = gain.gain.holds.length;
    engine.setListener({ x: 9000, y: 0 });
    expect(gain.gain.holds).toHaveLength(writes);
  });

  it('steals the oldest voice past the limit', async () => {
    const { engine, tick } = engineHarness({ voiceLimit: 2 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const a = engine.play(sound, { loop: true });
    engine.play(sound, { loop: true });
    tick();
    engine.play(sound, { loop: true });
    tick();
    expect(a.isPlaying()).toBe(false);
  });

  it('stops the stolen voice at the source, not just in the bookkeeping', async () => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { loop: true });
    tick();
    const victim = ctx._sources[0];
    engine.play(sound, { loop: true });
    tick();
    expect(victim.stopped).toHaveLength(1);
    expect(victim.connectedTo).toEqual([]);
  });

  it('does not hand the same slot to two live voices after a steal', async () => {
    const { engine, tick } = engineHarness({ voiceLimit: 2 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { loop: true });
    engine.play(sound, { loop: true });
    tick();
    const c = engine.play(sound, { loop: true });   // steals
    const d = engine.play(sound, { loop: true });   // steals again
    tick();
    expect(c.isPlaying()).toBe(true);
    expect(d.isPlaying()).toBe(true);
    expect(engine.activeVoices('sfx')).toBe(2);
  });

  it('limits per bus, so one bus cannot starve another', async () => {
    const { engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const music = engine.play(sound, { bus: 'music', loop: true });
    tick();
    const sfx = engine.play(sound, { bus: 'sfx', loop: true });
    tick();
    engine.play(sound, { bus: 'sfx', loop: true });   // steals within sfx only
    tick();
    expect(sfx.isPlaying()).toBe(false);
    expect(music.isPlaying()).toBe(true);
    expect(engine.activeVoices('music')).toBe(1);
    expect(engine.activeVoices('sfx')).toBe(1);
    expect(engine.activeVoices()).toBe(2);
  });

  it('releases the slot when a one-shot reaches the end of its buffer', async () => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
    const done = vi.fn();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { onDone: done });
    tick();
    expect(engine.activeVoices('sfx')).toBe(1);
    ctx._advance(1000);   // the fake buffer is one second long
    expect(voice.isPlaying()).toBe(false);
    expect(engine.activeVoices('sfx')).toBe(0);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('holds no slot while a voice is only booked, so booking ahead evicts nothing', async () => {
    const { engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const playing = engine.play(sound, { loop: true });
    tick();
    engine.play(sound, { when: 60_000, loop: true });
    tick();
    expect(engine.activeVoices('sfx')).toBe(1);
    expect(playing.isPlaying()).toBe(true);
  });

  it('takes a stopped voice off its bus, keeping only the chain for reuse', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { loop: true });
    tick();
    const source = ctx._sources[0];
    const { panner, gain } = chainOf(source);
    voice.stop();
    expect(source.stopped).toHaveLength(1);
    expect(source.connectedTo).toEqual([]);
    expect(panner.connectedTo).toEqual([gain]);
    expect(gain.connectedTo).toEqual([]);
  });

  it('fades a voice out over fadeMs instead of cutting it', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { loop: true });
    tick();
    const source = ctx._sources[0];
    const { gain } = chainOf(source);
    ctx._advance(500);
    voice.stop(200);
    expect(gain.gain.ramps).toEqual([{ value: 0, at: 0.7 }]);
    expect(source.stopped).toEqual([0.7]);
    expect(voice.isPlaying()).toBe(true);
    ctx._advance(200);
    expect(voice.isPlaying()).toBe(false);
    expect(engine.activeVoices()).toBe(0);
  });

  it('ramps a voice gain instead of jumping to it', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { loop: true });
    tick();
    const { gain } = chainOf(ctx._sources[0]);
    voice.setGain(0.5, 200);
    expect(gain.gain.ramps).toEqual([{ value: 0.5, at: 0.2 }]);
    expect(gain.gain.value).toBe(1);
  });

  it('refuses a non-finite voice gain or ramp and keeps the level it had', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { loop: true });
    tick();
    const { gain } = chainOf(ctx._sources[0]);
    voice.setGain(0.5);
    expect(() => voice.setGain(Number.NaN)).toThrow(RangeError);
    expect(() => voice.setGain(0.2, Infinity)).toThrow(RangeError);
    voice.setPosition({ x: 0, y: 0 });
    expect(gain.gain.value).toBe(0.5);
  });

  it('applies a rate and detune set before a booked voice starts', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { when: 5000, loop: true });
    voice.setRate(2);
    voice.setDetune(-300);
    ctx._advance(5000);
    tick();
    expect(ctx._sources[0].playbackRate.value).toBe(2);
    expect(ctx._sources[0].detune.value).toBe(-300);
  });

  it('leaves a source alone once the voice has ended', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound);
    tick();
    const source = ctx._sources[0];
    ctx._advance(1000);
    voice.setRate(3);
    voice.setDetune(1200);
    expect(source.playbackRate.value).toBe(1);
    expect(source.detune.value).toBe(0);
  });

  it('warns and drops a sound handle this engine never loaded', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const voice = engine.play({ id: 'snd_elsewhere' });
    tick();
    expect(ctx._sources).toHaveLength(0);
    expect(voice.isPlaying()).toBe(false);
    expect(warn.mock.calls[0][0]).toContain('snd_elsewhere');
    warn.mockRestore();
  });

  it('warns of a freed sound as freed, and still warns of a foreign handle after it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.free(sound);
    engine.play(sound);
    engine.play({ id: 'snd_elsewhere' });
    tick();
    expect(ctx._sources).toHaveLength(0);
    expect(warn.mock.calls.map((c) => String(c[0]))).toEqual([
      expect.stringMatching(/after free\(\)/),
      expect.stringMatching(/snd_elsewhere.*never loaded/),
    ]);
    warn.mockRestore();
  });

  it('still warns of another engine\'s sound as unknown after this engine frees it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = engineHarness();
    const b = engineHarness();
    await b.engine.unlock();
    const sound = await a.engine.load('/a.wav');
    b.engine.free(sound);
    b.engine.play(sound);
    b.tick();
    await Promise.resolve();
    expect(warn.mock.calls.map((c) => String(c[0]))).toEqual([expect.stringMatching(/never loaded/)]);
    warn.mockRestore();
    a.engine.dispose();
    b.engine.dispose();
  });

  it('stops everything on stopAll', async () => {
    const { engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const a = engine.play(sound, { loop: true });
    tick();
    engine.stopAll();
    expect(a.isPlaying()).toBe(false);
    expect(engine.activeVoices()).toBe(0);
  });

  it('sets an explicit pan, and stops the voice tracking its position', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { position: { x: 250, y: 0 }, loop: true });
    tick();
    const { panner } = chainOf(ctx._sources[0]);
    voice.setPan(-1);
    expect(panner.pan.value).toBe(-1);
    engine.setListener({ x: 9000, y: 0 });
    expect(panner.pan.value).toBe(-1);
  });

  it('spatializes a playing voice given a position', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { loop: true });
    tick();
    const { panner, gain } = chainOf(ctx._sources[0]);
    voice.setPosition({ x: 250, y: 0 });
    expect(panner.pan.value).toBeCloseTo(0.5, 6);
    expect(gain.gain.value).toBeCloseTo(1 / 250, 6);
  });

  it('steals the quietest voice, tracking a gain set after it started', async () => {
    const { engine, tick } = engineHarness({ voiceLimit: 2, steal: 'quietest' });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const a = engine.play(sound, { loop: true });
    const b = engine.play(sound, { loop: true });
    tick();
    b.setGain(0.1);
    engine.play(sound, { loop: true });
    tick();
    expect(b.isPlaying()).toBe(false);
    expect(a.isPlaying()).toBe(true);
  });

  describe('a quietest steal already booked, when a voice\'s rank changes before it', () => {
    /** A and B sounding, C booked inside the lookahead to cut whichever is quieter at 80 ms. */
    async function booked(a: Record<string, unknown>, b: Record<string, unknown>, shortB = false) {
      const h = engineHarness({ voiceLimit: 2, steal: 'quietest' });
      await h.engine.unlock();
      const loop = await h.engine.load('/a.wav');
      // B plays out at 500 ms by itself, when asked: an end of its own, ahead of any fade's.
      const bSound = shortB ? h.engine.register({ duration: 0.5 } as never) : loop;
      const voices = [h.engine.play(loop, { loop: true, ...a }), h.engine.play(bSound, { loop: !shortB, ...b })];
      h.tick();
      h.engine.play(loop, { loop: true, when: 80 });
      h.tick();
      const after = () => {
        h.ctx._advance(100);
        h.tick();
        return voices.map((v) => v.isPlaying());
      };
      return { ...h, voices, after };
    }

    it('aims it at the voice now quieter, after a setGain', async () => {
      const { voices: [a], after } = await booked({ gain: 0.2 }, { gain: 0.4 });
      a.setGain(0.9);
      expect(after()).toEqual([true, false]);
    });

    it('aims it at the voice now quieter, after a move or a listener move', async () => {
      const moved = await booked({ gain: 0.2, position: { x: 0, y: 0 } }, { gain: 0.4, position: { x: 0, y: 0 } });
      moved.voices[1].setPosition({ x: 10, y: 0 });
      expect(moved.after()).toEqual([true, false]);
      const heard = await booked({ position: { x: -100, y: 0 } }, { position: { x: 50, y: 0 } });
      heard.engine.setListener({ x: -100, y: 0 });
      expect(heard.after()).toEqual([true, false]);
    });

    it('aims it at a louder voice that starts fading, though its own end comes before the fade\'s', async () => {
      const { voices: [, b], after } = await booked({ gain: 0.2 }, { gain: 0.9 }, true);
      b.stop(2000);
      expect(after()).toEqual([true, false]);
    });
  });

  it('steals the quieter voice, not an inverted one at full level, under quietest', async () => {
    const { engine, tick } = engineHarness({ voiceLimit: 2, steal: 'quietest' });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const inverted = engine.play(sound, { loop: true, gain: -1 });
    const quiet = engine.play(sound, { loop: true, gain: 0.1 });
    tick();
    engine.play(sound, { loop: true });
    tick();
    expect([inverted.isPlaying(), quiet.isPlaying()]).toEqual([true, false]);
  });

  it('reports its bus names, first one first', () => {
    const { engine } = engineHarness({ buses: ['master-ish', 'music'] });
    expect(engine.busNames()).toEqual(['master-ish', 'music']);
  });

  it('plays on the first configured bus by default', async () => {
    const { ctx, engine, tick } = engineHarness({ buses: ['only'] });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { loop: true });
    tick();
    expect(engine.activeVoices('only')).toBe(1);
    // The bus node, wired on to master by the graph.
    expect(chainOf(ctx._sources[0]).bus.connectedTo).toHaveLength(1);
  });

  it("keeps the bus list it was built with when the caller's array changes", () => {
    const buses = ['sfx', 'music'];
    const { engine } = engineHarness({ buses });
    buses.sort();
    expect(engine.busNames()).toEqual(['sfx', 'music']);
    buses.length = 0;
    expect(() => engine.graph()).not.toThrow();
  });

  it('refuses an engine with no buses at all', () => {
    expect(() => engineHarness({ buses: [] })).toThrow(/at least one bus/);
  });

  it('throws for an unknown bus name', async () => {
    const { engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    expect(() => engine.play(sound, { bus: 'nope' })).toThrow(/nope/);
  });

  it('graph() feeds the first bus and is disposed with the engine', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { loop: true });
    tick();
    const sfxInput = chainOf(ctx._sources[0]).bus;
    const graph = engine.graph();
    const src = testNode(ctx, [], true);
    graph.add('src', src.def);
    graph.connect('src', { output: true });
    expect(allPaths(src.output, sfxInput).length).toBeGreaterThan(0);
    expect(() => engine.graph('nope')).toThrow(/unknown bus "nope"/);
    engine.dispose();
    expect(src.dispose).toHaveBeenCalledTimes(1);
  });

  it('dispose tears playing graphs down at once, a fading one included', async () => {
    const timers = new Map<number, () => void>();
    let next = 0;
    const { ctx, engine } = engineHarness({
      setTimer: (cb: () => void) => { next += 1; timers.set(next, cb); return next; },
      clearTimer: (h: unknown) => { timers.delete(h as number); },
    });
    await engine.unlock();
    const sources = [testNode(ctx, [], true), testNode(ctx, [], true)];
    const graphs = sources.map((src) => {
      const g = engine.graph();
      g.add('src', src.def);
      g.connect('src', { output: true });
      g.start();
      return g;
    });
    graphs[1].dispose();
    expect(sources[1].dispose).not.toHaveBeenCalled();
    engine.dispose();
    expect(timers.size).toBe(0);
    for (const src of sources) {
      expect(src.stop).toHaveBeenCalledTimes(1);
      expect(src.dispose).toHaveBeenCalledTimes(1);
    }
  });

  it('graph() throws once the engine is disposed', () => {
    const { engine } = engineHarness();
    engine.dispose();
    expect(() => engine.graph()).toThrow('@weasel-js/audio: engine is disposed');
  });

  it("analyser('') taps the bus named '', not the master", () => {
    const { ctx, engine } = engineHarness({ buses: ['', 'fx'] });
    engine.analyser('');
    const master = ctx.destination.connectedFrom[0];
    const tapped = master.connectedFrom.find((n) => n.connectedTo.some((t) => t.kind === 'analyser'));
    expect(tapped).toBeDefined();
    expect(master.connectedTo.some((t) => t.kind === 'analyser')).toBe(false);
  });

  it('analyser() throws once the engine is disposed', () => {
    const { engine } = engineHarness();
    engine.dispose();
    expect(() => engine.analyser()).toThrow('@weasel-js/audio: engine is disposed');
  });
});
