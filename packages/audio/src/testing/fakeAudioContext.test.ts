import { describe, expect, it, vi } from 'vitest';
import { createFakeAudioContext } from './fakeAudioContext';

describe('createFakeAudioContext', () => {
  it('starts suspended and resumes', async () => {
    const ctx = createFakeAudioContext();
    expect(ctx.state).toBe('suspended');
    await ctx.resume();
    expect(ctx.state).toBe('running');
  });

  it('rejects resume, suspend and close once closed, and stays closed', async () => {
    const ctx = createFakeAudioContext();
    await ctx.close();
    const seen = vi.fn();
    ctx.addEventListener('statechange', seen);
    await expect(ctx.resume()).rejects.toThrow(/InvalidStateError/);
    await expect(ctx.suspend()).rejects.toThrow(/InvalidStateError/);
    await expect(ctx.close()).rejects.toThrow(/InvalidStateError/);
    expect(ctx.state).toBe('closed');
    expect(seen).not.toHaveBeenCalled();
  });

  it('advances the clock in seconds when told milliseconds', async () => {
    const ctx = createFakeAudioContext();
    await ctx.resume();
    ctx._advance(500);
    expect(ctx.currentTime).toBe(0.5);
  });

  it('holds the clock, and ends no source, while not running', async () => {
    const ctx = createFakeAudioContext();
    const s = ctx.createBufferSource();
    const done = vi.fn();
    s.buffer = { duration: 0.5 };
    s.onended = done;
    s.start(0);
    ctx._advance(1000);
    await ctx.resume();
    await ctx.suspend();
    ctx._advance(1000);
    expect([ctx.currentTime, done.mock.calls.length]).toEqual([0, 0]);
  });

  it('notifies statechange listeners, and stops once removed', async () => {
    const ctx = createFakeAudioContext();
    const seen: string[] = [];
    const fn = () => seen.push(ctx.state);
    ctx.addEventListener('statechange', fn);
    await ctx.resume();
    await ctx.suspend();
    ctx.removeEventListener('statechange', fn);
    await ctx.resume();
    expect(seen).toEqual(['running', 'suspended']);
  });

  it('records connections in both directions', () => {
    const ctx = createFakeAudioContext();
    const g = ctx.createGain();
    g.connect(ctx.destination);
    expect(g.connectedTo).toEqual([ctx.destination]);
    expect(ctx.destination.connectedFrom).toEqual([g]);
  });

  it('removes the edge on disconnect instead of only flagging it', () => {
    const ctx = createFakeAudioContext();
    const g = ctx.createGain();
    g.connect(ctx.destination);
    g.disconnect();
    expect(g.connectedTo).toEqual([]);
    expect(ctx.destination.connectedFrom).toEqual([]);
  });

  it('disconnects one target and leaves the others wired', () => {
    const ctx = createFakeAudioContext();
    const g = ctx.createGain();
    const a = ctx.createAnalyser();
    g.connect(ctx.destination);
    g.connect(a);
    g.disconnect(a);
    expect(g.connectedTo).toEqual([ctx.destination]);
    expect(a.connectedFrom).toEqual([]);
  });

  it('ignores a second connection between the same pair, as the specification does', () => {
    const ctx = createFakeAudioContext();
    const a = ctx.createGain();
    const b = ctx.createGain();
    a.connect(b);
    a.connect(b);
    expect(a.connectedTo).toEqual([b]);
    expect(b.connectedFrom).toEqual([a]);
    a.disconnect(b);
    expect(a.connectedTo).toEqual([]);
    expect(b.connectedFrom).toEqual([]);
  });

  it('leaves the disconnected flag down when a targeted disconnect throws', () => {
    const ctx = createFakeAudioContext();
    const a = ctx.createGain();
    expect(() => a.disconnect(ctx.createGain())).toThrow(/InvalidAccessError/);
    expect(a.disconnected).toBe(false);
  });

  it('throws for a channel a buffer does not have, as the specification does', () => {
    const ctx = createFakeAudioContext();
    const b = ctx.createBuffer(1, 10, 48000);
    expect(b.getChannelData(0)).toHaveLength(10);
    expect(() => b.getChannelData(1)).toThrow(/IndexSizeError/);
    expect(() => b.getChannelData(-1)).toThrow(/IndexSizeError/);
  });

  it('refuses a buffer sample rate that is not positive and finite', () => {
    const ctx = createFakeAudioContext();
    expect(() => ctx.createBuffer(1, 10, 0)).toThrow(/NotSupportedError/);
    expect(() => ctx.createBuffer(1, 10, -1)).toThrow(/NotSupportedError/);
    expect(() => ctx.createBuffer(1, 10, Infinity)).toThrow(/NotSupportedError/);
    expect(ctx.createBuffer(1, 100, 100).duration).toBe(1);
  });

  it('records source start times and collects every source', () => {
    const ctx = createFakeAudioContext();
    const s = ctx.createBufferSource();
    s.start(1.25);
    expect(s.started).toEqual([1.25]);
    expect(ctx._sources).toHaveLength(1);
  });

  it('throws on a second start, as the specification requires', () => {
    const ctx = createFakeAudioContext();
    const s = ctx.createBufferSource();
    s.start(0);
    expect(() => s.start(1)).toThrow(/InvalidStateError/);
  });

  it('throws on stop before start, as the specification requires', () => {
    const ctx = createFakeAudioContext();
    const s = ctx.createBufferSource();
    expect(() => s.stop()).toThrow(/InvalidStateError/);
  });

  it('fires onended when the clock passes the buffer duration', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const s = ctx.createBufferSource();
    const done = vi.fn();
    s.buffer = { duration: 0.5 };
    s.onended = done;
    s.start(0);
    ctx._advance(400);
    expect(done).not.toHaveBeenCalled();
    ctx._advance(200);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('ends a buffer started at an offset when what is left of it has played', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const s = ctx.createBufferSource();
    const done = vi.fn();
    s.buffer = { duration: 1 };
    s.onended = done;
    s.start(0, 0.9);
    ctx._advance(90);
    expect(done).not.toHaveBeenCalled();
    ctx._advance(20);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('ends a buffer sooner at a faster playback rate or a higher detune', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const fast = ctx.createBufferSource();
    const sharp = ctx.createBufferSource();
    for (const s of [fast, sharp]) s.buffer = { duration: 1 };
    fast.playbackRate.value = 2;
    sharp.detune.value = 1200;
    fast.start(0);
    sharp.start(0);
    ctx._advance(490);
    expect([fast.ended, sharp.ended]).toEqual([false, false]);
    ctx._advance(20);
    expect([fast.ended, sharp.ended]).toEqual([true, true]);
  });

  it('never ends a buffer played at rate 0 on its own', () => {
    const ctx = createFakeAudioContext();
    const s = ctx.createBufferSource();
    s.buffer = { duration: 0.1 };
    s.playbackRate.value = 0;
    s.start(0);
    ctx._advance(10_000);
    expect(s.ended).toBe(false);
  });

  it('never ends a looping source on its own', () => {
    const ctx = createFakeAudioContext();
    const s = ctx.createBufferSource();
    const done = vi.fn();
    s.buffer = { duration: 0.5 };
    s.loop = true;
    s.onended = done;
    s.start(0);
    ctx._advance(10_000);
    expect(done).not.toHaveBeenCalled();
  });

  it('fires onended at a scheduled stop time, before the buffer runs out', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const s = ctx.createBufferSource();
    const done = vi.fn();
    s.buffer = { duration: 10 };
    s.onended = done;
    s.start(0);
    s.stop(0.25);
    ctx._advance(100);
    expect(done).not.toHaveBeenCalled();
    ctx._advance(200);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('ends a source once only, and _end forces it', () => {
    const ctx = createFakeAudioContext();
    const s = ctx.createBufferSource();
    const done = vi.fn();
    s.buffer = { duration: 0.5 };
    s.onended = done;
    s.start(0);
    ctx._end(s);
    ctx._advance(10_000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('records ramps, holds and cancels on a param', () => {
    const ctx = createFakeAudioContext();
    const g = ctx.createGain();
    g.gain.cancelScheduledValues(1);
    g.gain.setValueAtTime(0.5, 1);
    g.gain.linearRampToValueAtTime(0, 2);
    expect(g.gain.cancels).toEqual([1]);
    expect(g.gain.holds).toEqual([{ value: 0.5, at: 1 }]);
    expect(g.gain.ramps).toEqual([{ value: 0, at: 2 }]);
    // A ramp schedules a target; it does not jump the value to it.
    expect(g.gain.value).toBe(0.5);
  });

  it('derives frequencyBinCount from the assigned fftSize', () => {
    const ctx = createFakeAudioContext();
    const a = ctx.createAnalyser();
    expect(a.frequencyBinCount).toBe(1024);
    a.fftSize = 512;
    expect(a.frequencyBinCount).toBe(256);
  });

  it('writes index-dependent and length-dependent analyser data', () => {
    const ctx = createFakeAudioContext();
    const a = ctx.createAnalyser();
    a.fftSize = 8;
    const small = new Uint8Array(4);
    a.getByteFrequencyData(small);
    expect([...small]).toEqual([0, 64, 128, 191]);
    const big = new Uint8Array(8);
    a.getByteTimeDomainData(big);
    expect([...big]).toEqual([0, 32, 64, 96, 128, 159, 191, 223]);
  });

  it('gives a bin the same value whatever the length of the array read into', () => {
    const ctx = createFakeAudioContext();
    const a = ctx.createAnalyser();
    a.fftSize = 8;
    const short = new Uint8Array(2);
    a.getByteFrequencyData(short);
    expect([...short]).toEqual([0, 64]);
  });

  it('never writes past the bin count into an oversized array', () => {
    const ctx = createFakeAudioContext();
    ctx._analyserBytes = 200;
    const a = ctx.createAnalyser();
    a.fftSize = 32;
    const out = new Uint8Array(32).fill(7);
    a.getByteFrequencyData(out);
    // 16 bins written, the tail left as it was.
    expect([...out.slice(14, 18)]).toEqual([200, 200, 7, 7]);
  });

  it('fills a constant when told a number', () => {
    const ctx = createFakeAudioContext();
    ctx._analyserBytes = 200;
    const a = ctx.createAnalyser();
    const out = new Uint8Array(3);
    a.getByteFrequencyData(out);
    expect([...out]).toEqual([200, 200, 200]);
  });

  it('records an oscillator and ends it only at its scheduled stop', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const o = ctx.createOscillator();
    const done = vi.fn();
    o.onended = done;
    o.frequency.value = 220;
    o.start(0);
    ctx._advance(10_000);
    expect(done).not.toHaveBeenCalled();
    o.stop(10.5);
    ctx._advance(600);
    expect(done).toHaveBeenCalledTimes(1);
    expect(ctx._oscillators).toEqual([o]);
    expect(ctx._sources).toEqual([]);
  });

  it('applies the last stop when a source is stopped twice, as the specification says', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const o = ctx.createOscillator();
    const done = vi.fn();
    o.onended = done;
    o.start(0);
    o.stop(1);
    o.stop(0.2);
    ctx._advance(300);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('records a periodic wave and the oscillator it is set on', () => {
    const ctx = createFakeAudioContext();
    const wave = ctx.createPeriodicWave(new Float32Array([0, 0]), new Float32Array([0, 1]));
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    expect(o.type).toBe('custom');
    expect(o.periodicWave).toBe(wave);
    expect([...wave.imag]).toEqual([0, 1]);
  });

  it('records exponential ramps apart from linear ones', () => {
    const ctx = createFakeAudioContext();
    const o = ctx.createOscillator();
    o.frequency.exponentialRampToValueAtTime(880, 1);
    expect(o.frequency.expRamps).toEqual([{ value: 880, at: 1 }]);
    expect(o.frequency.ramps).toEqual([]);
  });
});
