import { describe, expect, it } from 'vitest';
import { pathFromD } from './pathFromD';
import { transformPath } from './transformPath';
import { isPathMove, pathMapFor } from './pathMap';
import { polygonFromPoints } from './builder';
import { PATH_L } from '../commands';
import type { PolygonPath } from '../path';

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

  const round = { shape: 'round', radius: 10 } as const;
  const square = (side: number): PolygonPath => ({
    ...polygonFromPoints([{ x: 0, y: 0 }, { x: side, y: 0 }, { x: side, y: side }, { x: 0, y: side }]),
    corners: [round, round, round, round],
  });

  it('compares the outlines rounded corners draw', () => {
    const m = pathMapFor(square(40), transformPath(square(40), [2, 0, 0, 2, 0, 0]))!;
    [2, 0, 0, 2, 0, 0].forEach((v, i) => expect(m[i]).toBeCloseTo(v, 5));
    expect(pathMapFor(square(40), { ...square(80), corners: square(40).corners })).toBeNull();
    expect(isPathMove(pathMapFor(square(40), transformPath(square(40), [1, 0, 0, 1, 5, 6]))!)).toBe(true);
  });

  it('counts the start a path draws from before its first moveto', () => {
    const lines = (pts: number[]): PolygonPath => ({ kind: 'polygon', fillRule: 'nonzero', commands: new Uint8Array([PATH_L, PATH_L, PATH_L]), coords: Float32Array.from(pts) });
    const a = lines([10, 0, 10, 10, 20, 10]);
    expect(pathMapFor(a, lines([15, 0, 15, 10, 25, 10]))).toBeNull();
    const moved = pathMapFor(a, transformPath(a, [1, 0, 0, 1, 5, 0]))!;
    expect(isPathMove(moved)).toBe(true);
    expect(moved[4]).toBeCloseTo(5, 5);
  });

  it('tells a resize from a move far from the origin', () => {
    const far = transformPath(polygonFromPoints([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }]), [1, 0, 0, 1, 2e6, 0]);
    const wider = transformPath(polygonFromPoints([{ x: 0, y: 0 }, { x: 21, y: 0 }, { x: 21, y: 20 }, { x: 0, y: 20 }]), [1, 0, 0, 1, 2e6, 0]);
    const m = pathMapFor(far, wider)!;
    expect(isPathMove(m)).toBe(false);
    expect(m[0]).toBeCloseTo(1.05, 5);
  });
});
