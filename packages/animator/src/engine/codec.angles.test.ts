import { describe, expect, it } from 'vitest';
import { createCodec, type Reader } from './codec';

const linear = (u: number) => u;
const TURN = 2 * Math.PI;
const vals = (r: Reader, n: number): number[] =>
  Array.from({ length: n }, (_, i) => r.cols[r.at + i]!);
/** `a` in [0, TURN): blits may answer an angle a whole number of turns from another. */
const once = (a: number): number => ((a % TURN) + TURN) % TURN;

describe('createCodec angle axes', () => {
  it('turns an angle axis the short way round and moves the rest straight', () => {
    const b = createCodec();
    const r = b.tween({ id: 1, ms: 1000, ease: linear, from: [0.75 * TURN, 0.75 * TURN], to: [0, 0], angles: [0] });
    b.frame(500);
    const [turned, straight] = vals(r, 2);
    expect(once(turned!)).toBeCloseTo(0.875 * TURN);
    expect(straight).toBeCloseTo(0.375 * TURN);
  });

  it('keeps subjects with angle axes apart from those of as many axes without', () => {
    const b = createCodec();
    const plain = b.tween({ id: 1, ms: 1000, ease: linear, from: [0.75 * TURN], to: [0] });
    const turned = b.tween({ id: 2, ms: 1000, ease: linear, from: [0.75 * TURN], to: [0], angles: [0] });
    b.frame(500);
    expect(vals(plain, 1)[0]).toBeCloseTo(0.375 * TURN);
    expect(once(vals(turned, 1)[0]!)).toBeCloseTo(0.875 * TURN);
  });

  it('refuses a voice whose angle axes differ from its subject’s', () => {
    const b = createCodec();
    const on = {};
    b.tween({ id: 1, on, ms: 1000, ease: linear, from: [1], to: [0], angles: [0] });
    expect(() => b.tween({ id: 2, on, ms: 1000, ease: linear, from: [1], to: [0] })).toThrow(/other angles/);
  });
});

describe('createCodec rotation axes', () => {
  it('shows a rotation played back to its start as its first frame, a unit quaternion', () => {
    const b = createCodec();
    const s = Math.SQRT1_2;
    const r = b.tween({ id: 1, on: {}, ms: 1000, ease: linear, from: [0, 0, s, s], to: [0, 0, 0, 1], rotations: [0] });
    b.frame(300);
    b.rate(1, -1);
    b.frame(500);
    expect(b.rewound(1)).toBe(true);
    const [x, y, z, w] = vals(r, 4);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
    expect(z).toBeCloseTo(s);
    expect(w).toBeCloseTo(s);
  });
});
