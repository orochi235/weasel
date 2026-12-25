import { describe, expect, it } from 'vitest';
import { scoreBar } from './scoreBar';
import { checkScoreMood, readScoreCue, SCORE_CUES, SCORE_LAYERS, resolveScoreMood, type ScoreMood } from './scoreMood';

const home = (name: string): ScoreMood => SCORE_CUES.find((c) => c.name === name)!.mood;

describe('readScoreCue', () => {
  it('names each cue at its own home, with the whole weight', () => {
    for (const cue of SCORE_CUES) {
      const reading = readScoreCue(cue.mood);
      expect(reading.name).toBe(cue.name);
      expect(reading.weights[cue.name]).toBe(1);
    }
  });

  it('weighs the cues a mood sits between, summing to 1', () => {
    const a = home('dread');
    const b = home('investigation');
    const mid = {
      valence: (a.valence + b.valence) / 2,
      tension: (a.tension + b.tension) / 2,
      urgency: (a.urgency + b.urgency) / 2,
    };
    const { weights } = readScoreCue(mid);
    expect(weights.dread).toBeCloseTo(weights.investigation, 9);
    expect(weights.dread).toBeGreaterThan(weights.wonder);
    expect(Object.values(weights).reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 9);
  });

  it('reads a mood outside the axes as the nearest one inside', () => {
    expect(readScoreCue({ valence: -9, tension: 9, urgency: -9 }).name).toBe('dread');
  });
});

describe('resolveScoreMood', () => {
  it('makes dread sustained, low, pulseless and dissonant', () => {
    expect(resolveScoreMood(home('dread'))).toMatchObject({
      density: 0, articulation: 'sustained', harmony: 'cluster', register: 36, mode: 'phrygian',
    });
  });

  it('makes investigation a layered minor ostinato', () => {
    const p = resolveScoreMood(home('investigation'));
    expect(p).toMatchObject({ mode: 'aeolian', articulation: 'plucked', harmony: 'triadic' });
    expect(p.density).toBeGreaterThan(0);
    expect(p.layers).toBeGreaterThan(1);
  });

  it('makes wonder Lydian, open and soft', () => {
    const p = resolveScoreMood(home('wonder'));
    expect(p).toMatchObject({ mode: 'lydian', articulation: 'sustained', harmony: 'triadic' });
    expect(p.spread).toBeGreaterThanOrEqual(2);
    expect(p.attack).toBeGreaterThanOrEqual(200);
  });

  it('makes urgency driving sixteenths on fourths and fifths', () => {
    const p = resolveScoreMood(home('urgency'));
    expect(p).toMatchObject({ density: 4, articulation: 'plucked', harmony: 'quartal', harmonicRhythm: 1 });
    expect(p.tempo).toBeGreaterThanOrEqual(120);
  });

  it('moves each parameter with one axis and no other', () => {
    const base = { valence: 0, tension: 0.5, urgency: 0.5 };
    const p = resolveScoreMood(base);
    const v = resolveScoreMood({ ...base, valence: 1 });
    const t = resolveScoreMood({ ...base, tension: 1 });
    const u = resolveScoreMood({ ...base, urgency: 1 });
    const same = (a: object, b: object, keys: string[]) =>
      expect(keys.map((k) => (a as never)[k])).toEqual(keys.map((k) => (b as never)[k]));
    same(p, v, ['tempo', 'density', 'articulation', 'harmonicRhythm', 'attack', 'harmony', 'layers']);
    same(p, t, ['tempo', 'density', 'articulation', 'harmonicRhythm', 'attack', 'mode', 'register', 'spread']);
    same(p, u, ['mode', 'register', 'spread', 'harmony', 'layers']);
    expect([v.mode, t.harmony, u.tempo]).not.toEqual([p.mode, p.harmony, p.tempo]);
  });
});

describe('checkScoreMood', () => {
  it('refuses a mood with an axis missing or not a number', () => {
    expect(() => checkScoreMood({ valence: 0.5, tension: 0.2 } as ScoreMood)).toThrow(RangeError);
    expect(() => checkScoreMood({ valence: 0.5, tension: 0.2, urgency: '1' } as unknown as ScoreMood)).toThrow(RangeError);
    expect(() => checkScoreMood({ valence: Number.NEGATIVE_INFINITY, tension: 0.2, urgency: 1 })).not.toThrow();
  });

  it('reports no more layers than a fully built bar plays, each one adding notes', () => {
    for (let i = 0; i <= 40; i++) {
      const p = resolveScoreMood({ valence: 0, tension: i / 40, urgency: 0.6 });
      const built = (layers: number) => scoreBar({ ...p, layers }, 0, {}, 100);
      for (let n = 2; n <= p.layers; n++) expect(built(n).length).toBeGreaterThan(built(n - 1).length);
      expect(p.layers).toBeLessThanOrEqual(SCORE_LAYERS);
    }
    const top = resolveScoreMood({ valence: 0, tension: 1, urgency: 0.6 });
    expect(scoreBar({ ...top, layers: SCORE_LAYERS + 1 }, 0, {}, 100)).toEqual(scoreBar(top, 0, {}, 100));
  });
});
