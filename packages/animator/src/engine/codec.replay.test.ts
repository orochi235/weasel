import { describe, expect, it } from 'vitest';
import { createCodec } from './codec';

const SPRING = { stiffness: 170, damping: 26, mass: 1 };
const steps = (b: ReturnType<typeof createCodec>, n: number, ms: number) => { for (let i = 0; i < n; i++) b.frame(ms); };

/** Two springs keeping clock 1: the first cued at 0, the second at 300; played to 500, back to 200. */
function rewoundLate() {
  const b = createCodec();
  b.spring({ id: 1, clock: 1, axes: 1, from: [10], to: [0], velocity: [0], ...SPRING });
  steps(b, 3, 100);
  b.spring({ id: 2, clock: 1, axes: 1, from: [4], to: [0], velocity: [0], ...SPRING });
  steps(b, 2, 100);
  b.rate(1, -1);
  steps(b, 3, 100);
  return b;
}

describe('a spring played back past its start, then forward', () => {
  it('holds its first frame until its clock gets back to where it was cued', () => {
    const b = rewoundLate();
    expect(b.clockOf(1)).toBeCloseTo(200);
    expect(b.rewound(2)).toBe(true);
    b.rate(1, 1);
    b.frame(50);
    expect(b.own(2)!.value[0]).toBeCloseTo(4);
    expect(b.rewound(2)).toBe(true);
  });

  it('plays its part again from there, as far in as the clock has passed it', () => {
    const b = rewoundLate();
    b.rate(1, 1);
    steps(b, 2, 50);
    b.frame(100);
    expect(b.rewound(2)).toBe(false);
    const fresh = createCodec();
    fresh.spring({ id: 9, axes: 1, from: [4], to: [0], velocity: [0], ...SPRING });
    fresh.frame(100);
    expect(b.own(2)!.value[0]).toBeCloseTo(fresh.own(9)!.value[0]!, 3);
    expect(b.own(2)!.value[0]).toBeLessThan(4);
  });

  it('starts partway through a frame whose clock passes where it was cued', () => {
    const b = rewoundLate();
    b.rate(1, 1);
    b.frame(50);
    b.frame(100);
    expect(b.rewound(2)).toBe(false);
    const fresh = createCodec();
    fresh.spring({ id: 9, axes: 1, from: [4], to: [0], velocity: [0], ...SPRING });
    fresh.frame(50);
    expect(b.own(2)!.value[0]).toBeCloseTo(fresh.own(9)!.value[0]!, 3);
    expect(b.own(2)!.value[0]).toBeLessThan(4);
  });

  it('stays at its first frame while the clock plays backward', () => {
    const b = rewoundLate();
    steps(b, 2, 50);
    expect(b.own(2)!.value[0]).toBeCloseTo(4);
    expect(b.rewound(2)).toBe(true);
  });
});
