import { describe, it, expect } from 'vitest';
import { pathToMultiPolygon, multiPolygonToPath, type MultiPolygon, type Ring } from './adapter';
import { PATH_M, PATH_L, PATH_Z } from '../commands';
import type { RectPath, PolygonPath } from '../path';
import { pathContainsPoint } from '../pathHitTest';
import { clipper } from './clipper';

describe('pathToMultiPolygon', () => {
  it('leaves the overlap of two opposed crossing rings empty under nonzero, past the cut\'s segment limit', () => {
    const n = 3000;
    const ring = (cx: number, dir: 1 | -1) => Array.from({ length: n }, (_, i) => {
      const a = (dir * 2 * Math.PI * i) / n;
      return [cx + 10 * Math.cos(a), 10 * Math.sin(a)];
    }).flat();
    const sub = [PATH_M, ...Array<number>(n - 1).fill(PATH_L), PATH_Z];
    const mp = pathToMultiPolygon({
      kind: 'polygon',
      fillRule: 'nonzero',
      commands: new Uint8Array([...sub, ...sub]),
      coords: new Float32Array([...ring(0, 1), ...ring(12, -1)]),
    });
    const path = multiPolygonToPath(clipper.union(mp));
    expect(pathContainsPoint(path, -5, 0)).toBe(true);
    expect(pathContainsPoint(path, 6, 0)).toBe(false);
    expect(pathContainsPoint(path, 17, 0)).toBe(true);
  });

  it('leaves a pentagram\'s center empty under evenodd, past the cut\'s segment limit', () => {
    const tip = Array.from({ length: 5 }, (_, i) => {
      const a = Math.PI / 2 + (4 * Math.PI * i) / 5;
      return [10 * Math.cos(a), 10 * Math.sin(a)];
    });
    const perEdge = 1000;
    const coords = tip.flatMap(([x0, y0], i) => {
      const [x1, y1] = tip[(i + 1) % 5];
      return Array.from({ length: perEdge }, (_, k) => [x0 + ((x1 - x0) * k) / perEdge, y0 + ((y1 - y0) * k) / perEdge]).flat();
    });
    const n = coords.length / 2;
    const mp = pathToMultiPolygon({
      kind: 'polygon',
      fillRule: 'evenodd',
      commands: new Uint8Array([PATH_M, ...Array<number>(n - 1).fill(PATH_L), PATH_Z]),
      coords: new Float32Array(coords),
    });
    const path = multiPolygonToPath(clipper.union(mp));
    expect(pathContainsPoint(path, 0, 0)).toBe(false);
    expect(pathContainsPoint(path, 0, 8)).toBe(true);
  });

  it('keeps a small hole in a path whose origin lies far from 0', () => {
    const mp = pathToMultiPolygon({
      kind: 'polygon',
      fillRule: 'nonzero',
      origin: { x: 1e9, y: 1e9 },
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z, PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 0, 10, 10, 0, 10, 3, 3, 3, 7, 7, 7, 7, 3]),
    });
    expect(mp.map((polygon) => polygon.length)).toEqual([2]);
  });

  it('emits a single 4-corner ring for a RectPath', () => {
    const rect: RectPath = { kind: 'rect', x: 0, y: 0, width: 10, height: 20 };
    const mp = pathToMultiPolygon(rect);
    // One polygon, one ring, 4 corners + repeat of first (closed).
    expect(mp).toHaveLength(1);
    expect(mp[0]).toHaveLength(1);
    expect(mp[0][0]).toEqual([
      [0, 0],
      [10, 0],
      [10, 20],
      [0, 20],
      [0, 0],
    ]);
  });

  it('emits a closed ring for an explicit triangle PolygonPath', () => {
    const tri: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 0, 5, 10]),
      fillRule: 'nonzero',
    };
    const mp = pathToMultiPolygon(tri);
    expect(mp).toHaveLength(1);
    expect(mp[0]).toHaveLength(1);
    expect(mp[0][0]).toEqual([
      [0, 0],
      [10, 0],
      [5, 10],
      [0, 0],
    ]);
  });

  it('closes an open (no-Z) contour implicitly', () => {
    const open: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
      coords: new Float32Array([0, 0, 10, 0, 5, 10]),
      fillRule: 'nonzero',
    };
    const mp = pathToMultiPolygon(open);
    expect(mp[0][0][mp[0][0].length - 1]).toEqual([0, 0]);
  });

  it('collapses a nested same-winding contour under nonzero into one polygon', () => {
    const two: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([
        PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,
        PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,
      ]),
      coords: new Float32Array([
        0, 0, 10, 0, 10, 10, 0, 10,
        2, 2, 8, 2, 8, 8, 2, 8,
      ]),
      fillRule: 'nonzero',
    };
    const mp = pathToMultiPolygon(two);
    expect(mp).toHaveLength(1);
    expect(mp[0]).toHaveLength(1);
  });

  it('throws on an unknown command rather than misreading the coord stream', () => {
    const bogus: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, 99, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 0, 5, 10]),
      fillRule: 'nonzero',
    };
    expect(() => pathToMultiPolygon(bogus)).toThrow(/pathToMultiPolygon: unknown command 99/);
  });
});

describe('multiPolygonToPath', () => {
  it('emits one M/L*/Z per ring with nonzero fillRule', () => {
    const mp: MultiPolygon = [
      [[
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
        [0, 0],
      ]],
    ];
    const path = multiPolygonToPath(mp);
    expect(path.kind).toBe('polygon');
    expect(path.fillRule).toBe('nonzero');
    expect(Array.from(path.commands)).toEqual([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]);
    expect(Array.from(path.coords)).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
  });

  it('returns an empty PolygonPath for an empty MultiPolygon', () => {
    const path = multiPolygonToPath([]);
    expect(path.kind).toBe('polygon');
    expect(path.commands.length).toBe(0);
    expect(path.coords.length).toBe(0);
    expect(path.fillRule).toBe('nonzero');
  });

  it('emits one M…L…Z run per ring, holes included', () => {
    const p = multiPolygonToPath([[
      [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
      [[2, 2], [2, 4], [4, 4], [4, 2], [2, 2]],
    ]]);
    expect(Array.from(p.commands)).toEqual([
      PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,
      PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,
    ]);
    expect(p.coords).toHaveLength(16);
  });

  it('skips rings with fewer than three unique vertices', () => {
    const p = multiPolygonToPath([[[[0, 0], [1, 1], [0, 0]]]]);
    expect(p.commands).toHaveLength(0);
  });
});

describe('multiPolygonToPath of polygons that overlap', () => {
  const square = (x0: number, y0: number, x1: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  const turned = (ring: Ring): Ring => ring.slice().reverse();
  const a = square(0, 0, 10, 10);
  const b = turned(square(5, 0, 15, 10));

  it.each([['one order', [[a], [b]]], ['the other', [[b], [a]]]] as [string, MultiPolygon][])('fills shells of opposite winding, in %s', (_name, mp) => {
    const path = multiPolygonToPath(mp);
    for (const x of [2, 7, 12]) expect(pathContainsPoint(path, x, 5)).toBe(true);
    expect(pathContainsPoint(path, 17, 5)).toBe(false);
  });

  it("fills another polygon's hole where one covers it, and leaves the rest of it empty", () => {
    const hole = square(2, 2, 8, 8);
    for (const cover of [square(5, 4, 12, 6), turned(square(5, 4, 12, 6))]) {
      for (const h of [hole, turned(hole)]) {
        const path = multiPolygonToPath([[a, h], [cover]]);
        expect(pathContainsPoint(path, 6, 5)).toBe(true);
        expect(pathContainsPoint(path, 9, 5)).toBe(true);
        expect(pathContainsPoint(path, 3, 5)).toBe(false);
      }
    }
  });
});

describe('round-trip', () => {
  it('rect → MultiPolygon → PolygonPath preserves inside-ness', () => {
    const rect: RectPath = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
    const round = multiPolygonToPath(pathToMultiPolygon(rect));
    expect(pathContainsPoint(round, 5, 5)).toBe(true);
    expect(pathContainsPoint(round, 15, 5)).toBe(false);
  });
});

const poly = (rings: number[][], fillRule: 'nonzero' | 'evenodd'): PolygonPath => {
  const commands: number[] = [];
  const coords: number[] = [];
  for (const ring of rings) {
    commands.push(PATH_M);
    coords.push(ring[0], ring[1]);
    for (let i = 2; i < ring.length; i += 2) {
      commands.push(PATH_L);
      coords.push(ring[i], ring[i + 1]);
    }
    commands.push(PATH_Z);
  }
  return {
    kind: 'polygon',
    commands: new Uint8Array(commands),
    coords: new Float32Array(coords),
    fillRule,
  };
};

const signedArea = (r: Ring): number => {
  let a = 0;
  for (let i = 0, n = r.length - 1; i < n; i++) {
    a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
  }
  return a / 2;
};

const OUTER = [0, 0, 100, 0, 100, 100, 0, 100];
const INNER_SAME = [25, 25, 75, 25, 75, 75, 25, 75];
const INNER_REVERSED = [25, 25, 25, 75, 75, 75, 75, 25];

describe('pathToMultiPolygon ring grouping', () => {
  it('nests an opposite-wound inner ring as a hole under nonzero', () => {
    const mp = pathToMultiPolygon(poly([OUTER, INNER_REVERSED], 'nonzero'));
    expect(mp).toHaveLength(1);
    expect(mp[0]).toHaveLength(2);
    expect(Math.abs(signedArea(mp[0][0]))).toBeCloseTo(10000);
    expect(Math.abs(signedArea(mp[0][1]))).toBeCloseTo(2500);
  });

  it('nests an inner ring as a hole under evenodd regardless of winding', () => {
    for (const inner of [INNER_SAME, INNER_REVERSED]) {
      const mp = pathToMultiPolygon(poly([OUTER, inner], 'evenodd'));
      expect(mp).toHaveLength(1);
      expect(mp[0]).toHaveLength(2);
    }
  });

  it('emits disjoint rings as separate polygons', () => {
    const mp = pathToMultiPolygon(poly([OUTER, [200, 200, 250, 200, 250, 250, 200, 250]], 'nonzero'));
    expect(mp).toHaveLength(2);
    expect(mp[0]).toHaveLength(1);
    expect(mp[1]).toHaveLength(1);
  });

  it('emits an island inside a hole as its own polygon', () => {
    const island = [40, 40, 60, 40, 60, 60, 40, 60];
    const mp = pathToMultiPolygon(poly([OUTER, INNER_REVERSED, island], 'nonzero'));
    expect(mp).toHaveLength(2);
    expect(mp[0]).toHaveLength(2);
    expect(mp[1]).toHaveLength(1);
  });
});

it('emits a hole even when its ring runs in the same direction as its shell', () => {
  const shell: Ring = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]];
  const hole: Ring = [[30, 30], [70, 30], [70, 70], [30, 70], [30, 30]];
  for (const ring of [hole, hole.slice().reverse()]) {
    const path = multiPolygonToPath([[shell, ring]]);
    expect(pathContainsPoint(path, 10, 10)).toBe(true);
    expect(pathContainsPoint(path, 50, 50)).toBe(false);
  }
});

it('resolves a single self-crossing nonzero contour into simple shells', () => {
  const mp = pathToMultiPolygon(poly([[0, 0, 8, 8, 0, 8, 8, 0]], 'nonzero'));
  expect(mp).toHaveLength(2);
  expect(mp.map(([shell]) => shell.length)).toEqual([4, 4]);
});

it('converts a collapsed rectangle to empty fill', () => {
  for (const [width, height] of [[0, 20], [20, 0], [0, 0]]) {
    expect(pathToMultiPolygon({ kind: 'rect', x: 10, y: 10, width, height })).toEqual([]);
  }
  expect(pathToMultiPolygon({ kind: 'rect', x: 10, y: 10, width: -20, height: 20 })).toHaveLength(1);
});

it('discards holes of shells without fill but keeps both lobes of a bow tie', () => {
  const hole: Ring = [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]];
  const degenerate: Ring[] = [
    [[0, 0], [0, 0], [0, 0], [0, 0]],
    [[0, 0], [10, 0], [20, 0], [0, 0]],
    [[0, 0], [10, 0], [10, 10], [10, 0], [0, 0]],
  ];
  for (const shell of degenerate) expect(multiPolygonToPath([[shell, hole]]).commands).toHaveLength(0);
  const bowTie: Ring = [[0, 0], [10, 10], [0, 10], [10, 0], [0, 0]];
  const path = multiPolygonToPath([[bowTie]]);
  expect(pathContainsPoint(path, 5, 2)).toBe(true);
  expect(pathContainsPoint(path, 5, 8)).toBe(true);
});
