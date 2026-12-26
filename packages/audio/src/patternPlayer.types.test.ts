import { describe, expect, it } from 'vitest';
import type { PatternEvent } from './patternPlayer';
import { patternVoicePeaks } from './patternLoad';
import type { SoundHandle } from './soundCache';

const kick = {} as SoundHandle;

describe('PatternEvent kinds exclude one another', () => {
  it('refuses a gate length, or a synth field, on a buffer hit', () => {
    const events: PatternEvent[] = [
      { step: 0, sound: kick },
      { step: 0, pitch: 220, length: 2 },
      { step: 0, noise: 'white', length: 0.5 },
      // @ts-expect-error a hit plays to its end and has no gate.
      { step: 0, sound: kick, length: 0.5 },
      // @ts-expect-error a hit has no envelope.
      { step: 0, sound: kick, envelope: { release: 10 } },
      // @ts-expect-error a note is not also a noise.
      { step: 0, pitch: 220, noise: 'white' },
      // @ts-expect-error noise has no pitch.
      { step: 0, noise: 'pink', glide: { to: 440 } },
      // @ts-expect-error a note has no rate: playNote takes none.
      { step: 0, pitch: 220, rate: 2 },
    ];
    expect(events).toHaveLength(8);
  });

  it('accepts another kind\'s field given as an explicit undefined', () => {
    const events: PatternEvent[] = [
      { step: 0, pitch: 220, sound: undefined, noise: undefined },
      { step: 0, sound: kick, length: undefined },
    ];
    expect(events).toHaveLength(2);
  });
});

describe('patternVoicePeaks result', () => {
  it('types a bus the pattern does not use as possibly absent', () => {
    const peaks = patternVoicePeaks([], { tempo: 120 });
    const sfx: number | undefined = peaks.sfx;
    expect(sfx).toBeUndefined();
    // @ts-expect-error a lookup may read undefined, so it is not a number.
    const n: number = peaks.sfx;
    expect(n).toBeUndefined();
  });
});
