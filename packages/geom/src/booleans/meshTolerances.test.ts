import { describe, it, expect } from 'vitest';
import { PATH_M } from '../commands';
import { pathSignedArea } from '../paths/winding';
import { trianglesToPath } from './trianglesToPath';
import { bridge } from './meshOutline';
import { ringsToPath } from './ringsToPath';
import { crossingsOf } from './edgeCrossings';

const shifted = (xs: number[], dx: number): number[] => xs.map((v, i) => (i % 2 === 0 ? v + dx : v));

describe('trianglesToPath at large coordinates', () => {
  it('keeps a representable gap between float32 triangles far from the origin', () => {
    const mesh = new Float32Array(shifted([0, 0, 8, 0, 0, -8, 4, 0.25, 3, 3, 5, 3], 2 ** 20));
    const out = trianglesToPath(mesh, [0, 1, 2, 3, 4, 5]);
    expect(Math.abs(pathSignedArea(out))).toBeCloseTo(32 + 2.75, 3);
  });

  it('snaps no vertex by the size of a vertex no triangle uses', () => {
    const mesh = new Float32Array([0, 0, 100, 0, 0, 100, 50, 10, 52, 30, 48, 30, 16777216, 0]);
    const out = trianglesToPath(mesh, [0, 1, 2, 3, 4, 5]);
    expect(Math.abs(pathSignedArea(out))).toBeCloseTo(5000, 3);
  });

  it('keeps a gap near the short-coordinate end of a long slanted edge', () => {
    const mesh = new Float32Array([0, 0, 2 ** 20, 2 ** 20, 2 ** 20, 0, 1, 1.07, 2, 2.07, 1, 2]);
    const out = trianglesToPath(mesh, [0, 1, 2, 3, 4, 5]);
    expect(out.commands.filter((command) => command === PATH_M)).toHaveLength(2);
  });

  it('welds a rounded junction regardless of unused vertices', () => {
    const vertices = [0, 0, 3, 1, 0, -1, 1, Math.fround(1 / 3), 0, 1];
    const indices = [0, 1, 2, 0, 3, 4];
    const joined = trianglesToPath(vertices, indices);
    expect(joined.commands.filter((command) => command === PATH_M)).toHaveLength(1);
    const extended = [...vertices, 0.1, 2];
    expect(trianglesToPath(extended, indices)).toEqual(joined);
    expect(trianglesToPath(extended, [...indices, 5, 5, 5])).toEqual(joined);
  });

  it('keeps a thin float32 triangle far from the origin', () => {
    for (const h of [0.5, 0.0625]) {
      const out = trianglesToPath(new Float32Array([1e6, 0, 1e6 + 10, 0, 1e6 + 5, h]), [0, 1, 2]);
      expect(Math.abs(pathSignedArea(out))).toBeCloseTo(5 * h, 4);
    }
  });

  it('counts a double-precision triangle given twice, once each way, once', () => {
    for (const b of [2 ** 27, 2 ** 30]) {
      const mesh = [b, b, b, b + 1, b + 1, b];
      const out = trianglesToPath(mesh, [0, 1, 2, 0, 2, 1]);
      expect(Math.abs(pathSignedArea(out))).toBeCloseTo(0.5, 6);
    }
  });
});

describe('bridge', () => {
  it('joins a loop of a million points', () => {
    const loop: [number, number][] = [];
    for (let i = 0; i < 1_000_000; i++) loop.push([Math.cos(i), Math.sin(i)]);
    expect(bridge([loop])).toHaveLength(1_000_001);
  });
});

describe('crossingsOf', () => {
  it('finds no crossing between edges whose boxes overlap but which pass apart', () => {
    const edges = [
      { ax: 0, ay: -0.25, bx: 2, by: 0.75, n: 1 },
      { ax: 1, ay: 1e16, bx: 1, by: 0.5, n: 1 },
    ];
    expect(crossingsOf(edges).edge).toHaveLength(0);
  });
});

it('preserves the width of a narrow ring translated along its long axis', () => {
  for (const y of [0, 1e9]) {
    const path = ringsToPath([[0, y, 1, y, 1, y + 64, 0, y + 64]]);
    expect(Math.abs(pathSignedArea(path))).toBe(64);
  }
});

it('does not bend a mesh edge toward a nearby triangle tip', () => {
  for (const height of [-1, 0, 1]) {
    const mesh = new Float32Array([0, 0, 100, 0, 0, -100, 50, height, 40, 20, 60, 20].map((v) => v + 10_000_000));
    const out = trianglesToPath(mesh, [0, 1, 2, 3, 4, 5]);
    const area = 5000 + 10 * (20 - height) - (height < 0 ? 10 / 21 : 0);
    expect(Math.abs(pathSignedArea(out))).toBeCloseTo(area, 3);
  }
});

it('preserves gaps between facing float32 edges', () => {
  for (const [x, y, gap] of [[0, 1e6, 0.0625], [1e6, 0, 0.03125], [0, -(2 ** 20), 0.0625]]) {
    const mesh = new Float32Array([x, y, x + 10, y, x + 5, y - 5, x + 3, y + gap, x + 7, y + gap, x + 5, y + 5]);
    const out = trianglesToPath(mesh, [0, 1, 2, 3, 4, 5]);
    expect(Array.from(out.commands).filter((cmd) => cmd === PATH_M)).toHaveLength(2);
  }
});

it('traces point-touching components as separate loops', () => {
  const a = [0, 0, 2, 0, 2, 2, 0, 2];
  const b = [2, 2, 4, 2, 4, 4, 2, 4];
  const rotated = [...a.slice(4), ...a.slice(0, 4)];
  for (const rings of [[a, b], [b, a], [rotated, b]]) {
    const out = ringsToPath(rings);
    expect(Array.from(out.commands).filter((cmd) => cmd === PATH_M)).toHaveLength(2);
    expect(Math.abs(pathSignedArea(out))).toBe(8);
  }
  const mesh = trianglesToPath([...a, ...b], [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  expect(Array.from(mesh.commands).filter((cmd) => cmd === PATH_M)).toHaveLength(2);
});

it('preserves a hole meeting the outer boundary at a point', () => {
  const out = ringsToPath([[0, 0, 6, 0, 6, 6, 0, 6], [0, 3, 2, 4, 2, 2]]);
  expect(Math.abs(pathSignedArea(out))).toBe(34);
});
