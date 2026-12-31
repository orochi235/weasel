import { describe, it, expect } from 'vitest';
import { scoreBar, SCORE_CUES, resolveScoreMood } from '@weasel-js/audio';
import type { DrawCommand } from '@weasel-js/renderer';
import { ROLL_PITCHES, scoreRoll } from '../score/scoreRoll';

const SIZE = { width: 320, height: 144 };

type RectCommand = Extract<DrawCommand, { kind: 'path' }> & {
  path: { kind: 'rect'; x: number; y: number; width: number; height: number };
};
const notes = (commands: readonly DrawCommand[]): RectCommand['path'][] =>
  commands
    .filter((c): c is RectCommand => c.kind === 'path' && c.path.kind === 'rect')
    .map((c) => c.path);

const barOf = (cue: string, bar: number) =>
  scoreBar(resolveScoreMood(SCORE_CUES.find((c) => c.name === cue)!.mood), bar);

describe('scoreRoll', () => {
  it('draws one bar per note, a step wide per step of its length', () => {
    const bars = notes(scoreRoll([{ step: 4, length: 2, pitch: { midi: 60 } }], SIZE));
    expect(bars).toHaveLength(1);
    expect(bars[0].x).toBeCloseTo(80);
    expect(bars[0].width).toBeCloseTo(40 - 2);
  });

  it('puts a higher note higher, and keeps every cue inside the roll', () => {
    const [low, high] = notes(scoreRoll([
      { step: 0, pitch: { midi: 48 } }, { step: 0, pitch: { midi: 72 } },
    ], SIZE));
    expect(high.y).toBeLessThan(low.y);
    expect(low.y - high.y).toBeCloseTo((24 / (ROLL_PITCHES.high - ROLL_PITCHES.low + 1)) * SIZE.height);
    const ends = [{ step: 0, pitch: { midi: ROLL_PITCHES.low } }, { step: 0, pitch: { midi: ROLL_PITCHES.high } }];
    for (const cue of [...SCORE_CUES.map((c) => barOf(c.name, 8)), ends]) {
      for (const bar of notes(scoreRoll(cue, SIZE))) {
        expect(bar.y).toBeGreaterThan(-1e-9);
        expect(bar.y + bar.height).toBeLessThan(SIZE.height + 1e-9);
      }
    }
  });

  it.each([SIZE, { width: 560, height: 230 }])('leaves space between two notes a semitone apart at %o', (size) => {
    const [root, above] = notes(scoreRoll([{ step: 0, pitch: { midi: 60 } }, { step: 0, pitch: { midi: 61 } }], size));
    expect(root.y - (above.y + above.height)).toBeGreaterThan(0.5);
  });

  it('shows dread as held tones and urgency as sixteenths', () => {
    const dread = notes(scoreRoll(barOf('dread', 8), SIZE));
    expect(dread.every((bar) => bar.x === 0 && bar.width > SIZE.width - 4)).toBe(true);
    const urgency = notes(scoreRoll(barOf('urgency', 0), SIZE));
    expect(new Set(urgency.map((bar) => bar.x)).size).toBe(16);
  });

  it('draws a silent note as the quietest, whether or not anything else sounds', () => {
    const opacities = (gains: number[]) =>
      scoreRoll(gains.map((gain) => ({ step: 0, pitch: { midi: 60 }, gain })), SIZE)
        .filter((c): c is RectCommand => c.kind === 'path' && c.path.kind === 'rect')
        .map((c) => c.fill?.paint && 'opacity' in c.fill.paint ? c.fill.paint.opacity : undefined);
    expect(opacities([0, 0])).toEqual([0.35, 0.35]);
    expect(opacities([0, 1])).toEqual([0.35, 1]);
  });
});
