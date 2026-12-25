import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/core';
import { runsOf } from './install';

describe('runsOf', () => {
  it('reads a line jump followed by a straight leg as the route drawn, its last leg included', () => {
    const [run, ...rest] = runsOf(pathFromD('M0 0 L40 0 C45 -5 55 -5 60 0 L100 0'));
    expect(rest).toEqual([]);
    expect(run![0]).toEqual({ x: 0, y: 0 });
    expect(run!.at(-1)).toEqual({ x: 100, y: 0 });
    // Every point is on the drawn route: the curve's flattening, never its control points.
    for (const p of run!) expect(p.y).toBeGreaterThanOrEqual(-5 * 0.75 - 1e-9);
    expect(run!.some((p) => p.x > 40 && p.x < 60 && p.y < 0)).toBe(true);
  });

  it('reads the same route without its jump as the straight run under it', () => {
    expect(runsOf(pathFromD('M0 0 L40 0 C45 -5 55 -5 60 0 L100 0'), true)).toEqual([[{ x: 0, y: 0 }, { x: 100, y: 0 }]]);
  });

  it('reads a jump near the start and one near the end alike', () => {
    expect(runsOf(pathFromD('M0 0 L5 0 C7 -4 13 -4 15 0 L85 0 C87 -4 93 -4 95 0 L100 0'), true)).toEqual([[{ x: 0, y: 0 }, { x: 100, y: 0 }]]);
    const [drawn] = runsOf(pathFromD('M0 0 L5 0 C7 -4 13 -4 15 0 L85 0 C87 -4 93 -4 95 0 L100 0'));
    expect(drawn!.at(-1)).toEqual({ x: 100, y: 0 });
  });

  it('reads a connector split across pages as its two stubs', () => {
    expect(runsOf(pathFromD('M0 0 L10 0 M90 0 L100 0'))).toEqual([
      [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      [{ x: 90, y: 0 }, { x: 100, y: 0 }],
    ]);
  });
});
