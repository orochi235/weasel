import { describe, expect, it } from 'vitest';
import { patternVoicePeaks } from './patternLoad';
import { patternLength } from './patternPlayer';

// 120 bpm in sixteenths: 125 ms a step. No lookahead unless a test sets one.
const base = { tempo: 120, lookahead: 0 };

describe('patternVoicePeaks', () => {
  it('counts a bus named __proto__ as its own entry', () => {
    const peaks = patternVoicePeaks([{ step: 0, length: 1, pitch: 220, bus: '__proto__' }], { ...base, loop: false });
    expect(Object.getPrototypeOf(peaks)).toBe(null);
    expect(Object.entries(peaks)).toEqual([['__proto__', 1]]);
  });

  it('counts the voices sounding at once on each bus', () => {
    const peaks = patternVoicePeaks([
      { step: 0, length: 4, pitch: 220, bus: 'music' },
      { step: 1, length: 1, pitch: 330, bus: 'music' },
      { step: 3, length: 1, pitch: 440, bus: 'music' },
      { step: 2, noise: 'white', bus: 'sfx' },
    ], { ...base, loop: false });
    expect(peaks).toEqual({ music: 2, sfx: 1 });
  });

  it('rejects the tempo, length and steps per beat the player rejects', () => {
    const events = [{ step: 0, pitch: 220 }];
    expect(() => patternVoicePeaks(events, { ...base, tempo: 0 })).toThrow(RangeError);
    expect(() => patternVoicePeaks(events, { ...base, length: Number.NaN })).toThrow(RangeError);
    expect(() => patternVoicePeaks(events, { ...base, length: 0 })).toThrow(RangeError);
    expect(() => patternVoicePeaks(events, { ...base, stepsPerBeat: 0 })).toThrow(RangeError);
  });

  it('rejects the lookahead the engine rejects', () => {
    const events = [{ step: 0, pitch: 220 }];
    expect(() => patternVoicePeaks(events, { ...base, lookahead: Number.NaN })).toThrow(RangeError);
    expect(() => patternVoicePeaks(events, { ...base, lookahead: -1 })).toThrow(RangeError);
    expect(() => patternVoicePeaks(events, { ...base, lookahead: Infinity })).toThrow(RangeError);
  });

  it('holds a note through its release', () => {
    const events = [
      { step: 0, pitch: 220, envelope: { release: 200 } },
      { step: 1, pitch: 220, envelope: { release: 200 } },
      { step: 2, pitch: 220, envelope: { release: 200 } },
    ];
    expect(patternVoicePeaks(events, { ...base, loop: false })).toEqual({ sfx: 3 });
    expect(patternVoicePeaks(events.map((e) => ({ ...e, envelope: { release: 0 } })), { ...base, loop: false }))
      .toEqual({ sfx: 1 });
  });

  it('wraps a tail into the next pass of a loop', () => {
    const events = [
      { step: 0, pitch: 220, envelope: { release: 0 } },
      { step: 3, length: 3, pitch: 220, envelope: { release: 0 } },
    ];
    expect(patternVoicePeaks(events, { ...base, length: 4, loop: false })).toEqual({ sfx: 1 });
    expect(patternVoicePeaks(events, { ...base, length: 4 })).toEqual({ sfx: 2 });
  });

  it('sets a short event against every pass a long one still rings from', () => {
    const events = [
      { step: 0, length: 9, pitch: 220, envelope: { release: 0 } },
      { step: 0, pitch: 330, envelope: { release: 0 } },
    ];
    expect(patternVoicePeaks(events, { ...base, length: 4 })).toEqual({ sfx: 4 });
  });

  it('counts a voice from when its slot is taken, a lookahead before it sounds', () => {
    const events = [
      { step: 0, pitch: 220, envelope: { release: 0 } },
      { step: 1, pitch: 220, envelope: { release: 0 } },
    ];
    expect(patternVoicePeaks(events, { ...base, loop: false })).toEqual({ sfx: 1 });
    expect(patternVoicePeaks(events, { tempo: 120, loop: false })).toEqual({ sfx: 2 });
  });

  it('places a fractional step where the player does', () => {
    const events = [
      { step: 0, pitch: 220, envelope: { release: 0 } },
      { step: 0.5, pitch: 220, envelope: { release: 0 } },
    ];
    expect(patternVoicePeaks(events, { ...base, loop: false })).toEqual({ sfx: 2 });
  });

  it('asks how long a buffer hit sounds, and takes one step when not told', () => {
    const sound = { id: 'snd_1' };
    const events = [{ step: 0, sound }, { step: 1, sound }, { step: 2, sound }];
    expect(patternVoicePeaks(events, { ...base, loop: false })).toEqual({ sfx: 1 });
    expect(patternVoicePeaks(events, { ...base, loop: false, hitMs: () => 300 })).toEqual({ sfx: 3 });
  });

  it('files an event with no bus under the one it is told', () => {
    expect(patternVoicePeaks([{ step: 0, pitch: 220 }], { ...base, bus: 'music' })).toEqual({ music: 1 });
  });

  it('reads a pattern of a million events without overflowing the call stack', () => {
    const events = Array.from({ length: 1_000_000 }, (_, i) => ({ step: i * 100, length: 1, pitch: 220, bus: 'music' }));
    expect(patternVoicePeaks(events, { ...base, loop: false })).toEqual({ music: 1 });
  });
});

describe('patternVoicePeaks on a step the player refuses', () => {
  it.each([Number.NaN, Infinity])('throws for step %s, as the player does, with or without a length', (step) => {
    const events = [{ step, sound: 'kick' as never }];
    expect(() => patternVoicePeaks(events, { tempo: 120 })).toThrow(RangeError);
    expect(() => patternVoicePeaks(events, { tempo: 120, length: 16 })).toThrow(RangeError);
    expect(() => patternLength(events)).toThrow(RangeError);
  });

  it('reads a bus the pattern does not use as undefined, whatever it is named', () => {
    const peaks = patternVoicePeaks([{ step: 0, length: 1, pitch: 220, bus: 'sfx' }], { ...base, loop: false });
    expect(peaks.constructor).toBeUndefined();
    expect(peaks.toString).toBeUndefined();
  });

  it('refuses a patternLength steps per beat that is not a whole number, 1 or more', () => {
    for (const n of [0, 2.5, -4, Number.NaN]) expect(() => patternLength([{ step: 3, pitch: 220 }], n)).toThrow(RangeError);
  });
});

describe('patternVoicePeaks on a span far longer than a pass', () => {
  it('counts it in one step rather than laying out every pass it covers', () => {
    const hit = { step: 0, sound: { id: 'long' } as never };
    // A 2000 ms pass: the hit covers 5e8 passes and starts a voice on each.
    const at = performance.now();
    expect(patternVoicePeaks([hit], { ...base, length: 16, hitMs: () => 1e12 })).toEqual({ sfx: 500_000_000 });
    expect(performance.now() - at).toBeLessThan(1000);
  });
});

describe('patternVoicePeaks on a span that is not finite', () => {
  it('throws rather than hanging or reading 0 voices', () => {
    const hit = { step: 0, sound: { id: 'loop' } as never, loop: true };
    expect(() => patternVoicePeaks([hit], { ...base, hitMs: () => Infinity })).toThrow(RangeError);
    expect(() => patternVoicePeaks([hit], { ...base, hitMs: () => Number.NaN })).toThrow(RangeError);
    expect(() => patternVoicePeaks([{ step: 0, pitch: 220, length: Infinity }], base)).toThrow(RangeError);
    expect(() => patternVoicePeaks([hit], base)).toThrow(RangeError);
    expect(patternVoicePeaks([hit], { ...base, loop: false, hitMs: () => 100 })).toEqual({ sfx: 1 });
    expect(() => patternVoicePeaks([{ step: 0, noise: 'white', envelope: { release: Infinity } }], base)).toThrow(RangeError);
  });
});
