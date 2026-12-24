import { describe, expect, it } from 'vitest';
import { cubicEvalAt } from '../curve';
import { pathFromD } from '../paths/pathFromD';
import { segmentCrossings } from './segmentIntersections';
import { pathCrossings } from './pathCrossings';

const P = (x: number, y: number) => ({ x, y });

describe('segmentCrossings', () => {
  it('crosses two lines exactly', () => {
    const [h, ...rest] = segmentCrossings([P(0, 0), P(10, 10)], [P(0, 10), P(10, 0)]);
    expect(rest).toHaveLength(0);
    expect(h).toMatchObject({ ta: 0.5, tb: 0.5, x: 5, y: 5 });
  });

  it('finds where a cubic crosses a line beyond its chord, its controls collinear with it', () => {
    // x(t) = 90t(1-t) + 10t³ runs out to ~23.7 and back to 10 along y = 0, so x = 20 is crossed twice.
    const cubic = [P(0, 0), P(30, 0), P(30, 0), P(10, 0)];
    const hits = segmentCrossings(cubic, [P(20, -5), P(20, 5)]);
    expect(hits).toHaveLength(2);
    for (const h of hits) {
      expect(cubicEvalAt(0, 0, 30, 0, 30, 0, 10, 0, h.ta)[0]).toBeCloseTo(20, 6);
      expect(h.x).toBeCloseTo(20, 6);
    }
  });

  it('finds nothing between parallel lines', () => {
    expect(segmentCrossings([P(0, 0), P(10, 0)], [P(0, 1), P(10, 1)])).toEqual([]);
  });

  it('reports where two collinear lines overlap, or touch end to end', () => {
    expect(segmentCrossings([P(0, 0), P(10, 0)], [P(5, 0), P(15, 0)])).toEqual([
      { ta: 0.5, tb: 0, x: 5, y: 0 },
      { ta: 1, tb: 0.5, x: 10, y: 0 },
    ]);
    expect(segmentCrossings([P(0, 0), P(10, 0)], [P(10, 0), P(15, 0)])).toEqual([{ ta: 1, tb: 0, x: 10, y: 0 }]);
    expect(segmentCrossings([P(0, 0), P(10, 0)], [P(12, 0), P(15, 0)])).toEqual([]);
  });

  it('reports the overlap of collinear lines whose points only round onto one line', () => {
    const a = [P(17.305192039509542, 3.5068108953569044), P(24.697555959615823, 30.407665370937323)];
    const b = [P(19.522901215541427, 11.57706723803103), P(29.872210703690218, 49.23826350384362)];
    const hits = segmentCrossings(a, b);
    expect(hits.map((h) => h.ta)).toEqual([expect.closeTo(0.3, 9), 1]);
    expect(hits.map((h) => h.tb)).toEqual([0, expect.closeTo(0.5, 9)]);
  });

  it('crosses a line and a cubic at a point on both', () => {
    const cubic = [P(0, 0), P(0, 20), P(20, 20), P(20, 0)];
    const hits = segmentCrossings([P(-5, 10), P(25, 10)], cubic);
    expect(hits).toHaveLength(2);
    for (const h of hits) {
      expect(h.y).toBeCloseTo(10, 9);
      const [x, y] = cubicEvalAt(0, 0, 0, 20, 20, 20, 20, 0, h.tb);
      expect(x).toBeCloseTo(h.x, 9);
      expect(y).toBeCloseTo(h.y, 9);
    }
  });

  it('crosses two cubics where both pass', () => {
    const a = [P(0, 0), P(10, 30), P(20, -30), P(30, 0)];
    const b = [P(0, 5), P(10, -25), P(20, 35), P(30, 5)];
    const hits = segmentCrossings(a, b);
    expect(hits.length).toBeGreaterThanOrEqual(1);
    for (const h of hits) {
      const [ax, ay] = cubicEvalAt(0, 0, 10, 30, 20, -30, 30, 0, h.ta);
      const [bx, by] = cubicEvalAt(0, 5, 10, -25, 20, 35, 30, 5, h.tb);
      expect(Math.hypot(ax - bx, ay - by)).toBeLessThan(1e-8);
    }
  });
});

describe('segmentCrossings between a straight curve and a line along it', () => {
  const straight = [P(0, 0), P(0, 0), P(10, 0), P(10, 0)];

  it('reports where they touch end to end', () => {
    expect(segmentCrossings(straight, [P(10, 0), P(20, 0)])).toEqual([{ ta: 1, tb: 0, x: 10, y: 0 }]);
  });

  it('reports the ends of the stretch they share, as two lines would', () => {
    const hits = segmentCrossings([P(0, 0), P(10, 0)], [P(5, 0), P(5, 0), P(15, 0), P(15, 0)]);
    expect(hits).toHaveLength(2);
    expect(hits[0]).toMatchObject({ ta: 0.5, tb: 0, x: 5, y: 0 });
    expect(hits[1].ta).toBe(1);
    expect(hits[1].x).toBeCloseTo(10, 9);
    expect(cubicEvalAt(5, 0, 5, 0, 15, 0, 15, 0, hits[1].tb)[0]).toBeCloseTo(10, 9);
  });

  it('reports where two straight curves overlap', () => {
    const hits = segmentCrossings(straight, [P(5, 0), P(8, 0), P(12, 0), P(15, 0)]);
    expect(hits.map((h) => h.x)).toEqual([expect.closeTo(5, 9), expect.closeTo(10, 9)]);
  });
});

describe('pathCrossings', () => {
  it('finds where two squares cross', () => {
    const a = pathFromD('M0 0 H20 V20 H0 Z');
    const b = pathFromD('M10 10 H30 V30 H10 Z');
    const pts = pathCrossings([a, b]).map((c) => [c.x, c.y]).sort();
    expect(pts).toEqual([[10, 20], [20, 10]]);
  });

  it('finds a path crossing itself, but not its joints', () => {
    const bowtie = pathFromD('M0 0 L20 20 L20 0 L0 20 Z');
    const self = pathCrossings([bowtie]);
    expect(self).toHaveLength(1);
    expect(self[0]).toMatchObject({ x: 10, y: 10 });
    expect(pathCrossings([bowtie], { self: false })).toHaveLength(0);
  });
});

describe('a cubic that loops over itself', () => {
  for (const d of ['M 0 0 C 150 100 -50 100 100 0', 'M 0 0 C 300 300 -200 300 100 0']) {
    it(`reports its crossing in ${d}`, () => {
      const hits = pathCrossings([pathFromD(d)]);
      expect(hits).toHaveLength(1);
      const [h] = hits;
      expect(h.a.index).toBe(0);
      expect(h.b.index).toBe(0);
      expect(h.a.t).toBeLessThan(h.b.t);
      const [x0, y0, x1, y1, x2, y2, x3, y3] = d.replace(/[MC]/g, '').trim().split(/\s+/).map(Number);
      for (const t of [h.a.t, h.b.t]) {
        const [x, y] = cubicEvalAt(x0!, y0!, x1!, y1!, x2!, y2!, x3!, y3!, t);
        expect(x).toBeCloseTo(h.x, 6);
        expect(y).toBeCloseTo(h.y, 6);
      }
      expect(pathCrossings([pathFromD(d)], { self: false })).toHaveLength(0);
    });
  }

  it('reports no crossing for a cubic that does not loop, or a quadratic', () => {
    expect(pathCrossings([pathFromD('M 0 0 C 30 50 70 50 100 0')])).toHaveLength(0);
    expect(pathCrossings([pathFromD('M 0 0 C 30 50 70 -50 100 0')])).toHaveLength(0);
    expect(pathCrossings([pathFromD('M 0 0 Q 50 80 100 0')])).toHaveLength(0);
  });
});

describe('pathCrossings at a vertex', () => {
  it('reports each crossing of a grid once, vertices on the other path included', () => {
    const across = Array.from({ length: 12 }, (_, i) => `M0 ${i} L6 ${i} L13 ${i}`).join(' ');
    const down = Array.from({ length: 12 }, (_, i) => `M${i + 1} -1 L${i + 1} 5 L${i + 1} 12`).join(' ');
    const hits = pathCrossings([pathFromD(across), pathFromD(down)]);
    expect(hits).toHaveLength(144);
    expect(new Set(hits.map((h) => `${h.x},${h.y}`)).size).toBe(144);
  });

  it('reports a stroke passing through another path\'s vertex once', () => {
    const hits = pathCrossings([pathFromD('M0 0 L10 0 L10 10'), pathFromD('M5 -5 L15 5')]);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ x: 10, y: 0 });
  });

  it('reports a path passing back through its own vertex once', () => {
    // The segment 20,5 → 0,5 returns through the vertex at 10,5 between the first two segments.
    const hits = pathCrossings([pathFromD('M0 0 L10 5 L20 0 L20 5 L0 5')]);
    expect(hits.filter((h) => h.x === 10 && h.y === 5)).toHaveLength(1);
  });
});

describe('pathCrossings on a closed one-cubic subpath', () => {
  it('leaves out the joint where it closes', () => {
    expect(pathCrossings([pathFromD('M 0 0 C 100 0 100 100 0 0 Z')])).toHaveLength(0);
  });
});

describe('segmentCrossings with a zero-length line', () => {
  it('touches the line it lies on', () => {
    expect(segmentCrossings([P(5, 0), P(5, 0)], [P(0, 0), P(10, 0)])).toEqual([{ ta: 0, tb: 0.5, x: 5, y: 0 }]);
    expect(segmentCrossings([P(0, 0), P(10, 0)], [P(5, 0), P(5, 0)])).toEqual([{ ta: 0.5, tb: 0, x: 5, y: 0 }]);
    expect(segmentCrossings([P(5, 0), P(5, 0)], [P(5, 0), P(5, 0)])).toEqual([{ ta: 0, tb: 0, x: 5, y: 0 }]);
  });

  it('misses a line it is off', () => {
    expect(segmentCrossings([P(5, 1), P(5, 1)], [P(0, 0), P(10, 0)])).toEqual([]);
    expect(segmentCrossings([P(12, 0), P(12, 0)], [P(0, 0), P(10, 0)])).toEqual([]);
    expect(segmentCrossings([P(5, 0), P(5, 0)], [P(5, 1), P(5, 1)])).toEqual([]);
  });
});

describe('line and curve crossings', () => {
  it('finds a tangency between subdivision samples in either segment order', () => {
    const curve = [P(0, 1), P(15, -2), P(30, 4)];
    const line = [P(0, 0), P(30, 0)];
    for (const hits of [segmentCrossings(curve, line), segmentCrossings(line, curve)]) {
      expect(hits).toHaveLength(1);
      expect(hits[0].x).toBeCloseTo(10);
    }
  });

  it('keeps separated strokes apart at any translation', () => {
    for (const x of [0, 100]) {
      expect(segmentCrossings([P(x, 0), P(x + 5, 0.00005), P(x + 10, 0)], [P(x + 4, 0), P(x + 6, 0)]))
        .toEqual([]);
    }
  });

  it('keeps overlap counts within the requested budget', () => {
    const line = [P(0, 0), P(10, 0)];
    expect(segmentCrossings(line, [P(2, 0), P(8, 0)], 1)).toHaveLength(1);
    expect(segmentCrossings(line, [P(2, 0), P(5, 0), P(8, 0)], 1)).toHaveLength(1);
  });
});
