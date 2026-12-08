import { describe, expect, it } from 'vitest';
import { pathFromD } from './pathFromD';
import { transformPath } from './transformPath';
import { isPathMove, pathMapFor } from './pathMap';

const wave = pathFromD('M 0 0 C 10 20 20 -20 30 0 L 30 40 Z');

describe('pathMapFor', () => {
  it('answers a move as one, with an exact identity linear part', () => {
    const m = pathMapFor(wave, transformPath(wave, [1, 0, 0, 1, 12.5, -3]))!;
    expect(isPathMove(m)).toBe(true);
    expect(m[4]).toBeCloseTo(12.5, 5);
    expect(m[5]).toBeCloseTo(-3, 5);
  });

  it('finds the map a turn and a stretch make', () => {
    const turn: [number, number, number, number, number, number] = [0, 2, -1, 0, 5, 7];
    const m = pathMapFor(wave, transformPath(wave, turn))!;
    expect(isPathMove(m)).toBe(false);
    m.forEach((v, i) => expect(v).toBeCloseTo(turn[i]!, 5));
  });

  it('refuses a reshape and a path drawn by other commands', () => {
    expect(pathMapFor(wave, pathFromD('M 0 0 C 10 20 20 -20 30 0 L 31 40 Z'))).toBeNull();
    expect(pathMapFor(wave, pathFromD('M 0 0 L 30 0 L 30 40 Z'))).toBeNull();
  });
});
