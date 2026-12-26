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

  it('refuses a bus the engine does not have, at the call', async () => {
    const { engine } = await engineHarness();
    expect(() => createScore(engine, { mood: home('dread'), bus: 'nope' })).toThrow(/unknown bus/);
    expect(() => createScore(engine, { mood: home('dread'), bus: 'sfx' })).not.toThrow();
    expect(() => createScore(engine, { mood: home('dread') })).not.toThrow();
  });

  it('plays a mood set after start but before bar 0 is booked from bar 0', async () => {
    const { engine, run } = await engineHarness();
    const seen: string[] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (state) => seen.push(state.cue.name) });
    score.start(2000);
    score.setMood(home('wonder'));
    await run(2100);
    expect(seen).toEqual(['wonder']);
    expect(score.state().params.mode).toBe('lydian');
  });

  it('keeps its own copy of a mood, so editing the caller\'s object changes nothing', async () => {
    const { engine, run } = await engineHarness();
    const mood = { ...home('urgency') };
    const score = createScore(engine, { mood });
    score.start(0);
    await run(100);
    mood.urgency = Number.NaN;
    expect(score.state().mood).toEqual(home('urgency'));
    const next = { ...home('dread') };
    score.setMood(next);
    next.tension = Number.NaN;
    await run(2000);
    expect(score.mood()).toEqual(home('dread'));
    expect(score.state()).toMatchObject({ bar: 1, mood: home('dread') });
  });
});
