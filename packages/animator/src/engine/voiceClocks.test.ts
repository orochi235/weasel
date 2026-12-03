import { describe, expect, it } from 'vitest';
import { createCodec } from './codec';

const SPRING = { axes: 1, from: [0], to: [1], velocity: [0], stiffness: 170, damping: 26, mass: 1 };

describe("an animation's clock, kept by its voices", () => {
  it("reads a tween's voice time through its rate, its pauses and a turn backward", () => {
    const codec = createCodec();
    codec.tween({ id: 1, ms: 1000, ease: (u) => u, from: [0], to: [1] });
    codec.frame(100);
    expect(codec.clockOf(1)).toBe(100);
    codec.rate(1, 0.5);
    codec.frame(100);
    expect(codec.clockOf(1)).toBe(150);
    codec.rate(1, 0);
    codec.frame(100);
    expect(codec.clockOf(1)).toBe(150);
    codec.rate(1, -1);
    codec.frame(50);
    expect(codec.clockOf(1)).toBe(100);
  });

  it('reads on from where it stood through a re-cue', () => {
    const codec = createCodec();
    codec.spring({ id: 1, ...SPRING });
    codec.frame(100);
    codec.recue(1, [0.5], [0], [1]);
    codec.frame(50);
    expect(codec.clockOf(1)).toBe(150);
  });

  it('runs on from the next voice when the one it read leaves, at the rate every voice on it takes', () => {
    const codec = createCodec();
    codec.spring({ id: 1, ...SPRING });
    codec.frame(100);
    codec.rate(1, 2);
    codec.spring({ id: 2, clock: 1, ...SPRING });
    codec.stop(1);
    codec.frame(50);
    expect(codec.clockOf(1)).toBe(200);
    codec.stop(2);
    codec.frame(50);
    expect(codec.clockOf(1)).toBe(200);
  });

  it('starts where it is seated, and is gone once released', () => {
    const codec = createCodec();
    codec.tween({ id: 1, ms: 1000, ease: (u) => u, from: [0], to: [1], atEnd: true });
    codec.seat(1, 400);
    codec.rate(1, -1);
    codec.frame(100);
    expect(codec.clockOf(1)).toBe(300);
    codec.stop(1);
    codec.release(1);
    expect(codec.clockOf(1)).toBeUndefined();
  });
});
