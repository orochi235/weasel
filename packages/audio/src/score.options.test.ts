import { describe, expect, it } from 'vitest';
import { createScore } from './score';
import { SCORE_CUES, type ScoreMood } from './scoreMood';
import { engineHarness } from './testing/engineHarness';

const home = (name: string): ScoreMood => SCORE_CUES.find((c) => c.name === name)!.mood;

describe('createScore options', () => {
  it('refuses a gain or tonic it could not play, at the call', async () => {
    const { engine } = await engineHarness();
    expect(() => createScore(engine, { mood: home('dread'), gain: Number.NaN })).toThrow(RangeError);
    expect(() => createScore(engine, { mood: home('dread'), gain: Number.POSITIVE_INFINITY })).toThrow(RangeError);
    expect(() => createScore(engine, { mood: home('dread'), tonic: Number.NaN })).toThrow(RangeError);
    expect(() => createScore(engine, { mood: home('dread'), gain: 0.2, tonic: 3 })).not.toThrow();
  });
});
