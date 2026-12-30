import { describe, expect, it, vi } from 'vitest';
import { PATH_L, PATH_M, PATH_Z, boundsOfPath, pathContainsPoint, reversePath, type PolygonPath } from '@weasel-js/geom';
import { derivedPartsOf, pathFromParts } from './derivedParts';

/** Closed square contours, all wound the same way, under `fillRule`. */
function squares(fillRule: 'nonzero' | 'evenodd', ...boxes: [number, number, number][]): PolygonPath {
  const commands: number[] = [];
  const coords: number[] = [];
  for (const [x, y, s] of boxes) {
    commands.push(PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z);
    coords.push(x, y, x + s, y, x + s, y + s, x, y + s);
  }
  return { kind: 'polygon', commands: new Uint8Array(commands), coords: new Float32Array(coords), fillRule };
}

describe('pathFromParts', () => {
  const ring = squares('evenodd', [0, 0, 100], [40, 40, 20]);
  const far = squares('nonzero', [200, 0, 10]);

  it('keeps an evenodd part\'s hole empty in the whole, beside other parts', () => {
    const whole = pathFromParts([{ path: ring }, { path: far }])!;
    expect(pathContainsPoint(ring, 50, 50)).toBe(false);
    expect(pathContainsPoint(whole, 50, 50)).toBe(false);
    expect(pathContainsPoint(whole, 10, 10)).toBe(true);
    expect(pathContainsPoint(whole, 205, 5)).toBe(true);
    expect(derivedPartsOf(whole)).toHaveLength(2);
  });

  it('answers the same whatever the part count', () => {
    expect(pathContainsPoint(pathFromParts([{ path: ring }])!, 50, 50)).toBe(false);
    expect(pathContainsPoint(pathFromParts([{ path: ring }, { path: ring }])!, 50, 50)).toBe(false);
  });

  it('fills where two parts wound opposite ways overlap', () => {
    const a = squares('nonzero', [0, 0, 100]);
    const mirrored = reversePath(squares('nonzero', [50, 0, 100]));
    expect(pathContainsPoint(pathFromParts([{ path: a }, { path: mirrored }])!, 75, 50)).toBe(true);
  });

  it('keeps an open line beside an evenodd part', () => {
    const line: PolygonPath = {
      kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L]), coords: new Float32Array([300, 0, 400, 0]), fillRule: 'nonzero',
    };
    const whole = pathFromParts([{ path: ring }, { path: line, stroke: null }])!;
    expect(boundsOfPath(whole).x + boundsOfPath(whole).width).toBe(400);
    expect(pathContainsPoint(whole, 50, 50)).toBe(false);
  });

  it.each([false, true])('keeps each open part\'s own open-fill policy, reversed: %s', (reversed) => {
    const triangle = (x: number, openFill: 'close' | 'none'): PolygonPath => ({
      kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
      coords: new Float32Array([x, 0, x + 100, 0, x, 100]), fillRule: 'nonzero', openFill,
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const parts = [{ path: triangle(0, 'close') }, { path: triangle(200, 'none') }];
      const whole = pathFromParts(reversed ? parts.reverse() : parts)!;
      expect(pathContainsPoint(whole, 20, 20)).toBe(true);
      expect(pathContainsPoint(whole, 220, 20)).toBe(false);
      const b = boundsOfPath(whole);
      expect([b.x, b.x + b.width, b.y + b.height]).toEqual([0, 300, 100]);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});

it('combines each independently filled region even when a contour crosses itself', () => {
  for (const height of [20, 24]) {
    const crossed: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 20, 20, 0, height, 20, 0]),
      fillRule: 'nonzero',
    };
    for (const overlap of [squares('nonzero', [8, 2, 3]), squares('nonzero', [8, 15, 3])]) {
      const paths = [crossed, overlap];
      const whole = pathFromParts(paths.map((path) => ({ path })))!;
      for (let y = 0.23; y < height; y += 1.13) {
        for (let x = 0.41; x < 20; x += 1.19) {
          expect(pathContainsPoint(whole, x, y), `point ${x}, ${y}`).toBe(paths.some((path) => pathContainsPoint(path, x, y)));
        }
      }
    }
  }
});
