import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { pathFromD } from './pathFromD';
import { pathToD } from './pathToD';

describe('pathToD', () => {
  it('opens a path with no leading M at the implied pen', () => {
    const p: PolygonPath = {
      kind: 'polygon',
      commands: Uint8Array.of(PATH_L, PATH_L),
      coords: Float32Array.of(10, 0, 10, 10),
      fillRule: 'nonzero',
    };
    expect(pathToD(p)).toBe('M0 0L10 0L10 10');
    expect(Array.from(pathFromD(pathToD(p)).commands)).toEqual([PATH_M, PATH_L, PATH_L]);
  });

  it('opens it at the origin when the path has one', () => {
    const p: PolygonPath = {
      kind: 'polygon',
      commands: Uint8Array.of(PATH_L, PATH_Z),
      coords: Float32Array.of(10, 0),
      origin: { x: 5, y: 7 },
      fillRule: 'nonzero',
    };
    expect(pathToD(p)).toBe('M5 7L15 7Z');
  });

  it('adds nothing when the path opens with M', () => {
    const p: PolygonPath = {
      kind: 'polygon',
      commands: Uint8Array.of(PATH_M, PATH_L),
      coords: Float32Array.of(1, 2, 3, 4),
      fillRule: 'nonzero',
    };
    expect(pathToD(p)).toBe('M1 2L3 4');
  });

  it('writes nothing for a close with no subpath open, so it draws no dot', () => {
    const p: PolygonPath = {
      kind: 'polygon',
      commands: Uint8Array.of(PATH_Z, PATH_M, PATH_L, PATH_Z, PATH_Z),
      coords: Float32Array.of(20, 20, 30, 20),
      fillRule: 'nonzero',
    };
    expect(pathToD(p)).toBe('M20 20L30 20Z');
  });

  it('opens at the origin a path whose drawing starts after a stray close', () => {
    const p: PolygonPath = {
      kind: 'polygon',
      commands: Uint8Array.of(PATH_Z, PATH_L),
      coords: Float32Array.of(10, 0),
      origin: { x: 5, y: 7 },
      fillRule: 'nonzero',
    };
    expect(pathToD(p)).toBe('M5 7L15 7');
  });
});
