import { describe, expect, it } from 'vitest';
import { envelopeLevel, envelopePoints, resolveEnvelope } from './envelope';

const ENV = resolveEnvelope({ attack: 10, decay: 20, sustain: 0.5, release: 40 });

describe('envelope', () => {
  it('fills defaults that neither click nor drone', () => {
    const d = resolveEnvelope();
    expect(d.attack).toBeGreaterThan(0);
    expect(d.release).toBeGreaterThan(0);
    expect(d.sustain).toBe(1);
  });

  it('rises through the attack, falls through the decay, then holds', () => {
    expect(envelopeLevel(ENV, 0)).toBe(0);
    expect(envelopeLevel(ENV, 5)).toBeCloseTo(0.5);
    expect(envelopeLevel(ENV, 10)).toBe(1);
    expect(envelopeLevel(ENV, 20)).toBeCloseTo(0.75);
    expect(envelopeLevel(ENV, 30)).toBe(0.5);
    expect(envelopeLevel(ENV, 500)).toBe(0.5);
  });

  it('releases from wherever the gate closed', () => {
    // Gate closes mid-attack at 0.5; release spans 40 ms from there.
    expect(envelopeLevel(ENV, 5, 5)).toBeCloseTo(0.5);
    expect(envelopeLevel(ENV, 25, 5)).toBeCloseTo(0.25);
    expect(envelopeLevel(ENV, 45, 5)).toBe(0);
  });

  it('schedules a held note up to its sustain', () => {
    expect(envelopePoints(ENV)).toEqual([
      { at: 0, value: 0 }, { at: 10, value: 1 }, { at: 30, value: 0.5 },
    ]);
  });

  it('schedules a gated note through its release', () => {
    expect(envelopePoints(ENV, 100)).toEqual([
      { at: 0, value: 0 }, { at: 10, value: 1 }, { at: 30, value: 0.5 },
      { at: 100, value: 0.5 }, { at: 140, value: 0 },
    ]);
  });

  it('cuts the attack short when the gate closes inside it', () => {
    expect(envelopePoints(ENV, 5)).toEqual([
      { at: 0, value: 0 }, { at: 5, value: 0.5 }, { at: 45, value: 0 },
    ]);
  });

  it('traces envelopeLevel with no decay: the attack reaches the peak, then steps to the sustain', () => {
    const e = resolveEnvelope({ attack: 10, decay: 0, sustain: 0.5, release: 20 });
    expect(envelopePoints(e, 50)).toEqual([
      { at: 0, value: 0 }, { at: 10, value: 1 }, { at: 10, value: 0.5 }, { at: 50, value: 0.5 }, { at: 70, value: 0 },
    ]);
    // Halfway through the attack, the ramp the points draw and the level agree.
    expect(envelopeLevel(e, 5)).toBeCloseTo(0.5);
    const held = resolveEnvelope({ attack: 0, decay: 0, sustain: 0.25 });
    expect(envelopePoints(held)).toEqual([{ at: 0, value: envelopeLevel(held, 0) }]);
  });

  it('is at zero at the gate with no release, where the scheduled curve ends', () => {
    const e = resolveEnvelope({ attack: 0, sustain: 1, release: 0 });
    expect(envelopeLevel(e, 100, 100)).toBe(0);
    expect(envelopePoints(e, 100).at(-1)).toEqual({ at: 100, value: 0 });
    expect(envelopeLevel(e, 99.9, 100)).toBe(1);
  });

  it('refuses a value no clamp puts in range', () => {
    expect(() => resolveEnvelope({ sustain: Number.NaN })).toThrow(RangeError);
    expect(() => resolveEnvelope({ attack: Number.POSITIVE_INFINITY })).toThrow(RangeError);
  });

  it('refuses a gate before the note starts rather than scheduling backward', () => {
    expect(() => envelopePoints(resolveEnvelope({ attack: 5 }), -1)).toThrow(RangeError);
    expect(() => envelopePoints(ENV, Number.NaN)).toThrow(RangeError);
  });

  it('starts at full level with no attack', () => {
    const e = resolveEnvelope({ attack: 0, decay: 0, sustain: 1, release: 10 });
    expect(envelopePoints(e, 50)).toEqual([
      { at: 0, value: 1 }, { at: 50, value: 1 }, { at: 60, value: 0 },
    ]);
  });

  it('is silent before the onset, with or without an attack or a gate', () => {
    for (const attack of [5, 0]) {
      const e = resolveEnvelope({ attack });
      expect(envelopeLevel(e, -1)).toBe(0);
      expect(envelopeLevel(e, -1, 100)).toBe(0);
    }
  });
});
