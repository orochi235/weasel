import { describe, it, expect } from 'vitest';
import type { RectPath, PolygonPath } from '../path';
import { PATH_M, PATH_L, PATH_Z, PATH_C, PATH_Q as PQ, PATH_C as PC } from '../commands';
import { tessellate, flattenPolygon } from './tessellate';
import { MAX_EVENODD_RESOLVE_WORK } from './crossings';

describe('tessellate (RectPath)', () => {
  it('emits 4 vertices and 2 triangles for a rect', () => {
    const path: RectPath = { kind: 'rect', x: 10, y: 20, width: 100, height: 50 };
    const mesh = tessellate(path);
    expect(Array.from(mesh.vertices)).toEqual([
      10, 20,
      110, 20,
      110, 70,
      10, 70,
    ]);
    expect(Array.from(mesh.indices)).toEqual([0, 1, 2, 0, 2, 3]);
    expect(mesh.requiresStencil).toBeFalsy();
  });

  it('emits a negative-size rect as given, without normalizing it', () => {
    const path: RectPath = { kind: 'rect', x: 0, y: 0, width: -10, height: -10 };
    const mesh = tessellate(path);
    expect(Array.from(mesh.vertices)).toEqual([0, 0, -10, 0, -10, -10, 0, -10]);
    expect(mesh.indices.length).toBe(6);
  });

  it('measures a rect far from 0 from an origin, so its corners keep their fractions', () => {
    const FAR = 262_144;
    const mesh = tessellate({ kind: 'rect', x: FAR + 0.3, y: 0.3, width: 1, height: 1 });
    expect(mesh.origin).toEqual({ x: FAR + 1, y: 1 });
    expect(mesh.vertices[0]! + mesh.origin!.x).toBeCloseTo(FAR + 0.3, 6);
    expect(tessellate({ kind: 'rect', x: 1, y: 1, width: 1, height: 1 }).origin).toBeUndefined();
  });
});

describe('tessellate (PolygonPath, single-contour, no curves)', () => {
  it('triangulates a square via M/L/L/L/Z', () => {
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]),
      fillRule: 'nonzero',
    };
    const mesh = tessellate(path);
    expect(mesh.vertices.length).toBe(8);
    expect(mesh.indices.length).toBe(6);
    expect(mesh.requiresStencil).toBeFalsy();
  });

  it('triangulates a concave hexagon (arrowhead)', () => {
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 5, 0, 10, 2, 5]),
      fillRule: 'nonzero',
    };
    const mesh = tessellate(path);
    expect(mesh.vertices.length).toBe(8);
    expect(mesh.indices.length).toBe(6);
  });

  it('triangulates a 100-vertex blob without throwing', () => {
    const verts: number[] = [];
    const cmds: number[] = [PATH_M];
    for (let i = 0; i < 100; i++) {
      const a = (i / 100) * Math.PI * 2;
      const r = 100 + (i % 5);
      verts.push(Math.cos(a) * r, Math.sin(a) * r);
      if (i > 0) cmds.push(PATH_L);
    }
    cmds.push(PATH_Z);
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array(cmds),
      coords: new Float32Array(verts),
      fillRule: 'nonzero',
    };
    const mesh = tessellate(path);
    expect(mesh.vertices.length).toBe(200);
    expect(mesh.indices.length % 3).toBe(0);
    expect(mesh.indices.length).toBe(294);
  });
});

import { DEFAULT_FLATTEN_TOLERANCE } from '../flatten';

describe('tessellate (PolygonPath, bezier curves)', () => {
  it('flattens a quadratic and triangulates the resulting polyline', () => {
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PQ, PATH_Z]),
      coords: new Float32Array([0, 0, 5, 10, 10, 0]),
      fillRule: 'nonzero',
    };
    const mesh = tessellate(path);
    expect(mesh.vertices.length).toBeGreaterThanOrEqual(6);
    expect(mesh.indices.length % 3).toBe(0);
  });

  it('flattens a cubic and triangulates', () => {
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PC, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 0, 10, 10, 10, 10, 0, 5, -5]),
      fillRule: 'nonzero',
    };
    const mesh = tessellate(path);
    expect(mesh.vertices.length).toBeGreaterThan(8);
    expect(mesh.indices.length % 3).toBe(0);
  });

  it('emits more vertices when given a tighter tolerance (more subdivision)', () => {
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PQ, PATH_Z]),
      coords: new Float32Array([0, 0, 50, 100, 100, 0]),
      fillRule: 'nonzero',
    };
    const looseMesh = tessellate(path, { flattenTolerance: 5 });
    const tightMesh = tessellate(path, { flattenTolerance: 0.05 });
    expect(tightMesh.vertices.length).toBeGreaterThan(looseMesh.vertices.length);
  });

  it('uses DEFAULT_FLATTEN_TOLERANCE when no option passed', () => {
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PQ, PATH_Z]),
      coords: new Float32Array([0, 0, 5, 10, 10, 0]),
      fillRule: 'nonzero',
    };
    const a = tessellate(path);
    const b = tessellate(path, { flattenTolerance: DEFAULT_FLATTEN_TOLERANCE });
    expect(a.vertices.length).toBe(b.vertices.length);
  });
});

/** An even-odd polygon of closed contours, each given as flat x,y pairs. */
function evenodd(...contours: number[][]): PolygonPath {
  const commands: number[] = [];
  for (const c of contours) {
    commands.push(PATH_M);
    for (let i = 2; i < c.length; i += 2) commands.push(PATH_L);
    commands.push(PATH_Z);
  }
  return { kind: 'polygon', commands: new Uint8Array(commands), coords: new Float32Array(contours.flat()), fillRule: 'evenodd' };
}

/** Total area the mesh's triangles cover. */
function meshArea(mesh: { vertices: Float32Array; indices: Uint32Array }): number {
  const v = mesh.vertices;
  let a = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [p, q, r] = [mesh.indices[i] * 2, mesh.indices[i + 1] * 2, mesh.indices[i + 2] * 2];
    a += Math.abs((v[q] - v[p]) * (v[r + 1] - v[p + 1]) - (v[r] - v[p]) * (v[q + 1] - v[p + 1])) / 2;
  }
  return a;
}

describe('tessellate (PolygonPath, evenodd)', () => {
  const square = (x: number, y: number, s: number): number[] => [x, y, x + s, y, x + s, y + s, x, y + s];

  it('triangulates a single simple contour without the stencil', () => {
    const mesh = tessellate(evenodd(square(0, 0, 10)));
    expect(mesh.requiresStencil).toBeFalsy();
    expect(meshArea(mesh)).toBeCloseTo(100);
  });

  it('cuts a nested ring as a hole whichever way it winds', () => {
    const cw = tessellate(evenodd(square(0, 0, 10), square(3, 3, 4)));
    const ccw = tessellate(evenodd(square(0, 0, 10), [3, 3, 3, 7, 7, 7, 7, 3]));
    for (const mesh of [cw, ccw]) {
      expect(mesh.requiresStencil).toBeFalsy();
      expect(meshArea(mesh)).toBeCloseTo(100 - 16);
    }
  });

  it('fills an island inside a hole, and separate shapes side by side', () => {
    const island = tessellate(evenodd(square(0, 0, 10), square(2, 2, 6), square(4, 4, 2)));
    expect(island.requiresStencil).toBeFalsy();
    expect(meshArea(island)).toBeCloseTo(100 - 36 + 4);
    const apart = tessellate(evenodd(square(0, 0, 4), square(10, 0, 4)));
    expect(apart.requiresStencil).toBeFalsy();
    expect(meshArea(apart)).toBeCloseTo(32);
  });

  it('triangulates contours that cross, leaving what two of them cover empty', () => {
    const mesh = tessellate(evenodd(square(0, 0, 10), square(5, 5, 10)));
    expect(mesh.requiresStencil).toBeFalsy();
    expect(meshArea(mesh)).toBeCloseTo(150);
  });

  it('triangulates a contour that crosses itself', () => {
    const bowtie = tessellate(evenodd([0, 0, 10, 10, 10, 0, 0, 10]));
    expect(bowtie.requiresStencil).toBeFalsy();
    expect(meshArea(bowtie)).toBeCloseTo(50);
    // A pentagram's middle is wound twice, so even-odd leaves it out.
    const star = [0, 1, 2, 3, 4].map((k) => [Math.sin(k * 0.8 * Math.PI) * 10, -Math.cos(k * 0.8 * Math.PI) * 10]).flat();
    const outer = tessellate({ ...evenodd(star), fillRule: 'nonzero' });
    const parity = tessellate(evenodd(star));
    expect(parity.requiresStencil).toBeFalsy();
    expect(meshArea(parity)).toBeLessThan(meshArea(outer) * 0.75);
  });

  it('triangulates outlines that touch without crossing', () => {
    const cases: [PolygonPath, number][] = [
      [evenodd(square(0, 0, 10), square(10, 10, 5)), 125],
      [evenodd(square(0, 0, 10), square(10, 2, 5)), 125],
      [evenodd(square(0, 0, 10), [0, 3, 4, 3, 4, 7, 0, 7]), 84],
      [evenodd([0, 0, 10, 0, 5, 5, 10, 10, 0, 10, 5, 5]), 50],
      [evenodd(square(0, 0, 10), square(0, 0, 10)), 0],
      [evenodd(square(0, 0, 10), square(0, 0, 5)), 75],
    ];
    for (const [path, area] of cases) {
      const mesh = tessellate(path);
      expect(mesh.requiresStencil).toBeFalsy();
      expect(meshArea(mesh)).toBeCloseTo(area);
    }
  });

  it('ignores a contour of no area', () => {
    const mesh = tessellate(evenodd(square(0, 0, 10), [2, 2, 6, 2]));
    expect(mesh.requiresStencil).toBeFalsy();
    expect(meshArea(mesh)).toBeCloseTo(100);
  });

  it('counts copies of an outline once against the limit on resolving', () => {
    const copies = (n: number) => tessellate(evenodd(...Array.from({ length: n }, () => square(0, 0, 10))));
    for (const [mesh, area] of [[copies(1000), 0], [copies(1001), 100]] as const) {
      expect(mesh.requiresStencil).toBeFalsy();
      expect(meshArea(mesh)).toBeCloseTo(area);
      expect(mesh.indices).toHaveLength(area === 0 ? 0 : 6);
    }
  });

  it('ignores a trailing move among more shapes than the resolver takes', () => {
    const rects = Array.from({ length: 257 }, (_, i) => square(i * 20, 0, 10));
    const plain = tessellate(evenodd(...rects)), moved = tessellate(evenodd(...rects, [5, 5]));
    expect(moved.requiresStencil).toBeFalsy();
    expect(meshArea(moved)).toBeCloseTo(meshArea(plain));
    expect(moved.indices).toEqual(plain.indices);
  });

  it('keeps a fan per contour, and the stencil, for crossing outlines it would take too long to resolve', () => {
    const zigzag: number[] = [];
    for (let i = 0; i <= Math.sqrt(MAX_EVENODD_RESOLVE_WORK); i++) zigzag.push(i, i % 2 ? 10 : 0);
    const mesh = tessellate(evenodd(square(-1, 2, 6), zigzag));
    expect(mesh.requiresStencil).toBe(true);
    // Few edges, but each crossing nearly every other.
    const star = Array.from({ length: 200 }, (_, k) => [Math.cos(k * 99 * Math.PI / 100), Math.sin(k * 99 * Math.PI / 100)]).flat();
    expect(tessellate(evenodd(star)).requiresStencil).toBe(true);
  });
});

describe('tessellate (PolygonPath, multi-contour, nonzero)', () => {
  it('triangulates a 10×10 outer square with a 4×4 inner hole (counter-wound)', () => {
    // Outer CCW: (0,0) (10,0) (10,10) (0,10)
    // Inner CW (hole): (3,3) (3,7) (7,7) (7,3)
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([
        PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,         // outer
        PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,         // hole
      ]),
      coords: new Float32Array([
        0, 0, 10, 0, 10, 10, 0, 10,                     // outer (CCW)
        3, 3, 3, 7, 7, 7, 7, 3,                         // hole  (CW)
      ]),
      fillRule: 'nonzero',
    };
    const mesh = tessellate(path);
    // 8 vertices total (4 outer + 4 hole), 8 triangles around the hole.
    expect(mesh.vertices.length).toBe(16);
    expect(mesh.indices.length).toBe(24);                // earcut emits 8 triangles for this case
  });
});

import { PathBuilder, polygonFromPoints, rectPath } from '../paths/builder';

describe('tessellate — anchor parameterization', () => {
  it('a rect mesh carries 4 anchor indices matching the corners', () => {
    const mesh = tessellate(rectPath(0, 0, 10, 10));
    expect(mesh.anchorA).toBeDefined();
    expect(mesh.anchorB).toBeDefined();
    expect(mesh.anchorT).toBeDefined();
    expect(mesh.anchorA!.length).toBe(mesh.vertices.length / 2);
    // Each rect vertex pinned to its own anchor.
    expect(Array.from(mesh.anchorA!)).toEqual([0, 1, 2, 3]);
    expect(Array.from(mesh.anchorB!)).toEqual([0, 1, 2, 3]);
    expect(Array.from(mesh.anchorT!)).toEqual([0, 0, 0, 0]);
  });

  it('a triangle polygon mesh has one anchor per vertex', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    const mesh = tessellate(p);
    expect(mesh.anchorA!.length).toBe(3);
    expect(Array.from(mesh.anchorA!)).toEqual([0, 1, 2]);
  });

  it('a cubic-bezier-only polygon emits anchor params interpolating across the curve', () => {
    // Closed: M → C → L → Z (anchor 0 at the M, anchor 1 at the C destination,
    // anchor 2 at the L closing point). Flat polyline has many interior points.
    const p = new PathBuilder()
      .moveTo(0, 0)
      .curveTo(0, 100, 100, 100, 100, 0)
      .lineTo(0, 0)
      .close()
      .build();
    const mesh = tessellate(p);
    const n = mesh.vertices.length / 2;
    expect(mesh.anchorA!.length).toBe(n);
    // First vertex should be anchor 0 (the M).
    expect(mesh.anchorA![0]).toBe(0);
    expect(mesh.anchorB![0]).toBe(0);
    // Some interior vertex along the curve must have anchorA = 0, anchorB = 1, t in (0,1).
    let foundInterior = false;
    for (let i = 1; i < n; i++) {
      if (mesh.anchorA![i] === 0 && mesh.anchorB![i] === 1 && mesh.anchorT![i] > 0 && mesh.anchorT![i] < 1) {
        foundInterior = true;
        break;
      }
    }
    expect(foundInterior).toBe(true);
  });
});

describe('tessellate — pen position after Z', () => {
  it('flattens a curve following Z from the subpath start, not from the last drawn point', () => {
    // SVG puts the pen back at the subpath start on Z, so the cubic below runs
    // from (0,0). Spelling the close as an explicit `L 0 0` must therefore
    // flatten the cubic to exactly the same points.
    const viaZ: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z, PATH_C]),
      coords: new Float32Array([0, 0, 10, 0, 10, 10, 0, 30, 20, 30, 20, 20]),
      fillRule: 'nonzero',
    };
    const viaLineTo: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_C]),
      coords: new Float32Array([0, 0, 10, 0, 10, 10, 0, 0, 0, 30, 20, 30, 20, 20]),
      fillRule: 'nonzero',
    };

    const points = (path: PolygonPath) => {
      const { vertices } = tessellate(path);
      return new Set(Array.from({ length: vertices.length / 2 }, (_v, i) => `${vertices[i * 2]},${vertices[i * 2 + 1]}`));
    };
    // The explicit close has an anchor of its own, so its mesh may hold vertices the other does not need.
    const z = points(viaZ), l = points(viaLineTo);
    expect(z.size).toBeGreaterThan(6);
    expect([...z].filter((p) => !l.has(p))).toEqual([]);
  });
});

describe('tessellate (PolygonPath, nonzero, crossing or nested outlines)', () => {
  // Triangles strictly containing (x, y): 1 where the path fills, 0 in a hole;
  // 2 would blend a translucent fill twice. Probe off any diagonal earcut may cut, and off a line to a triangle's middle.
  const coverage = (mesh: ReturnType<typeof tessellate>, x: number, y: number): number => {
    const v = mesh.vertices;
    let n = 0;
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
      const side = (i: number, j: number) =>
        (v[j * 2] - v[i * 2]) * (y - v[i * 2 + 1]) - (x - v[i * 2]) * (v[j * 2 + 1] - v[i * 2 + 1]);
      const d1 = side(a, b), d2 = side(b, c), d3 = side(c, a);
      if ((d1 > 0 && d2 > 0 && d3 > 0) || (d1 < 0 && d2 < 0 && d3 < 0)) n++;
    }
    return n;
  };
  const area = (mesh: ReturnType<typeof tessellate>): number => {
    const v = mesh.vertices;
    let sum = 0;
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [mesh.indices[t] * 2, mesh.indices[t + 1] * 2, mesh.indices[t + 2] * 2];
      sum += Math.abs((v[b] - v[a]) * (v[c + 1] - v[a + 1]) - (v[c] - v[a]) * (v[b + 1] - v[a + 1])) / 2;
    }
    return sum;
  };
  const poly = (commands: number[], coords: number[]): PolygonPath => ({
    kind: 'polygon', commands: new Uint8Array(commands), coords: new Float32Array(coords), fillRule: 'nonzero',
  });
  const square = (x: number, y: number, s: number, cw: boolean) => ({
    cmds: [PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z],
    xy: cw ? [x, y, x + s, y, x + s, y + s, x, y + s] : [x, y, x, y + s, x + s, y + s, x + s, y],
  });

  it('fills both lobes of a bowtie once each', () => {
    const mesh = tessellate(poly([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [0, 0, 10, 10, 10, 0, 0, 10]));
    expect(coverage(mesh, 2, 4.3)).toBe(1);
    expect(coverage(mesh, 8, 4.3)).toBe(1);
    expect(coverage(mesh, 5, 1)).toBe(0);
  });

  it('fills the opposite-wound lobe of a curved outline that crosses itself', () => {
    const mesh = tessellate(poly([PATH_M, PATH_L, PATH_L, PATH_C, PATH_C, PATH_Z], [
      394.0009765625, 766.5681762695312, 384.3759765625, 618.3184814453125, 574.3128051757812, 686.1607055664062,
      574.3128051757812, 686.1607055664062, 588.0728149414062, 589.5969848632812, 462.7142639160156, 727.05029296875,
      337.35565185546875, 864.5035400390625, 394.0009765625, 766.5681762695312, 394.0009765625, 766.5681762695312,
    ]));
    expect(coverage(mesh, 429, 643)).toBe(1);
    expect(coverage(mesh, 555, 679)).toBe(1);
  });

  it('leaves the overlap of two oppositely wound squares empty', () => {
    const a = square(0, 0, 10, true), b = square(5, 5, 10, false);
    const mesh = tessellate(poly([...a.cmds, ...b.cmds], [...a.xy, ...b.xy]));
    expect(coverage(mesh, 2.3, 3.1)).toBe(1);
    expect(coverage(mesh, 7.2, 7.9)).toBe(0);
    expect(coverage(mesh, 12.4, 13.3)).toBe(1);
  });

  it('covers the overlap of two same-wound squares once', () => {
    const a = square(0, 0, 10, true), b = square(5, 5, 10, true);
    const mesh = tessellate(poly([...a.cmds, ...b.cmds], [...a.xy, ...b.xy]));
    expect(coverage(mesh, 2.3, 3.1)).toBe(1);
    expect(coverage(mesh, 7.2, 7.9)).toBe(1);
    expect(coverage(mesh, 12.4, 13.3)).toBe(1);
  });

  const squares = (...rings: [number, number, number, boolean][]) => {
    const parts = rings.map(([x, y, side, cw]) => square(x, y, side, cw));
    return poly(parts.flatMap((r) => r.cmds), parts.flatMap((r) => r.xy));
  };

  it('covers a same-wound square nested in a square once', () => {
    const mesh = tessellate(squares([0, 0, 10, true], [3, 3, 4, true]));
    expect(area(mesh)).toBeCloseTo(100);
    expect(coverage(mesh, 4.3, 5.1)).toBe(1);
    expect(coverage(mesh, 1.2, 1.7)).toBe(1);
  });

  it('covers same-wound rings that share edges or coincide once', () => {
    const half = tessellate(poly([...square(0, 0, 10, true).cmds, PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [
      ...square(0, 0, 10, true).xy, 0, 0, 5, 0, 5, 10, 0, 10,
    ]));
    expect(area(half)).toBeCloseTo(100);
    expect(coverage(half, 2.3, 3.1)).toBe(1);
    expect(coverage(half, 7.2, 3.1)).toBe(1);
    const doubled = tessellate(squares([0, 0, 10, true], [0, 0, 10, true]));
    expect(area(doubled)).toBeCloseTo(100);
    expect(coverage(doubled, 2.3, 3.1)).toBe(1);
  });

  it('leaves a ring traced back over itself the other way empty', () => {
    expect(area(tessellate(squares([0, 0, 10, true], [0, 0, 10, false])))).toBeCloseTo(0);
  });

  it('keeps an opposite-wound nested square a hole', () => {
    const mesh = tessellate(squares([0, 0, 10, true], [3, 3, 4, false]));
    expect(area(mesh)).toBeCloseTo(84);
    expect(coverage(mesh, 4.3, 5.1)).toBe(0);
    expect(coverage(mesh, 1.2, 1.7)).toBe(1);
  });

  it('fills by winding through three levels of nesting', () => {
    // Inside each ring: 1, 2, 3 — all filled, once.
    const same = tessellate(squares([0, 0, 12, true], [2, 2, 8, true], [4, 4, 4, true]));
    expect(area(same)).toBeCloseTo(144);
    expect(coverage(same, 5.3, 6.1)).toBe(1);
    // 1, 0, 1 — an island in a hole.
    const island = tessellate(squares([0, 0, 12, true], [2, 2, 8, false], [4, 4, 4, true]));
    expect(area(island)).toBeCloseTo(144 - 64 + 16);
    expect(coverage(island, 3.1, 5.3)).toBe(0);
    expect(coverage(island, 5.3, 6.1)).toBe(1);
    // 1, 0, -1 — a hole wound past zero fills again.
    const pastZero = tessellate(squares([0, 0, 12, true], [2, 2, 8, false], [4, 4, 4, false]));
    expect(area(pastZero)).toBeCloseTo(144 - 64 + 16);
    expect(coverage(pastZero, 3.1, 5.3)).toBe(0);
    expect(coverage(pastZero, 5.3, 6.1)).toBe(1);
  });

  it("fills an 'o' by its counter's winding, in either contour order", () => {
    const counter = tessellate(squares([0, 0, 10, true], [3, 2, 4, false]));
    expect(coverage(counter, 4.3, 3.1)).toBe(0);
    expect(area(counter)).toBeCloseTo(84);
    const counterFirst = tessellate(squares([3, 2, 4, false], [0, 0, 10, true]));
    expect(coverage(counterFirst, 4.3, 3.1)).toBe(0);
    expect(area(counterFirst)).toBeCloseTo(84);
    const sameWound = tessellate(squares([0, 0, 10, true], [3, 2, 4, true]));
    expect(coverage(sameWound, 4.3, 3.1)).toBe(1);
    expect(area(sameWound)).toBeCloseTo(100);
  });
  it('resolves outlines that meet only at vertices or along a shared stretch', () => {
    const rects = (b: number[]) => poly([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z, PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [
      0, 0, 10, 0, 10, 10, 0, 10, ...b,
    ]);
    const same = tessellate(rects([5, 0, 15, 0, 15, 10, 5, 10]));
    expect(area(same)).toBeCloseTo(150);
    expect(coverage(same, 7.3, 4.1)).toBe(1);
    const opposite = tessellate(rects([5, 0, 5, 10, 15, 10, 15, 0]));
    expect(area(opposite)).toBeCloseTo(100);
    expect(coverage(opposite, 7.3, 4.1)).toBe(0);
  });

  it('blends the anchors of a crossing cut inside a straight edge', () => {
    const a = square(0, 0, 10, true), b = square(5, 5, 10, true);
    const mesh = tessellate(poly([...a.cmds, ...b.cmds], [...a.xy, ...b.xy]));
    const at = [...Array(mesh.vertices.length / 2).keys()]
      .find((i) => mesh.vertices[i * 2] === 10 && mesh.vertices[i * 2 + 1] === 5)!;
    expect(at).toBeDefined();
    expect(mesh.anchorA![at]).not.toBe(mesh.anchorB![at]);
    expect(mesh.anchorT![at]).toBeCloseTo(0.5);
  });
});

describe('flattenPolygon (closed contours only)', () => {
  it('keeps a closed contour too long to spread into one push', () => {
    const n = 400_000;
    const coords: number[] = [];
    // A square whose bottom edge is cut into collinear steps, which earcut drops cheaply.
    for (let k = 0; k < n - 3; k++) coords.push((k / (n - 3)) * 100, 0);
    coords.push(100, 0, 100, 100, 0, 100);
    const path: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, ...Array(n - 1).fill(PATH_L), PATH_Z]),
      coords: new Float32Array(coords),
      fillRule: 'nonzero',
      openFill: 'none',
    };
    expect(flattenPolygon(path, 0.25).coords.length).toBe(n * 2);
  });
});

it.each(['nonzero', 'evenodd'] as const)('keeps thin authored rectangles under %s fill', (fillRule) => {
  for (const [width, height] of [[100000, 0.00005], [1000000, 0.0005]]) {
    const thin = [0, 0, width, 0, width, height, 0, height];
    const a = [0, 2, 1, 2, 1, 3, 0, 3], b = [1, 2, 2, 2, 2, 3, 1, 3];
    expect(meshArea(tessellate({ ...evenodd(thin), fillRule }))).toBeCloseTo(width * height, 3);
    expect(meshArea(tessellate({ ...evenodd(thin, a, b), fillRule }))).toBeCloseTo(width * height + 2, 3);
  }
});
