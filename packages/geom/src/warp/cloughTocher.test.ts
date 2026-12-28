import { describe, expect, it } from 'vitest';
import { createArapSolver, type ArapMesh } from './arap';
import { cloughTocherMap } from './cloughTocher';
import { restFrames } from './cloughTocherOrdinates';
import { barS, discSquash, invertedTriangles } from './foldCases';
import type { MeshSpot } from './meshMap';
import type { WarpPin } from './pathWarp';
import { pinTargets } from './pinWarp';
import { pinWarpMesh } from './pinWarpMesh';

type Place = (spot: MeshSpot) => { x: number; y: number };
type Weights = [number, number, number];

const spotAt = (tri: number, [w0, w1, w2]: Weights, step?: Weights): MeshSpot =>
  (step ? { tri, w0: w0 + step[0], w1: w1 + step[1], w2: w2 + step[2], share: 1, boundary: [w0, w1, w2] } : { tri, w0, w1, w2, share: 1 });

/** How the map moves at weights `w` of `tri` along the weight step `d`: a spot off its boundary point steps on from
 *  there by the derivative. */
function along(place: Place, tri: number, w: Weights, d: Weights): [number, number] {
  const from = place(spotAt(tri, w)), to = place(spotAt(tri, w, d));
  return [to.x - from.x, to.y - from.y];
}

/** Evenly spread weights over a triangle, its corners and edges included. */
const SAMPLES: Weights[] = [];
for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12 - i; j++) SAMPLES.push([i / 12, j / 12, (12 - i - j) / 12]);

/** The least Jacobian of the map over every triangle of `mesh`, over that triangle's own share of its rest area. */
function leastJacobian(mesh: ArapMesh, place: Place): number {
  const V = mesh.vertices, T = mesh.triangles;
  let least = Infinity;
  for (let t = 0; t < T.length / 3; t++) {
    const [a, b, c] = [T[3 * t], T[3 * t + 1], T[3 * t + 2]];
    const rest = (V[2 * b] - V[2 * a]) * (V[2 * c + 1] - V[2 * a + 1]) - (V[2 * b + 1] - V[2 * a + 1]) * (V[2 * c] - V[2 * a]);
    for (const w of SAMPLES) {
      const u = along(place, t, w, [-1, 1, 0]), v = along(place, t, w, [-1, 0, 1]);
      least = Math.min(least, (u[0] * v[1] - u[1] * v[0]) / rest);
    }
  }
  return least;
}

/** The largest gaps across the edges two triangles share: between where each puts a point of the edge, and between how
 *  each moves off it, as a share of the largest move. */
function worstSeam(mesh: ArapMesh, place: Place): { gap: number; kink: number } {
  const V = mesh.vertices, T = mesh.triangles;
  const sides = new Map<string, { tri: number; from: number; to: number }[]>();
  for (let t = 0; t < T.length / 3; t++) {
    for (let k = 0; k < 3; k++) {
      const a = T[3 * t + k], b = T[3 * t + (k + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      sides.set(key, [...(sides.get(key) ?? []), a < b ? { tri: t, from: k, to: (k + 1) % 3 } : { tri: t, from: (k + 1) % 3, to: k }]);
    }
  }
  /** `(dx, dy)` as a step of the weights of triangle `t`. */
  const stepOf = (t: number, dx: number, dy: number): Weights => {
    const [a, b, c] = [T[3 * t], T[3 * t + 1], T[3 * t + 2]];
    const ux = V[2 * b] - V[2 * a], uy = V[2 * b + 1] - V[2 * a + 1], vx = V[2 * c] - V[2 * a], vy = V[2 * c + 1] - V[2 * a + 1];
    const det = ux * vy - uy * vx, s = (dx * vy - dy * vx) / det, r = (ux * dy - uy * dx) / det;
    return [-s - r, s, r];
  };
  let gap = 0, kink = 0, most = 0;
  for (const pair of sides.values()) {
    if (pair.length !== 2) continue;
    for (const f of [0, 0.2, 0.5, 0.7, 1]) {
      const [p, q] = pair.map(({ tri, from, to }) => {
        const w: Weights = [0, 0, 0];
        w[from] = 1 - f; w[to] = f;
        const a = T[3 * tri + from], b = T[3 * tri + to];
        const size = Math.hypot(V[2 * b] - V[2 * a], V[2 * b + 1] - V[2 * a + 1]);
        return { at: place(spotAt(tri, w)), dx: along(place, tri, w, stepOf(tri, size, 0)), dy: along(place, tri, w, stepOf(tri, 0, size)) };
      });
      gap = Math.max(gap, Math.hypot(p.at.x - q.at.x, p.at.y - q.at.y));
      kink = Math.max(kink, Math.hypot(p.dx[0] - q.dx[0], p.dx[1] - q.dx[1]), Math.hypot(p.dy[0] - q.dy[0], p.dy[1] - q.dy[1]));
      most = Math.max(most, Math.hypot(...p.dx), Math.hypot(...p.dy));
    }
  }
  return { gap: gap / most, kink: kink / most };
}

/** A grid of `cols` × `rows` unit cells, each cut in two along alternating diagonals. */
function gridMesh(cols: number, rows: number): ArapMesh {
  const vertices: number[] = [], triangles: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) vertices.push(i, j);
  const at = (i: number, j: number) => j * (cols + 1) + i;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      triangles.push(...((i + j) % 2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]));
    }
  }
  return { vertices: Float64Array.from(vertices), triangles: Uint32Array.from(triangles) };
}

/** Where a grid's columns and rows land when each is `widths` and `heights` wide. */
function squeezed(cols: number[], rows: number[]): Float64Array {
  const sums = (sizes: number[]) => sizes.reduce((out, s) => [...out, out[out.length - 1] + s], [0]);
  const xs = sums(cols), ys = sums(rows);
  return Float64Array.from(ys.flatMap((y) => xs.flatMap((x) => [x, y])));
}

const mapOf = (mesh: ArapMesh, at: Float64Array): Place => cloughTocherMap(mesh, restFrames(mesh), at);

describe('a strip squeezed between unsqueezed neighbors', () => {
  it.each([0.1, 0.01, 0.001])('keeps its side up and its smoothness, squeezed to %f', (width) => {
    const mesh = gridMesh(9, 3);
    const cols = Array.from({ length: 9 }, (_, i) => (i === 4 ? width : 1));
    const place = mapOf(mesh, squeezed(cols, [1, 1, 1]));
    expect(leastJacobian(mesh, place)).toBeGreaterThan(0);
    const { gap, kink } = worstSeam(mesh, place);
    expect(gap).toBeLessThan(1e-12);
    expect(kink).toBeLessThan(1e-9);
  });

  it('runs no stretch of the outline backwards', () => {
    const mesh = gridMesh(9, 3), T = mesh.triangles;
    const place = mapOf(mesh, squeezed([1, 1, 1, 1, 0.01, 1, 1, 1, 1], [1, 1, 1]));
    let read = 0;
    for (let t = 0; t < T.length / 3; t++) {
      for (let k = 0; k < 3; k++) {
        const n = (k + 1) % 3, a = T[3 * t + k], b = T[3 * t + n];
        if (b !== a + 1 || (a > 9 && a < 30)) continue;
        const d: Weights = [0, 0, 0];
        d[k] = -1; d[n] = 1;
        for (let i = 0; i <= 50; i++) {
          const w: Weights = [0, 0, 0];
          w[k] = 1 - i / 50; w[n] = i / 50;
          expect(along(place, t, w, d)[0]).toBeGreaterThan(0);
          read++;
        }
      }
    }
    expect(read).toBeGreaterThan(9 * 51 - 1);
  });
});

describe('no triangle folds that the mesh keeps the right way up', () => {
  let seed = 5;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

  it('over random squeezes, jitters, and turns, at any scale and distance from the origin', () => {
    for (let trial = 0; trial < 60; trial++) {
      const mesh = gridMesh(6, 4);
      const squeeze = () => (rnd() < 0.3 ? 10 ** (-3 * rnd()) : 1);
      const at = squeezed(Array.from({ length: 6 }, squeeze), Array.from({ length: 4 }, squeeze));
      for (let v = 0; v < at.length / 2; v++) {
        const [x, y] = [at[2 * v], at[2 * v + 1]];
        for (let reach = 0.6 * rnd(); ; reach = reach < 1e-6 ? 0 : reach / 2) {
          at[2 * v] = x + reach * (rnd() - 0.5); at[2 * v + 1] = y + reach * (rnd() - 0.5);
          if (invertedTriangles(mesh, at) === 0) break;
        }
      }
      const scale = 10 ** (6 * rnd() - 3), turn = 2 * Math.PI * rnd(), far = rnd() < 0.5 ? 0 : 1000 * scale;
      const [c, s] = [scale * Math.cos(turn), scale * Math.sin(turn)];
      const moved = at.map((_, i) => (i % 2 ? s * at[i - 1] + c * at[i] - far : c * at[i] - s * at[i + 1] + far));
      expect(invertedTriangles(mesh, moved)).toBe(0);
      const rest = { ...mesh, vertices: mesh.vertices.map((v) => scale * v + far) };
      const place = mapOf(rest, moved);
      expect(leastJacobian(rest, place), `trial ${trial}`).toBeGreaterThan(0);
      expect(worstSeam(rest, place).gap, `trial ${trial}`).toBeLessThan(1e-9);
      rest.triangles.forEach((v, i) => {
        const w: Weights = [0, 0, 0];
        w[i % 3] = 1;
        const p = place(spotAt(Math.floor(i / 3), w));
        expect(Math.hypot(p.x - moved[2 * v], p.y - moved[2 * v + 1])).toBeLessThan(1e-9 * (scale + far));
      });
    }
  });

  it('over random hard pin warps', () => {
    let solved = 0;
    for (const { shape } of [discSquash, barS]) {
      const [w, h] = shape === barS.shape ? [200, 20] : [100, 100];
      for (let trial = 0; trial < 8; trial++) {
        const pins: WarpPin[] = Array.from({ length: 4 }, (_, i) => {
          const from = { x: w * (0.2 + 0.2 * i), y: h * (0.3 + 0.4 * rnd()) };
          return { from, to: { x: from.x + 40 * (rnd() - 0.5), y: from.y + 60 * (rnd() - 0.5) } };
        });
        const mesh = pinWarpMesh(shape, pins.map((p) => p.from));
        const { pinned, targets } = pinTargets(mesh, pins);
        const at = createArapSolver(mesh, pinned).solve(targets);
        if (invertedTriangles(mesh, at) > 0) continue;
        solved++;
        expect(leastJacobian(mesh, mapOf(mesh, at)), `${w} × ${h}, trial ${trial}`).toBeGreaterThan(0);
      }
    }
    expect(solved).toBeGreaterThan(8);
  });
});
