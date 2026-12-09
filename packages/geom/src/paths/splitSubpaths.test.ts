import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { placeSubpaths, splitSubpaths } from './splitSubpaths';

const polygon = (commands: number[], coords: number[]): PolygonPath =>
  ({ kind: 'polygon', commands: Uint8Array.from(commands), coords: Float32Array.from(coords), fillRule: 'nonzero' });

describe('placeSubpaths', () => {
  it('gives a first subpath that opens without an M the M it implies', () => {
    const placed = placeSubpaths(polygon([PATH_L, PATH_L, PATH_Z, PATH_M, PATH_L, PATH_Z], [10, 0, 10, 10, 50, 50, 60, 50]));
    expect(Array.from(placed[0].sub.commands)).toEqual([PATH_M, PATH_L, PATH_L, PATH_Z]);
    expect(Array.from(placed[0].sub.coords)).toEqual([0, 0, 10, 0, 10, 10]);
    expect(Array.from(placed[0].sources)).toEqual([-1, 0, 1]);
    expect(Array.from(placed[1].sub.commands)).toEqual([PATH_M, PATH_L, PATH_Z]);
  });

  it('finds no subpath where no command opens one', () => {
    expect(placeSubpaths(polygon([], []))).toEqual([]);
    const placed = placeSubpaths(polygon([PATH_Z, PATH_M, PATH_L], [0, 0, 10, 0]));
    expect(placed.map((p) => Array.from(p.sub.commands))).toEqual([[PATH_M, PATH_L]]);
    expect(Array.from(placed[0].sources)).toEqual([0, 1]);
  });

  it('adds the implied M to an implicit subpath of any length', () => {
    const n = 1_000_000; // past the engine's argument limit when spread into a call
    const commands = [PATH_M, PATH_L, PATH_Z, ...new Array<number>(n).fill(PATH_L)];
    const coords = [0, 0, 10, 0, ...Array.from({ length: 2 * n }, (_, i) => i)];
    const subs = splitSubpaths(polygon(commands, coords));
    expect(subs).toHaveLength(2);
    expect(subs[1].commands.length).toBe(n + 1);
    expect(subs[1].commands[0]).toBe(PATH_M);
    expect(subs[1].coords.length).toBe(2 * n + 2);
    expect(subs[1].coords[2 * n + 1]).toBe(2 * n - 1);
  });
});
