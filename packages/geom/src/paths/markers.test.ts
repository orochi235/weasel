import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import { circlePath, rectMarkerPath, roundRectPath, squarePath } from './markers';

describe('marker builders', () => {
  it('circlePath closes after `segments` vertices', () => {
    const p = circlePath(0, 0, 10, 8);
    expect(Array.from(p.commands)).toEqual([PATH_M, PATH_L, PATH_L, PATH_L, PATH_L, PATH_L, PATH_L, PATH_L, PATH_Z]);
    expect(p.coords).toHaveLength(16);
  });

  it('squarePath centers on (cx, cy)', () => {
    const p = squarePath(10, 20, 4);
    expect(Array.from(p.coords)).toEqual([8, 18, 12, 18, 12, 22, 8, 22]);
  });

  it('rectMarkerPath takes a top-left corner', () => {
    const p = rectMarkerPath(1, 2, 10, 4);
    expect(Array.from(p.coords)).toEqual([1, 2, 11, 2, 11, 6, 1, 6]);
  });

  describe('roundRectPath', () => {
    it('degenerates to a plain rect at r = 0', () => {
      expect(roundRectPath(1, 2, 10, 4, 0)).toEqual(rectMarkerPath(1, 2, 10, 4));
    });

    it('clamps the radius to half the shorter side', () => {
      const clamped = roundRectPath(0, 0, 20, 10, 50);
      expect(clamped).toEqual(roundRectPath(0, 0, 20, 10, 5));
    });

    it('stays inside its own box', () => {
      const p = roundRectPath(0, 0, 20, 10, 3);
      for (let i = 0; i < p.coords.length; i += 2) {
        expect(p.coords[i]).toBeGreaterThanOrEqual(-1e-5);
        expect(p.coords[i]).toBeLessThanOrEqual(20 + 1e-5);
        expect(p.coords[i + 1]).toBeGreaterThanOrEqual(-1e-5);
        expect(p.coords[i + 1]).toBeLessThanOrEqual(10 + 1e-5);
      }
    });

    it('touches each edge midpoint', () => {
      const p = roundRectPath(0, 0, 20, 10, 3);
      const pts = new Set<string>();
      for (let i = 0; i < p.coords.length; i += 2) pts.add(`${p.coords[i]},${p.coords[i + 1]}`);
      // The arc terminals are where the straight edges begin and end.
      expect(pts.has('3,0')).toBe(true);
      expect(pts.has('17,0')).toBe(true);
      expect(pts.has('20,3')).toBe(true);
      expect(pts.has('0,7')).toBe(true);
    });

    it('emits one M, one Z, and lines between', () => {
      const p = roundRectPath(0, 0, 20, 10, 3, 4);
      expect(p.commands[0]).toBe(PATH_M);
      expect(p.commands[p.commands.length - 1]).toBe(PATH_Z);
      expect(p.commands).toHaveLength(4 * 5 + 1);
      expect(Array.from(p.commands).filter((c) => c === PATH_M)).toHaveLength(1);
    });

    function zeroLengthEdges(x: number, y: number, w: number, h: number, r: number): number {
      const { coords } = roundRectPath(x, y, w, h, r, 4);
      const n = coords.length / 2;
      let zero = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (Math.hypot(coords[j * 2]! - coords[i * 2]!, coords[j * 2 + 1]! - coords[i * 2 + 1]!) < 1e-9) zero++;
      }
      return zero;
    }

    it('writes no zero-length edge where a side has no straight run', () => {
      expect(zeroLengthEdges(0, 0, 40, 20, 10)).toBe(0);
      expect(zeroLengthEdges(0, 0, 20, 40, 10)).toBe(0);
      expect(zeroLengthEdges(0.1, 0.3, 20, 20, 10)).toBe(0);
      expect(roundRectPath(0, 0, 20, 20, 10, 4).commands).toHaveLength(16 + 1);
    });
  });
});

describe('marker builders given a count they cannot draw', () => {
  it('refuse a circle of fewer than 3 segments', () => {
    expect(() => circlePath(0, 0, 5, 0)).toThrow(RangeError);
    expect(() => circlePath(0, 0, 5, 2.5)).toThrow(RangeError);
    expect(circlePath(0, 0, 5, 3).coords).toHaveLength(6);
  });

  it('refuse a rounded corner of no samples', () => {
    expect(() => roundRectPath(0, 0, 10, 10, 2, 0)).toThrow(RangeError);
    expect(Array.from(roundRectPath(0, 0, 10, 10, 2, 1).coords).every(Number.isFinite)).toBe(true);
  });

  it('keeps a marker far from 0 its shape', () => {
    const far = 300_000;
    for (const [p, q] of [
      [circlePath(far, far, 2), circlePath(0, 0, 2)],
      [squarePath(far, far, 0.1), squarePath(0, 0, 0.1)],
      [rectMarkerPath(far, far, 0.1, 0.3), rectMarkerPath(0, 0, 0.1, 0.3)],
      [roundRectPath(far, far, 4, 3, 1), roundRectPath(0, 0, 4, 3, 1)],
    ]) {
      const ox = p.origin?.x ?? 0, oy = p.origin?.y ?? 0;
      p.coords.forEach((c, i) => expect(c + (i % 2 ? oy : ox) - far).toBeCloseTo(q.coords[i]!, 5));
    }
  });
});

describe('roundRectPath at the edges of its radius', () => {
  it('draws a plain rectangle for a NaN radius', () => {
    const p = roundRectPath(0, 0, 10, 10, Number.NaN);
    expect(Array.from(p.coords).every(Number.isFinite)).toBe(true);
    expect(p).toEqual(rectMarkerPath(0, 0, 10, 10));
  });

  it('repeats no vertex where a straight run rounds to nothing in the stored coordinates', () => {
    const p = roundRectPath(0, 0, 20.0000001, 20, 10);
    const n = p.coords.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const same = p.coords[i * 2] === p.coords[j * 2] && p.coords[i * 2 + 1] === p.coords[j * 2 + 1];
      expect(same, `vertex ${i}`).toBe(false);
    }
    expect(p.commands[0]).toBe(PATH_M);
    expect(p.commands.at(-1)).toBe(PATH_Z);
    expect(p.commands).toHaveLength(n + 1);
  });
});
