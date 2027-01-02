import { describe, expect, it } from 'vitest';
import { setDefaultOpenFill } from '../openFill';
import { withCorner } from '../paths/cornerSpec';
import { PathBuilder } from '../paths/builder';
import type { Point } from '../paths/cubicMath';
import { addSymmetric, factorSymmetric, symmetricRows } from './profileCholesky';
import { createArapSolver } from './arap';
import { pinWarpMesh } from './pinWarpMesh';
import { pinTargets, pinWarpMap, pinWarpSolve } from './pinWarp';
import { unwarpPoint } from './unwarpPoint';

const close = (p: Point, q: Point, digits = 6) => {
  expect(p.x).toBeCloseTo(q.x, digits);
  expect(p.y).toBeCloseTo(q.y, digits);
};

const square = (s = 100) => new PathBuilder().moveTo(0, 0).lineTo(s, 0).lineTo(s, s).lineTo(0, s).close().build();

/** A U: two 20-wide limbs 100 tall, joined by a base 20 tall, with `gap` between them. */
function horseshoe(gap: number) {
  const w = 20, h = 100;
  const r = 2 * w + gap;
  return new PathBuilder()
    .moveTo(0, 0).lineTo(w, 0).lineTo(w, h - w).lineTo(w + gap, h - w).lineTo(w + gap, 0)
    .lineTo(r, 0).lineTo(r, h).lineTo(0, h).close().build();
}

describe('factorSymmetric', () => {
  it('solves a banded positive-definite system', () => {
    const n = 7;
    const rows = symmetricRows(n);
    for (let i = 0; i < n; i++) {
      addSymmetric(rows, i, i, 4);
      if (i > 0) addSymmetric(rows, i, i - 1, -1);
      if (i > 2) addSymmetric(rows, i, i - 3, 0.5);
    }
    const x = Float64Array.from({ length: n }, (_, i) => i - 2.5);
    const b = new Float64Array(n);
    rows.forEach((row, i) => row.forEach((v, j) => {
      b[i] += v * x[j];
      if (i !== j) b[j] += v * x[i];
    }));
    const factored = factorSymmetric(rows)!;
    const solved = factored.solve(b);
    solved.forEach((v, i) => expect(v).toBeCloseTo(x[i], 9));
    const other = Float64Array.from(b, (v, i) => v * (i % 3) - 1);
    const pair = factored.solvePair(Float64Array.from({ length: 2 * n }, (_, k) => (k & 1 ? other : b)[k >> 1]));
    const second = factored.solve(other);
    for (let i = 0; i < n; i++) {
      expect(pair[2 * i]).toBe(solved[i]);
      expect(pair[2 * i + 1]).toBe(second[i]);
    }
  });

  it('refuses a singular system', () => {
    const rows = symmetricRows(2);
    addSymmetric(rows, 0, 0, 1); addSymmetric(rows, 1, 1, 1); addSymmetric(rows, 1, 0, -1);
    expect(factorSymmetric(rows)).toBeNull();
  });
});

describe('createArapSolver', () => {
  const mesh = pinWarpMesh(square(), [{ x: 0, y: 0 }, { x: 100, y: 100 }], { vertices: 60 });
  const pinned = Array.from(mesh.pinVertex);

  it('meshes the fill with a vertex at each pin', () => {
    expect(mesh.triangles.length).toBeGreaterThan(30);
    close({ x: mesh.vertices[2 * pinned[0]], y: mesh.vertices[2 * pinned[0] + 1] }, { x: 0, y: 0 });
    close({ x: mesh.vertices[2 * pinned[1]], y: mesh.vertices[2 * pinned[1] + 1] }, { x: 100, y: 100 });
  });

  it('carries the mesh rigidly when the pins move rigidly', () => {
    const turn = 0.8, c = Math.cos(turn), s = Math.sin(turn);
    const move = (x: number, y: number): Point => ({ x: c * x - s * y + 30, y: s * x + c * y - 12 });
    const targets = pinned.flatMap((v) => {
      const p = move(mesh.vertices[2 * v], mesh.vertices[2 * v + 1]);
      return [p.x, p.y];
    });
    const out = createArapSolver(mesh, pinned).solve(targets);
    for (let v = 0; v < out.length / 2; v++) {
      close({ x: out[2 * v], y: out[2 * v + 1] }, move(mesh.vertices[2 * v], mesh.vertices[2 * v + 1]), 6);
    }
  });

  it('moves a piece too degenerate to solve over with its own pins', () => {
    // A piece whose one triangle has no area, holding two pins, beside a piece with a pin of its own.
    const flatMesh = {
      vertices: Float64Array.from([0, 0, 0, 0, 0, 0, 100, 100, 110, 100, 100, 110]),
      triangles: Uint32Array.from([0, 1, 2, 3, 4, 5]),
    };
    const out = createArapSolver(flatMesh, [0, 1, 3]).solve([7, 5, 7, 5, 100, 100]);
    close({ x: out[4], y: out[5] }, { x: 7, y: 5 });
    close({ x: out[8], y: out[9] }, { x: 110, y: 100 });
  });
});

describe('pinWarpMap', () => {
  it('holds every pin where it was dragged', () => {
    const pins = [
      { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } },
      { from: { x: 100, y: 100 }, to: { x: 140, y: 60 } },
      { from: { x: 50, y: 50 }, to: { x: 60, y: 45 } },
    ];
    const map = pinWarpMap(square(), pins);
    for (const pin of pins) close(map(pin.from), pin.to, 6);
  });

  it('bends through the shape: a limb left unpinned barely follows the limb beside it', () => {
    const shape = horseshoe(2);
    // Hold the base at both ends, and drag the left limb's tip out to the left.
    const pins = [
      { from: { x: 4, y: 90 }, to: { x: 4, y: 90 } },
      { from: { x: 38, y: 90 }, to: { x: 38, y: 90 } },
      { from: { x: 10, y: 5 }, to: { x: -40, y: 5 } },
    ];
    const map = pinWarpMap(shape, pins);
    const rightTip = { x: 32, y: 5 };
    const moved = map(rightTip);
    const leftMoved = map({ x: 10, y: 5 });
    expect(leftMoved.x).toBeCloseTo(-40, 6);
    // Across the 2-unit gap the right limb's tip is 22 units from the dragged
    // pin; a map weighing distance across the plane drags it most of the way.
    expect(Math.hypot(moved.x - rightTip.x, moved.y - rightTip.y)).toBeLessThan(10);
  });

  it('is undone by unwarpPoint', () => {
    const shape = square();
    const map = pinWarpMap(shape, [
      { from: { x: 0, y: 0 }, to: { x: 5, y: 0 } },
      { from: { x: 100, y: 0 }, to: { x: 110, y: 20 } },
    ]);
    const p = { x: 40, y: 70 };
    close(unwarpPoint(map, map(p), map(p), 1e-9), p, 5);
  });

  it('undoes a map along y when x lies far from the origin', () => {
    const map = (p: Point) => ({ x: p.x, y: p.y + p.y ** 3 });
    close(unwarpPoint(map, { x: 1e12, y: 10 }), { x: 1e12, y: 2 }, 5);
  });

  it.each([90, 180, 270])('undoes a map that turns the shape %i degrees', (deg) => {
    const a = (deg * Math.PI) / 180, c = { x: 50, y: 50 };
    const turn = (p: Point) => ({
      x: c.x + Math.cos(a) * (p.x - c.x) - Math.sin(a) * (p.y - c.y),
      y: c.y + Math.sin(a) * (p.x - c.x) + Math.cos(a) * (p.y - c.y),
    });
    const p = { x: 20, y: 85 };
    close(unwarpPoint(turn, turn(p)), p, 3);
  });

  it('undoes a pin warp that turns the shape half over', () => {
    const map = pinWarpMap(square(), [
      { from: { x: 0, y: 0 }, to: { x: 100, y: 100 } },
      { from: { x: 100, y: 100 }, to: { x: 0, y: 0 } },
    ]);
    const p = { x: 30, y: 60 };
    close(unwarpPoint(map, map(p), map(p), 1e-9), p, 5);
  });

  it('finds a point a map that flattens the plane onto a line sends to the target', () => {
    const at = unwarpPoint(({ x }) => ({ x: 0, y: x }), { x: 0, y: 5 });
    close(at, { x: 5, y: 5 }, 3);
    // Onto a slanted line, where rounding leaves the Jacobian's determinant off zero.
    const flatten = ({ x, y }: Point) => {
      const t = 0.3 * x + 0.7 * y;
      return { x: 3 + 0.6 * t, y: 1 - 0.8 * t };
    };
    const target = flatten({ x: 17, y: 40 });
    const from = unwarpPoint(flatten, target);
    close(flatten(from), target, 2);
    expect(Math.hypot(from.x - target.x, from.y - target.y)).toBeLessThan(100);
  });

  it('moves an outline point by the mean drag of the pins that snapped to it', () => {
    const pins = [
      { from: { x: -50, y: 50 }, to: { x: -50, y: 50 } },
      { from: { x: -10, y: 50 }, to: { x: -10, y: 80 } },
      { from: { x: 100, y: 50 }, to: { x: 100, y: 50 } },
    ];
    expect(pinWarpMesh(square(), pins.map((p) => p.from)).pinVertex[0]).toBe(pinWarpMesh(square(), pins.map((p) => p.from)).pinVertex[1]);
    close(pinWarpMap(square(), pins)({ x: 0, y: 50 }), { x: 0, y: 65 }, 3);
  });

  it('holds each pin on the outline at its own target, however close they are', () => {
    const pins = [
      [{ x: 1, y: 0 }, { x: 0, y: 0 }],
      [{ x: 48.3, y: 0 }, { x: 48.4, y: 0 }],
      [{ x: -10, y: 30 }, { x: -10, y: 30.5 }],
    ];
    const outline = [[{ x: 1, y: 0 }, { x: 0, y: 0 }], [{ x: 48.3, y: 0 }, { x: 48.4, y: 0 }], [{ x: 0, y: 30 }, { x: 0, y: 30.5 }]];
    pins.forEach(([a, b], k) => {
      const map = pinWarpMap(square(), [{ from: a, to: { x: a.x + 6, y: a.y - 4 } }, { from: b, to: b }]);
      const [p, q] = outline[k];
      close(map(p), { x: p.x + 6, y: p.y - 4 });
      close(map(q), q);
    });
  });

  it('meshes the whole fill, and puts every pin at its target', () => {
    const pts = [[154, 100], [120, 114], [128, 187], [90, 130], [33, 149], [60, 100], [47, 62], [87, 60], [119, 42], [177, 44]];
    const b = new PathBuilder();
    pts.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
    const shape = b.close().build();
    const froms = [{ x: 131, y: 110 }, { x: 100, y: 103 }, { x: 103, y: 73 }];
    const mesh = pinWarpMesh(shape, froms);
    const T = mesh.triangles, V = mesh.vertices;
    let area = 0;
    for (let t = 0; t < T.length; t += 3) {
      const [a, b2, c] = [T[t], T[t + 1], T[t + 2]];
      area += ((V[2 * b2] - V[2 * a]) * (V[2 * c + 1] - V[2 * a + 1]) - (V[2 * c] - V[2 * a]) * (V[2 * b2 + 1] - V[2 * a + 1])) / 2;
    }
    expect(Math.abs(area)).toBeCloseTo(9190, 6);
    const held = new Set(mesh.triangles);
    mesh.pinVertex.forEach((v) => { expect(v).toBeGreaterThanOrEqual(0); expect(held.has(v)).toBe(true); });
    const pins = froms.map((p, k) => ({ from: p, to: { x: p.x + 4 * k, y: p.y - 3 * k } }));
    const { vertices } = pinWarpSolve(shape, pins)!;
    mesh.pinVertex.forEach((v, k) => close({ x: vertices[2 * v], y: vertices[2 * v + 1] }, { x: mesh.vertices[2 * v] + 4 * k, y: mesh.vertices[2 * v + 1] - 3 * k }));
  });

  it('meshes an even-odd pentagram without its empty center', () => {
    const b = new PathBuilder();
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i * 4 * Math.PI) / 5;
      if (i) b.lineTo(100 + 100 * Math.cos(a), 100 + 100 * Math.sin(a)); else b.moveTo(100 + 100 * Math.cos(a), 100 + 100 * Math.sin(a));
    }
    const star = { ...b.close().build(), fillRule: 'evenodd' as const };
    const mesh = pinWarpMesh(star, []);
    const T = mesh.triangles, V = mesh.vertices;
    let area = 0;
    for (let t = 0; t < T.length; t += 3) {
      const [a, b2, c] = [T[t], T[t + 1], T[t + 2]];
      area += Math.abs((V[2 * b2] - V[2 * a]) * (V[2 * c + 1] - V[2 * a + 1]) - (V[2 * c] - V[2 * a]) * (V[2 * b2 + 1] - V[2 * a + 1])) / 2;
    }
    // Five tips, each a triangle on one side of the inner pentagon, whose circumradius is R·sin18°/sin126°.
    const r = (100 * Math.sin(Math.PI / 10)) / Math.sin((7 * Math.PI) / 10);
    const side = 2 * r * Math.sin(Math.PI / 5);
    const tips = 5 * 0.5 * side * (side / 2) * Math.tan((2 * Math.PI) / 5);
    expect(area).toBeCloseTo(tips, 0);
  });

  it('moves the whole shape with one pin, and leaves it be with none', () => {
    close(pinWarpMap(square(), [])({ x: 3, y: 4 }), { x: 3, y: 4 });
    close(pinWarpMap(square(), [{ from: { x: 50, y: 50 }, to: { x: 55, y: 57 } }])({ x: 10, y: 10 }), { x: 15, y: 17 });
  });
});

describe('pinWarpSolve', () => {
  const pins = [
    { from: { x: 10, y: 50 }, to: { x: 10, y: 50 } },
    { from: { x: 90, y: 50 }, to: { x: 120, y: 80 } },
  ];

  it('places the vertices pinWarpMap carries points by', () => {
    const shape = square();
    const solved = pinWarpSolve(shape, pins)!;
    const map = pinWarpMap(shape, pins);
    const V = solved.mesh.vertices;
    for (let i = 0; i < V.length / 2; i += 7) {
      close(map({ x: V[2 * i], y: V[2 * i + 1] }), { x: solved.vertices[2 * i], y: solved.vertices[2 * i + 1] });
    }
  });

  it('traces the solve, from the first linear step to the vertices it returns', () => {
    const steps: { stage: string; vertices: Float64Array }[] = [];
    const solved = pinWarpSolve(square(), pins, { trace: (s) => steps.push({ stage: s.stage, vertices: Float64Array.from(s.vertices) }) })!;
    expect(steps.slice(0, 2).map((s) => s.stage)).toEqual(['similarity', 'rigid']);
    expect(Array.from(steps.at(-1)!.vertices)).toEqual(Array.from(solved.vertices));
  });

  it('is null with no pins', () => {
    expect(pinWarpSolve(square(), [])).toBeNull();
  });
});

describe('pinTargets', () => {
  it('moves a vertex two pins share by the mean of their drags', () => {
    const mesh = { vertices: Float64Array.from([0, 0, 10, 0, 0, 10]), triangles: Uint32Array.from([0, 1, 2]), pinVertex: Int32Array.from([1, 1, -1]) };
    const p = (x: number, y: number, tx: number, ty: number) => ({ from: { x, y }, to: { x: tx, y: ty } });
    expect(pinTargets(mesh, [p(10, 0, 14, 0), p(10, 0, 10, 6), p(0, 0, 5, 5)])).toEqual({ pinned: [1], targets: [12, 3] });
  });
});

describe('pinWarpMesh', () => {
  it('fills a shape with a lattice of near-equilateral triangles', () => {
    const square = new PathBuilder().moveTo(0, 0).lineTo(200, 0).lineTo(200, 200).lineTo(0, 200).close().build();
    const { vertices: V, triangles: T } = pinWarpMesh(square, []);
    const len = (a: number, b: number) => Math.hypot(V[2 * a] - V[2 * b], V[2 * a + 1] - V[2 * b + 1]);
    let even = 0;
    for (let t = 0; t < T.length; t += 3) {
      const sides = [len(T[t], T[t + 1]), len(T[t + 1], T[t + 2]), len(T[t + 2], T[t])];
      if (Math.max(...sides) / Math.min(...sides) < 1.05) even++;
    }
    expect(even / (T.length / 3)).toBeGreaterThan(0.6);
  });
});

it('keeps inspection edits out of later solves', () => {
  const shape = square();
  const pins = [{ from: { x: 10, y: 10 }, to: { x: 20, y: 20 } }];
  const first = pinWarpSolve(shape, pins)!;
  const original = {
    vertices: first.mesh.vertices.slice(),
    triangles: first.mesh.triangles.slice(),
    pinVertex: first.mesh.pinVertex.slice(),
  };
  first.mesh.vertices.fill(0);
  first.mesh.triangles.fill(0);
  first.mesh.pinVertex.fill(-1);
  expect(pinWarpSolve(shape, pins)?.mesh).toEqual(original);
});

it('lands a dragged pin just inside the fill at its target', () => {
  const from = { x: 50, y: 1 }, to = { x: 60, y: 1 };
  const center = { x: 50, y: 50 };
  const map = pinWarpMap(square(), [{ from: center, to: center }, { from, to }]);
  close(map(from), to);
});

it('snaps a pin outside the visible rounded corner to the outline', () => {
  const shape = withCorner(square(), 0, { shape: 'round', radius: 30 });
  const mesh = pinWarpMesh(shape, [{ x: 2, y: 2 }]);
  const i = 2 * mesh.pinVertex[0];
  expect(mesh.vertices[i] + mesh.vertices[i + 1]).toBeCloseTo(60 - 30 * Math.SQRT2, 0);
});

it('follows a change of the default open fill, for a path that names no rule', () => {
  const triangle = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(50, 80).build();
  const pins = [
    { from: { x: 20, y: 10 }, to: { x: 40, y: 10 } },
    { from: { x: 80, y: 10 }, to: { x: 80, y: 50 } },
  ];
  const p = { x: 80, y: 10 };
  const filled = pinWarpMap(triangle, pins)(p);
  close(filled, { x: 80, y: 50 });
  try {
    setDefaultOpenFill('none');
    close(pinWarpMap(triangle, pins)(p), { x: 100, y: 10 });
  } finally {
    setDefaultOpenFill('close');
  }
  close(pinWarpMap(triangle, pins)(p), filled);
});

describe('an even-odd outline too long for the tessellator to resolve', () => {
  /** A bow tie `size` across, each side split into 300, its lobes meeting at its middle, measured from `origin`. */
  const bowTie = (size: number, origin?: Point) => {
    const corners = [[0, 0], [1, 1], [1, 0], [0, 1]];
    const b = new PathBuilder();
    for (let i = 0; i < 1200; i++) {
      const [p, q] = [corners[Math.floor(i / 300)], corners[(Math.floor(i / 300) + 1) % 4]], t = (i % 300) / 300;
      const at = [size * (p[0] + (q[0] - p[0]) * t), size * (p[1] + (q[1] - p[1]) * t)] as const;
      if (i) b.lineTo(...at); else b.moveTo(...at);
    }
    return { ...b.close().build(), fillRule: 'evenodd' as const, ...(origin && { origin }) };
  };

  it.each([
    [100, undefined], [0.01, undefined], [1e6, undefined], [100, { x: 1e5, y: -1e5 }],
  ])('meshes both lobes of a bow tie %f across from %o', (size, origin) => {
    const { vertices: V, triangles: T } = pinWarpMesh(bowTie(size, origin), []);
    const lobes = [0, 0];
    for (let t = 0; t < T.length; t += 3) {
      const [a, b, c] = [T[t], T[t + 1], T[t + 2]];
      const area = Math.abs((V[2 * b] - V[2 * a]) * (V[2 * c + 1] - V[2 * a + 1]) - (V[2 * c] - V[2 * a]) * (V[2 * b + 1] - V[2 * a + 1])) / 2;
      lobes[(V[2 * a] + V[2 * b] + V[2 * c]) / 3 - (origin?.x ?? 0) < size / 2 ? 0 : 1] += area;
    }
    for (const lobe of lobes) expect(lobe / (size * size)).toBeCloseTo(0.25, 5);
  });

  it('warps one lobe about its pins and leaves the other to its own', () => {
    const still = [{ x: 90, y: 50 }, { x: 70, y: 50 }].map((p) => ({ from: p, to: p }));
    const map = pinWarpMap(bowTie(100), [...still, { from: { x: 10, y: 50 }, to: { x: 10, y: 80 } }]);
    close(map({ x: 80, y: 50 }), { x: 80, y: 50 });
    close(map({ x: 10, y: 50 }), { x: 10, y: 80 });
  });
});

describe('off the fill', () => {
  /** How far `map` still moves over the shortest of its longest steps from `a` to `b`: the longest of 200 steps split
   *  in 200 again, three times. A map that is continuous there closes on 0, and one that jumps, on the jump. */
  const jumpAlong = (map: (p: Point) => Point, a: Point, b: Point): number => {
    let [t0, t1] = [0, 1], longest = 0;
    for (let round = 0; round < 3; round++) {
      const at = (i: number) => { const t = t0 + ((t1 - t0) * i) / 200; return map({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); };
      let worst = 0;
      longest = -1;
      for (let i = 0; i < 200; i++) {
        const p = at(i), q = at(i + 1), d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d > longest) { longest = d; worst = i; }
      }
      [t0, t1] = [t0 + ((t1 - t0) * worst) / 200, t0 + ((t1 - t0) * (worst + 1)) / 200];
    }
    return longest;
  };
  const twoSquares = (s: number, origin?: Point) => ({
    ...new PathBuilder().moveTo(0, 0).lineTo(100 * s, 0).lineTo(100 * s, 100 * s).lineTo(0, 100 * s).close()
      .moveTo(200 * s, 0).lineTo(300 * s, 0).lineTo(300 * s, 100 * s).lineTo(200 * s, 100 * s).close().build(),
    ...(origin && { origin }),
  });

  it.each([
    [1, undefined], [1e-3, undefined], [1e4, undefined], [1, { x: 1e5, y: -1e5 }],
  ])('carries the gap between two squares moved apart without a jump, at scale %f from %o', (s, origin) => {
    const o = origin ?? { x: 0, y: 0 };
    const pt = (x: number, y: number): Point => ({ x: o.x + s * x, y: o.y + s * y });
    const map = pinWarpMap(twoSquares(s, origin), [
      { from: pt(50, 50), to: pt(0, 40) }, { from: pt(20, 20), to: pt(-30, 10) },
      { from: pt(250, 50), to: pt(290, 130) }, { from: pt(280, 80), to: pt(300, 170) },
    ]);
    for (const [a, b] of [[pt(50, 50), pt(250, 50)], [pt(100, -80), pt(220, 160)], [pt(150, -500), pt(150.1, 600)], [pt(-200, 300), pt(500, 290)]]) {
      expect(jumpAlong(map, a, b) / s).toBeLessThan(0.05);
    }
  });

  it('carries the gap between two limbs of one piece without a jump', () => {
    const map = pinWarpMap(horseshoe(40), [
      { from: { x: 4, y: 90 }, to: { x: 4, y: 90 } },
      { from: { x: 76, y: 90 }, to: { x: 76, y: 90 } },
      { from: { x: 10, y: 5 }, to: { x: -40, y: 5 } },
    ]);
    for (const y of [0, 10, 40, 75]) expect(jumpAlong(map, { x: 10, y }, { x: 70, y })).toBeLessThan(0.05);
  });

  it('carries every point with the shape when its pins move it rigidly', () => {
    const turn = (p: Point): Point => ({ x: 30 - p.y, y: p.x - 12 });
    const pins = [{ x: 10, y: 10 }, { x: 90, y: 80 }, { x: 210, y: 20 }, { x: 280, y: 90 }].map((p) => ({ from: p, to: turn(p) }));
    const map = pinWarpMap(twoSquares(1), pins);
    for (const p of [{ x: 150, y: 50 }, { x: 101, y: 3 }, { x: -400, y: 900 }, { x: 160, y: -20 }]) close(map(p), turn(p), 5);
  });
});

it('moves away from a stationary inverse guess', () => {
  const map = ({ x, y }: Point) => ({ x: 20 + (x - 10) ** 3 / 100, y });
  const target = { x: 10, y: 0 };
  close(map(unwarpPoint(map, target, target, 1e-7)), target);
  close(unwarpPoint(() => ({ x: 0, y: 0 }), target), target);
});

it('keeps the pin targets of a mesh hinged at one vertex', () => {
  const mesh = {
    vertices: Float64Array.from([0, 0, 10, 0, 0, 10, -10, 0, 0, -10]),
    triangles: Uint32Array.from([0, 1, 2, 0, 3, 4]),
  };
  const result = createArapSolver(mesh, [1, 2]).solve([15, 0, 0, 20]);
  expect(Array.from(result.slice(2, 6))).toEqual([15, 0, 0, 20]);
});

it('projects a pin out of a small curved hole inside a wide outline', () => {
  const shape = new PathBuilder().moveTo(0, 0).lineTo(2000, 0).lineTo(2000, 100).lineTo(0, 100).close()
    .moveTo(990, 50).curveTo(995, 48.5, 1005, 48.5, 1010, 50)
    .curveTo(1005, 51.5, 995, 51.5, 990, 50).close().build();
  const mesh = pinWarpMesh({ ...shape, fillRule: 'evenodd' }, [{ x: 1000, y: 50 }]);
  expect(Math.abs(mesh.vertices[2 * mesh.pinVertex[0] + 1] - 50)).toBeGreaterThan(1);
});
