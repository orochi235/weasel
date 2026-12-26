import { describe, expect, it } from 'vitest';
import type { NoiseOptions, NoteOptions, PlayOptions } from './types';

describe('synth options refuse what a synth voice would ignore', () => {
  it('refuses a PlayOptions preset carrying loop or rate', () => {
    const preset: PlayOptions = { loop: true, rate: 2, gain: 0.5 };
    // @ts-expect-error a note sounds for its gate and has no loop.
    const note: NoteOptions = { ...preset, pitch: 'A4', duration: 250 };
    // @ts-expect-error noise sounds for its gate and has no loop.
    const noise: NoiseOptions = { ...preset, noise: 'pink', duration: 250 };
    expect([note, noise]).toHaveLength(2);
  });

  it('accepts a preset without them, and noise keeps its rate', () => {
    const preset: Omit<PlayOptions, 'loop' | 'rate'> = { gain: 0.5, pan: -1 };
    const note: NoteOptions = { ...preset, pitch: 'A4', duration: 250 };
    const noise: NoiseOptions = { ...preset, noise: 'pink', duration: 250, rate: 2 };
    expect([note, noise]).toHaveLength(2);
  });
});
