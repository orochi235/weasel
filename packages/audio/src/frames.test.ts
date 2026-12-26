import { describe, expect, it } from 'vitest';
import { frameAt } from './frames';

const RATE = 48000;

describe('frameAt', () => {
  it('takes the first frame at or after the time', () => {
    expect(frameAt(10.4 / RATE, RATE)).toBe(11);
    expect(frameAt(10.6 / RATE, RATE)).toBe(11);
    expect(frameAt(1.000005, RATE)).toBe(48001);
  });

  it('reads a time a whole number of frames in as that frame, through floating-point error', () => {
    for (const n of [0, 1, 7, 127, 48000, 48001, 1234567, 3e8]) expect(frameAt(n / RATE, RATE)).toBe(n);
    expect(frameAt(0.1, 44100)).toBe(4410);
    expect(frameAt(1000 / 1000, RATE)).toBe(48000);
  });

  it('passes Infinity through', () => {
    expect(frameAt(Infinity, RATE)).toBe(Infinity);
  });
});
