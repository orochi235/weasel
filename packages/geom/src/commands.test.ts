import { describe, it, expect } from 'vitest';
import { PATH_COMMANDS, PATH_M, PATH_L, PATH_C, PATH_Q, PATH_Z, PATH_CMD_LENGTHS, pathCommandCoordCount, forEachSegment } from './commands';

describe('command constants', () => {
  it('match the canonical SVG-style codes', () => {
    expect([PATH_M, PATH_L, PATH_C, PATH_Q, PATH_Z]).toEqual([0, 1, 2, 3, 4]);
    expect(PATH_CMD_LENGTHS).toEqual([2, 2, 6, 4, 0]);
  });

  it('derives every lookup from the table', () => {
    for (const [name, row] of Object.entries(PATH_COMMANDS)) {
      expect(PATH_CMD_LENGTHS[row.code], name).toBe(row.coords);
      expect(pathCommandCoordCount(row.code), name).toBe(row.coords);
    }
    expect(pathCommandCoordCount(5)).toBeUndefined();
    expect(PATH_CMD_LENGTHS).toHaveLength(Object.keys(PATH_COMMANDS).length);
  });
});

describe('forEachSegment', () => {
  it('walks commands with the running pen position and coord offset', () => {
    // M 0,0  L 10,0  Z
    const commands = Uint8Array.of(PATH_M, PATH_L, PATH_Z);
    const coords = Float64Array.of(0, 0, 10, 0);
    const seen: Array<[number, number, number, number]> = [];
    forEachSegment(commands, coords, (cmd, ci, px, py) => { seen.push([cmd, ci, px, py]); }, { x: 0, y: 0 });
    expect(seen).toEqual([
      [PATH_M, 0, 0, 0],   // pen at origin before M consumes
      [PATH_L, 2, 0, 0],   // pen still at 0,0 entering the L
      [PATH_Z, 4, 10, 0],  // pen at 10,0 entering the Z
    ]);
  });
});

describe('forEachSegment pen bookkeeping', () => {
  it('keeps the pen at its start through a close with no subpath open', () => {
    const seen: Array<[number, number, number]> = [];
    forEachSegment(Uint8Array.of(PATH_Z, PATH_L), Float64Array.of(15, 7), (cmd, _ci, px, py) => { seen.push([cmd, px, py]); }, { x: 5, y: 7 });
    expect(seen).toEqual([[PATH_Z, 5, 7], [PATH_L, 5, 7]]);
  });

  it('returns the pen to the subpath start after Z', () => {
    // M 0,0  L 10,0  Z  L 5,5 — the trailing L starts from the subpath start.
    const commands = Uint8Array.of(PATH_M, PATH_L, PATH_Z, PATH_L);
    const coords = Float64Array.of(0, 0, 10, 0, 5, 5);
    const seen: Array<[number, number, number]> = [];
    forEachSegment(commands, coords, (cmd, _ci, px, py) => { seen.push([cmd, px, py]); }, { x: 0, y: 0 });
    expect(seen).toEqual([
      [PATH_M, 0, 0],
      [PATH_L, 0, 0],
      [PATH_Z, 10, 0],
      [PATH_L, 0, 0],
    ]);
  });

  it('reports the command index alongside the coord index', () => {
    const commands = Uint8Array.of(PATH_M, PATH_C, PATH_Z);
    const coords = Float64Array.of(0, 0, 1, 1, 2, 2, 3, 3);
    const seen: Array<[number, number]> = [];
    forEachSegment(commands, coords, (_cmd, ci, _px, _py, i) => { seen.push([i, ci]); }, { x: 0, y: 0 });
    expect(seen).toEqual([[0, 0], [1, 2], [2, 8]]);
  });

  it('stops when the visitor returns false', () => {
    const commands = Uint8Array.of(PATH_M, PATH_L, PATH_L);
    const coords = Float64Array.of(0, 0, 1, 1, 2, 2);
    const seen: number[] = [];
    forEachSegment(commands, coords, (_cmd, ci) => {
      seen.push(ci);
      return ci < 2;
    }, { x: 0, y: 0 });
    expect(seen).toEqual([0, 2]);
  });

  it('throws on a code PATH_COMMANDS does not declare, since it cannot know how far to advance', () => {
    const commands = Uint8Array.of(PATH_M, 99, PATH_L);
    const coords = Float64Array.of(0, 0, 1, 1);
    expect(() => forEachSegment(commands, coords, () => {}, { x: 0, y: 0 })).toThrow(/forEachSegment: unknown command code 99/);
  });

  it('validates the last visited command before stopping', () => {
    const commands = Uint8Array.of(PATH_M, 99);
    const coords = Float64Array.of(0, 0);
    const start = { x: 0, y: 0 };
    expect(() => forEachSegment(commands, coords, (cmd) => cmd !== 99, start)).toThrow(/unknown command code 99/);
    expect(() => forEachSegment(commands, coords, () => false, start)).not.toThrow();
  });

  it('lets the visitor name the unknown code first', () => {
    const commands = Uint8Array.of(PATH_M, 99);
    const coords = Float64Array.of(0, 0);
    expect(() => forEachSegment(commands, coords, (cmd) => {
      if (cmd === 99) throw new Error('mine: 99');
    }, { x: 0, y: 0 })).toThrow(/mine: 99/);
  });
});
