import { describe, expect, it } from 'vitest';
import { worldCoords } from './pathOrigin';
import { PathBuilder, asPolygonPath, polygonFromPoints, polylineFromPoints, rectPath, regularPolygonPath, starPath } from './builder';
import { withCorner } from './cornerSpec';
import { cornerCuts } from './corners';
import type { PolygonPath } from '../path';
import { countPathAnchors } from './anchors';
import { PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from '../commands';

describe('PathBuilder', () => {
  it('encodes commands and coords into typed arrays', () => {
    const p = new PathBuilder()
      .moveTo(10, 20)
      .lineTo(30, 40)
      .quadTo(50, 0, 60, 40)
      .curveTo(70, 0, 80, 0, 90, 40)
      .close()
      .build();
    expect(Array.from(p.commands)).toEqual([PATH_M, PATH_L, PATH_Q, PATH_C, PATH_Z]);
    expect(Array.from(p.coords)).toEqual([10, 20, 30, 40, 50, 0, 60, 40, 70, 0, 80, 0, 90, 40]);
    expect(p.fillRule).toBe('nonzero');
  });

  it('respects fillRule override', () => {
    const p = new PathBuilder().setFillRule('evenodd').moveTo(0, 0).lineTo(1, 0).close().build();
    expect(p.fillRule).toBe('evenodd');
  });
});

describe('PathBuilder after close()', () => {
  it('opens the next subpath with an M at the closed one\'s start', () => {
    const p = new PathBuilder().moveTo(5, 5).lineTo(10, 5).close().curveTo(0, 0, 0, 0, 1, 1).build();
    expect(Array.from(p.commands)).toEqual([PATH_M, PATH_L, PATH_Z, PATH_M, PATH_C]);
    expect(Array.from(p.coords).slice(4, 6)).toEqual([5, 5]);
  });

  it('does the same when extending a closed path through fromPath, origin kept', () => {
    const closed = new PathBuilder().setOrigin(100, 100).moveTo(105, 105).lineTo(110, 105).close().build();
    const p = PathBuilder.fromPath(closed).lineTo(120, 120).build();
    expect(Array.from(p.commands)).toEqual([PATH_M, PATH_L, PATH_Z, PATH_M, PATH_L]);
    expect(Array.from(p.coords).slice(4)).toEqual([5, 5, 20, 20]);
  });

  it('keeps the seed path\'s open-fill rule and corners', () => {
    const seed = withCorner({ ...polylineFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]) as PolygonPath, openFill: 'none' }, 1, { shape: 'round', radius: 2 });
    const p = PathBuilder.fromPath(seed).lineTo(0, 10).build();
    expect(p.openFill).toBe('none');
    expect(p.corners).toEqual(seed.corners);
  });
});

describe('polygonFromPoints', () => {
  it('builds a closed polygon from a list of points', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    expect(Array.from(p.commands)).toEqual([PATH_M, PATH_L, PATH_L, PATH_Z]);
    expect(Array.from(p.coords)).toEqual([0, 0, 10, 0, 10, 10]);
  });

  it('returns an empty polygon when given no points', () => {
    const p = polygonFromPoints([]);
    expect(p.commands.length).toBe(0);
    expect(p.coords.length).toBe(0);
  });
});

describe('rectPath', () => {
  it('returns a RectPath subtype', () => {
    const r = rectPath(1, 2, 3, 4);
    expect(r).toEqual({ kind: 'rect', x: 1, y: 2, width: 3, height: 4 });
  });
});

describe('asPolygonPath', () => {
  it('turns a rect into its four corners, clockwise from (x, y)', () => {
    const p = asPolygonPath(rectPath(1, 2, 10, 4));
    expect(p.kind).toBe('polygon');
    expect(Array.from(p.commands)).toEqual([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]);
    expect(Array.from(p.coords)).toEqual([1, 2, 11, 2, 11, 6, 1, 6]);
    expect(countPathAnchors(p)).toBe(countPathAnchors(rectPath(1, 2, 10, 4)));
  });

  it('keeps a far-out rect exact, measured from an origin', () => {
    const p = asPolygonPath(rectPath(1e7 + 0.25, 5e6 + 0.75, 10.25, 4.5));
    const xs = Array.from(worldCoords(p)).filter((_, i) => i % 2 === 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(10.25, 3);
    expect(xs[0]).toBeCloseTo(1e7 + 0.25, 3);
  });

  it('hands a polygon back as it is', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    expect(asPolygonPath(p)).toBe(p);
  });
});

describe('regularPolygonPath and starPath', () => {
  it('throw on a count that is not a whole number at least the least shape', () => {
    for (const n of [2.5, 2]) expect(() => regularPolygonPath({ x: 0, y: 0 }, 10, n)).toThrow(RangeError);
    for (const n of [1.5, 1]) expect(() => starPath({ x: 0, y: 0 }, 10, n)).toThrow(RangeError);
    expect(regularPolygonPath({ x: 0, y: 0 }, 10, 3).commands).toHaveLength(4);
  });
});

describe('PathBuilder origins', () => {
  const firstPoint = (p: PolygonPath) => { const w = worldCoords(p); return [w[0], w[1]]; };

  it('keeps an implicit first anchor where it was when the origin changes', () => {
    const p = new PathBuilder().lineTo(20, 0).setOrigin(10, 0).build();
    expect(p.commands[0]).toBe(PATH_M);
    expect(firstPoint(p)).toEqual([0, 0]);
  });

  it('keeps each corner spec on its anchor when an origin change numbers an implicit start', () => {
    const seed = withCorner(new PathBuilder().lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close().build(), 0, { shape: 'bevel', radius: 2 });
    const [cut] = cornerCuts(PathBuilder.fromPath(seed).setOrigin(100, 100).build());
    expect(cut!.anchor).toEqual({ x: 10, y: 0 });
  });

  it('gives a leading close no move of its own when the origin changes', () => {
    const p = new PathBuilder().close().moveTo(20, 20).lineTo(30, 20).setOrigin(10, 10).build();
    expect(Array.from(p.commands)).toEqual([PATH_Z, PATH_M, PATH_L]);
  });

  it('starts a first command with no move at the path\'s own (0, 0) once an origin is set', () => {
    const p = new PathBuilder().setOrigin(10, 0).lineTo(20, 0).build();
    expect(firstPoint(p)).toEqual([0, 0]);
  });

  it('keeps an implicit first anchor at 0 under an automatic origin', () => {
    const p = new PathBuilder().autoOrigin().lineTo(20000, 0).build();
    expect(firstPoint(p)).toEqual([0, 0]);
  });

  it('takes an explicit origin of (0, 0) over autoOrigin', () => {
    const p = new PathBuilder().autoOrigin().setOrigin(0, 0).moveTo(20000, 0).lineTo(20010, 0).build();
    expect(p.origin).toBeUndefined();
    expect(Array.from(p.coords)).toEqual([20000, 0, 20010, 0]);
  });

  it('picks the automatic origin again on each build', () => {
    const b = new PathBuilder().autoOrigin().moveTo(32768.00075, 0);
    b.build();
    const whole = new PathBuilder().autoOrigin().moveTo(32768.00075, 0).lineTo(0.00075, 0).build();
    const again = b.lineTo(0.00075, 0).build();
    expect(again.origin).toEqual(whole.origin);
    expect(Array.from(again.coords)).toEqual(Array.from(whole.coords));
  });
});
