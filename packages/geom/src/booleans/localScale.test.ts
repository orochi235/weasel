import { describe, it, expect } from 'vitest';
import { pathDividePieces, pathExclude, pathIntersect, pathSubtract, pathUnion } from './ops';
import { splitPathBySegment } from './splitBySegment';
import { curveBoolean } from './curveBoolean';
import { parseContours } from './contours';
import { type Contour, type Seg, derivSeg, evalSeg } from './contourSegments';
import { pathFaceArrangement } from './index';
import { PATH_C, PATH_L, PATH_M, PATH_Z } from '../commands';
import type { Path, PolygonPath } from '../path';
import type { Point } from '../paths/cubicMath';
import { circle, hasCurves, pointInPath, rect, rng, shape } from './curveShapes.fixtures';
import { transformPath } from '../paths/transformPath';

/** A closed path of one contour per list of numbers: 2 for the start, then 2 a line and 6 a cubic, as `kinds` says. */
function pathOf(...contours: [start: [number, number], ...segs: number[][]][]): PolygonPath {
  const commands: number[] = [], coords: number[] = [];
  for (const [start, ...segs] of contours) {
    commands.push(PATH_M);
    coords.push(...start);
    for (const s of segs) {
      commands.push(s.length === 2 ? PATH_L : PATH_C);
      coords.push(...s);
    }
    commands.push(PATH_Z);
  }
  return { kind: 'polygon', commands: Uint8Array.from(commands), coords: Float32Array.from(coords), fillRule: 'nonzero' };
}

const box = (x: number, y: number, w: number, h: number): Parameters<typeof pathOf>[0] =>
  [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** A closed cubic loop from `(x, y)` out by `size` along each axis and back. */
const loop = (x: number, y: number, size: number): PolygonPath => pathOf([[x, y], [x + size, y, x, y + size, x, y]]);

/** A box with one bulging side, so it is drawn with a curve. */
const bulged = (x: number, y: number, w: number, h: number): PolygonPath =>
  pathOf([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x - w / 4, y + h * 0.7, x - w / 4, y + h * 0.3, x, y]]);

/** Twice the signed area between `s` and `o`, exact for a cubic: Gauss-Legendre at three points. */
function swept(s: Seg, o: Point): number {
  let sum = 0;
  for (const [t, w] of [[0.5 - Math.sqrt(0.15), 5 / 18], [0.5, 8 / 18], [0.5 + Math.sqrt(0.15), 5 / 18]]) {
    const p = evalSeg(s, t), d = derivSeg(s, t);
    sum += w * ((p.x - o.x) * d.y - (p.y - o.y) * d.x);
  }
  return sum;
}

/** Signed area inside `c`, by its exact curves. */
const signedArea = (c: Contour): number => c.reduce((a, s) => a + swept(s, c[0][0]), 0) / 2;
/** Area the contours of `p` cover, holes negative against the rest. */
const contourArea = (p: Path): number => Math.abs(parseContours(p).reduce((sum, c) => sum + signedArea(c), 0));
const contours = (p: PolygonPath): number => p.commands.filter((c) => c === PATH_M).length;
/** `p` moved to `(x, y)` with no coordinate rounded. */
const at = (p: PolygonPath, x: number, y: number): PolygonPath =>
  ({ ...p, origin: { x: x + (p.origin?.x ?? 0), y: y + (p.origin?.y ?? 0) } });

describe('a component small beside the operands\' spread', () => {
  it('stays in a cut that only crosses the large component', () => {
    const compound = pathOf(box(0, 0, 1000, 1000), box(2000, 0, 100, 0.001));
    const pieces = splitPathBySegment(compound, { x: 500, y: -10 }, { x: 500, y: 1010 })!;
    expect(pieces.reduce((s, p) => s + contourArea(p), 0)).toBeCloseTo(1e6 + 0.1, 2);
    expect(pieces.some((p) => pointInPath(p, 2050, 0.0005))).toBe(true);
  });

  it('is cut in two when the cut crosses it', () => {
    const size = 2 ** -10, half = size / 2;
    const compound = pathOf(box(0, 0, 1e4, 1e4), box(-1, 0, size, size));
    const pieces = splitPathBySegment(compound, { x: half - 1, y: -1 }, { x: half - 1, y: 1 })!;
    expect(pieces.filter((p) => contourArea(p) < 1).map(contourArea)).toEqual([size * half, size * half]);
  });

  it('stays in a union as its own closed curve', () => {
    const small = loop(1200, 0, 0.02);
    const out = pathUnion(bulged(0, 0, 1000, 1000), small);
    expect(contours(out)).toBe(2);
    expect([...out.coords.slice(-8)]).toEqual([...small.coords]);
    expect(contours(pathSubtract(small, bulged(0, 0, 1000, 1000)))).toBe(1);
  });

  it('stays in a divide as its own closed curve', () => {
    const small = loop(11000, 0, 0.05);
    const pieces = pathDividePieces(rect(0, 0, 1e4, 1e4), small);
    expect(pieces.map((p) => p.sources)).toEqual([[0], [1]]);
    expect([...pieces[1].path.coords]).toEqual([...small.coords]);
  });

  it('stays in a divide as a whole face, with its neighbors', () => {
    const paths = [rect(0, 0, 1, 1), rect(2e6, 0, 100, 100)];
    expect(pathDividePieces(...paths).map((p) => contourArea(p.path))).toEqual([1, 10000]);
    const { neighbors } = pathFaceArrangement(paths);
    expect(neighbors.map((n) => [n.a, n.b, n.length])).toEqual([[-1, 0, 4], [-1, 1, 400]]);
  });

  it('stays in a divide however far away or thin it is, while its coordinates tell its sides apart', () => {
    expect(pathDividePieces(rect(0, 0, 1, 1), rect(4e9, 0, 100, 100)).map((p) => p.sources)).toEqual([[0], [1]]);
    expect(pathDividePieces(pathOf(box(0, 0, 1e6, 0.001))).map((p) => contourArea(p.path))[0]).toBeCloseTo(1000, 2);
    expect(pathDividePieces(rect(0, 0, 1e7, 1e7), pathOf(box(100, 100, 1e-3, 1e-3))).map((p) => p.sources)).toEqual([[0], [0, 1]]);
  });

  it('stays where the clipper answers instead', () => {
    const n = 5000;
    const many = pathOf([[0, 0], ...Array.from({ length: n }, (_, k) => [(1000 * (k + 1)) / n, 0]), [1000, 1000], [0, 1000]]);
    const small = loop(1200, 0, 0.02);
    const out = pathUnion(many, small);
    expect(curveBoolean([many, small], (i) => i[0] || i[1])).toBeNull();
    expect(contours(out)).toBe(2);
    expect(contourArea(out) - contourArea(many)).toBeCloseTo(0, 1);
    const tiny = parseContours(out).map(signedArea).map(Math.abs).sort((a, b) => a - b)[0];
    expect(tiny / contourArea(small)).toBeCloseTo(1, 1);
  });
});

describe('a gap the coordinates can hold', () => {
  /** Half disks of radius 10 whose flat sides face each other across `gap`, the left one's at `x`. */
  const facing = (x: number, gap: number, y = 0): [PolygonPath, PolygonPath] => [
    pathOf([[x, y + 20], [x - 14, y + 20, x - 14, y, x, y]]),
    pathOf([[x + gap, y], [x + gap + 14, y, x + gap + 14, y + 20, x + gap, y + 20]]),
  ];

  for (const [name, x, gap] of [
    ['near the origin', 0, 5e-6],
    ['four coordinate steps apart', 8, 4 * 2 ** -20],
    ['at x = 1000', 1000, 4 * 2 ** -14],
  ] as const) {
    it(`is left open between two facing straight edges, ${name}`, () => {
      const [a, b] = facing(x, gap);
      expect(gap).toBeLessThan(name === 'at x = 1000' ? 1 : 34 * 1e-6);
      const out = curveBoolean([a, b], (i) => i[0] || i[1]);
      expect(out).not.toBeNull();
      expect(contours(out!)).toBe(2);
      expect(hasCurves(out!)).toBe(true);
      expect([-1, 0.5, 2].map((k) => pointInPath(out!, x + k * gap, 10))).toEqual([true, false, true]);
      expect(pathIntersect(a, b).commands).toHaveLength(0);
      expect(contourArea(pathExclude(a, b))).toBeCloseTo(contourArea(a) + contourArea(b), 2);
    });
  }

  it('is left open between two boxes beside a curve far off', () => {
    const out = pathUnion(rect(0, 0, 10, 10), rect(10.0625, 0, 10, 10), circle(1e5, 0, 10));
    expect(contours(out)).toBe(3);
    expect(pointInPath(out, 10.03125, 5)).toBe(false);
  });

  it('is left open however long the edges are along the other axis', () => {
    const tall = pathOf([[0, 0], [1, 0], [1, 1e6], [0, 1e6], [-1, 6e5, -1, 4e5, 0, 0]]);
    const out = curveBoolean([tall, pathOf(box(1.001, 0, 1, 1e6))], (i) => i[0] || i[1])!;
    expect(contours(out)).toBe(2);
    expect(pointInPath(out, 1.0005, 5e5)).toBe(false);
  });

  it('is left open between two arcs that run side by side', () => {
    const ring = pathSubtract(circle(0, 0, 10), circle(0, 0, 9.99999));
    expect(contours(ring)).toBe(2);
    expect(pointInPath(ring, 9.999995, 0.001)).toBe(true);
    expect(pointInPath(ring, 0, 0)).toBe(false);
  });
});

describe('outlines apart only by their coordinates\' rounding', () => {
  /** Two shapes sharing the slanted edge from (0.1, 0.2) to (10.3, 7.7), the second's ends partway along it. */
  const slanted = (dx: number, dy: number): [PolygonPath, PolygonPath] => {
    const p = (t: number): [number, number] => [dx + 0.1 + t * 10.2, dy + 0.2 + t * 7.5];
    const [ax, ay] = p(0), [bx, by] = p(1), [cx, cy] = p(0.3), [ex, ey] = p(0.7);
    return [
      pathOf([[ax, ay], [bx, by], [bx - 5, by + 9, ax - 5, ay + 9, ax, ay]]),
      pathOf([[ex, ey], [cx, cy], [cx + 3, cy - 6, ex + 3, ey - 6, ex, ey]]),
    ];
  };

  for (const [dx, dy] of [[0, 0], [100, 300], [-7000, 5000]]) {
    it(`are one outline to a union and a divide at (${dx}, ${dy})`, () => {
      const [a, b] = slanted(dx, dy);
      const u = curveBoolean([a, b], (i) => i[0] || i[1]);
      expect(u).not.toBeNull();
      expect(contours(u!)).toBe(1);
      expect(pathIntersect(a, b).commands).toHaveLength(0);
      expect(pathDividePieces(a, b).map((p) => p.sources)).toEqual([[0], [1]]);
    });
  }

  it('leave no sliver face between them, and its edges border nothing', () => {
    // The second box reaches one coordinate step past the first.
    const past = 10 + 2 ** -20;
    const { faces, neighbors } = pathFaceArrangement([rect(0, 0, 10, 10), pathOf(box(5, 0, past - 5, 10))]);
    expect(faces.map((f) => f.sources)).toEqual([[0], [0, 1]]);
    expect(neighbors.find((n) => n.a === -1 && n.b === 1)!.length).toBeCloseTo(10, 5);
  });
});

describe('an outline and its copy turned and turned back, each coordinate rounded twice', () => {
  it('are one face between them, whichever way rounding parted them', () => {
    const r = rng(102952);
    for (let trial = 0; trial < 400; trial++) {
      const p = transformPath(shape(r), [1, 0, 0, 1, 0, 0]);
      const a = r() * 6, c = Math.cos(a), s = Math.sin(a);
      const there = transformPath(p, [c, s, -s, c, 3, 4]);
      const back = transformPath(there, [c, -s, s, c, -(3 * c + 4 * s), 3 * s - 4 * c]);
      const both = pathDividePieces(p, back).filter((f) => f.sources.length === 2);
      const area = contourArea(p);
      const covered = both.reduce((sum, f) => sum + contourArea(f.path), 0);
      expect(Math.abs(covered - area) / area, `trial ${trial}`).toBeLessThan(1e-5);
    }
  });
});

describe('scale and place', () => {
  /** The shapes of the tests above in one call, scaled by `s`, measured from `o`. */
  const scene = (s: number, o: number): PolygonPath[] => [
    at(bulged(0, 0, 1000 * s, 1000 * s), o, o), at(loop(1200 * s, 0, 0.25 * s), o, o),
    at(pathOf(box(1000 * s, 0, 50 * s, 50 * s)), o, o), at(circle(500 * s, 500 * s, 0.5 * s), o, o),
  ];

  for (const [s, o] of [[1, 0], [2 ** -20, 0], [2 ** 40, 0], [1, 2 ** 20], [1, 2 ** 30], [2 ** -10, 2 ** 20]]) {
    it(`change nothing at ${s} of the size, ${o} from 0`, () => {
      const paths = scene(s, o);
      expect(pathDividePieces(...paths).map((p) => p.sources)).toEqual([[0], [1], [2], [0, 3]]);
      const u = curveBoolean(paths, (i) => i.includes(true));
      expect(u).not.toBeNull();
      expect(contours(u!)).toBe(2);
      expect(contours(pathSubtract(paths[0], paths[3]))).toBe(2);
    });
  }
});

describe('a contour that crosses itself', () => {
  /** A bow tie of cubics, its lobes meeting at `(x, y)`. */
  const bow = (x: number, y: number, r: number): PolygonPath => pathOf([
    [x - r, y - r], [x, y - r / 2, x, y + r / 2, x + r, y + r], [x + r, y - r], [x, y - r / 2, x, y + r / 2, x - r, y + r],
  ]);

  it('keeps both lobes beside a shape many times its size', () => {
    const small = bow(2000, 0, 0.0625), big = bulged(0, 0, 1000, 1000);
    const u = curveBoolean([big, small], (i) => i[0] || i[1]);
    expect(u).not.toBeNull();
    for (const p of [u!, pathDividePieces(big, small)[1].path]) {
      expect(pointInPath(p, 2000 - 0.05, 0)).toBe(true);
      expect(pointInPath(p, 2000 + 0.05, 0)).toBe(true);
      expect(pointInPath(p, 2000, 0.05)).toBe(false);
    }
  });
});

describe('agreement with the inputs\' own windings on random scenes of two scales', () => {
  /** A random shape scaled to about `size` across, about `(cx, cy)`. */
  const small = (r: () => number, size: number, cx: number, cy: number): Path => {
    const s = size / 40;
    return transformPath(shape(r), [s, 0, 0, s, cx - 20 * s, cy - 20 * s]);
  };
  /** Whether every input's outline keeps `d` clear of `(x, y)`, as far as eight points around it say. */
  const clear = (paths: readonly Path[], x: number, y: number, d: number) => paths.every((p) => {
    const inside = pointInPath(p, x, y);
    for (let k = 0; k < 8; k++) if (pointInPath(p, x + d * Math.cos(k), y + d * Math.sin(k)) !== inside) return false;
    return true;
  });

  for (const size of [1, 0.01, 0.001]) {
    it(`every operation covers what its name says, over 40 across and over ${size} across`, () => {
      const r = rng(0x5ca1e + Math.round(1 / size));
      let checked = 0, curved = 0;
      for (let trial = 0; trial < 40; trial++) {
        const cx = r() * 40, cy = r() * 40;
        const paths = [shape(r), shape(r), small(r, size, cx, cy), small(r, size, cx, cy)];
        const any = pathUnion(...paths), odd = pathExclude(...paths), pieces = pathDividePieces(...paths);
        const less = pathSubtract(paths[0], paths[2]);
        if (curveBoolean(paths, (i) => i.includes(true))) curved++;
        for (let k = 0; k < 60; k++) {
          const near = k % 2 === 1;
          const span = near ? size : 60;
          const x = cx + (r() - 0.5) * span * 1.5, y = cy + (r() - 0.5) * span * 1.5;
          if (!clear(paths, x, y, near ? size * 0.01 : 0.02)) continue;
          checked++;
          const sources = paths.flatMap((p, i) => (pointInPath(p, x, y) ? [i] : []));
          const said = {
            any: pointInPath(any, x, y), odd: pointInPath(odd, x, y), less: pointInPath(less, x, y),
            pieces: pieces.filter((p) => pointInPath(p.path, x, y)).map((p) => p.sources),
          };
          expect(said, `trial ${trial} at ${x}, ${y}`).toEqual({
            any: sources.length > 0, odd: sources.length % 2 === 1, less: sources.includes(0) && !sources.includes(2),
            pieces: sources.length > 0 ? [sources] : [],
          });
        }
      }
      expect(checked).toBeGreaterThan(1200);
      expect(curved).toBeGreaterThan(36);
    });
  }
});
