import { describe, expect, it } from 'vitest';
import type { TargetAxes } from '../target';
import { lineBetween, offsetValue } from './axesMath';

const turn = (a: number): number[] => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
const axes: TargetAxes<number[]> = { count: 6, angles: [1], rotations: [2], to: (v) => v.slice(), from: (a) => Array.from(a) };

describe('lineBetween', () => {
  it('goes the short way round an angle and the short arc of a rotation', () => {
    const at = lineBetween(axes, [0, 3, ...turn(0)], [10, -3, ...turn(1)]);
    const half = at(0.5);
    expect(half[0]).toBeCloseTo(5);
    expect(Math.cos(half[1]!)).toBeCloseTo(-1);
    turn(0.5).forEach((x, i) => expect(half[2 + i]).toBeCloseTo(x));
    expect(at(1)).toEqual([10, -3, ...turn(1)].map((x) => expect.closeTo(x)));
  });
});

describe('offsetValue', () => {
  it('adds a plain axis and turns a rotation', () => {
    const v = offsetValue(axes, [1, 0, ...turn(0.5)], [2, 0, ...turn(0.25)]);
    expect(v[0]).toBe(3);
    turn(0.75).forEach((x, i) => expect(v[2 + i]).toBeCloseTo(x));
  });
});
