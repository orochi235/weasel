import { describe, it, expect } from 'vitest';
import { snipPathByPolyline } from './splitBySegment';
import { PathBuilder, rectPath } from '../paths/builder';
import type { PolygonPath } from '../path';

const P = (x: number, y: number) => ({ x, y });

describe('snipPathByPolyline at repeated crossings', () => {
  it('opens a rectangle once where the cut crosses each side twice at one point', () => {
    const pieces = snipPathByPolyline(rectPath(0, 0, 10, 10), [P(-1, 5), P(11, 5), P(-1, 5)])!;
    expect(pieces).toHaveLength(2);
  });

  it('opens a rectangle once where two passes cross its left edge at one point', () => {
    const pieces = snipPathByPolyline(rectPath(0, 0, 10, 10), [P(-2, 5), P(3, 5), P(-3, 5)])!;
    expect(pieces).toHaveLength(1);
  });

  it('splits a stroke crossing in its interior where it revisits its start point', () => {
    const p = new PathBuilder().moveTo(0, 0).lineTo(2, 2).lineTo(-2, 2).lineTo(-2, -2).lineTo(2, 2).build();
    const pieces = snipPathByPolyline(p, [P(0, -0.5), P(0, 0.5)])!;
    expect(pieces).toHaveLength(2);
  });

  it('keeps an explicit openFill on every piece', () => {
    const open = { ...new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build(), openFill: 'none' as const };
    const other = new PathBuilder().moveTo(50, 50).lineTo(60, 60).build();
    const both: PolygonPath = {
      ...open,
      commands: Uint8Array.from([...open.commands, ...other.commands]),
      coords: Float32Array.from([...open.coords, ...other.coords]),
    };
    const pieces = snipPathByPolyline(both, [P(5, -1), P(5, 1)])!;
    expect(pieces).toHaveLength(3);
    expect(pieces.map((p) => (p as PolygonPath).openFill)).toEqual(['none', 'none', 'none']);
  });
});

describe('snipPathByPolyline at a joint of the cut', () => {
  it('cuts each of two visits the path makes to the joint', () => {
    const p = new PathBuilder().moveTo(-1, -1).lineTo(1, 1).lineTo(1, -1).lineTo(-1, 1).build();
    const pieces = snipPathByPolyline(p, [P(-0.5, 0), P(0, 0), P(0.5, 0)])!;
    expect(pieces).toHaveLength(3);
  });

  it('keeps a crossing at the joint when the path crosses again just past it', () => {
    // x = 1000(t - 0.5), y = 100000(t - 0.5)(t - 0.50005): crossings at x = 0 and x = 0.05.
    const p = new PathBuilder().moveTo(-500, 25002.5).quadTo(0, -25000, 500, 24997.5).build();
    const pieces = snipPathByPolyline(p, [P(-10, 0), P(0, 0), P(10, 0)])!;
    expect(pieces).toHaveLength(3);
  });

  it('does not cut where the cut only reverses against the stroke', () => {
    const p = new PathBuilder().moveTo(0, -2).lineTo(0, 2).build();
    expect(snipPathByPolyline(p, [P(-5, 0), P(0, 0), P(-3, 0)])).toBeNull();
  });
});

it('snips a curve join without stepping past a nearby crossing', () => {
  const path = new PathBuilder().moveTo(-2, -1999.9).quadTo(-1, 0.05, 0, 0).lineTo(1, 1).build();
  expect(snipPathByPolyline(path, [P(-10, 0), P(0, 0), P(0, 10)])).toHaveLength(3);
});

it('keeps a stroke on the same side after a shared run around a corner', () => {
  const cut = [P(0, 0), P(10, 0), P(10, 10)];
  const points = [P(5, -5), P(5, 0), P(10, 0), P(10, 5), P(15, 5)];
  for (const run of [points, [...points].reverse()]) {
    const path = new PathBuilder().moveTo(run[0].x, run[0].y);
    for (const p of run.slice(1)) path.lineTo(p.x, p.y);
    expect(snipPathByPolyline(path.build(), cut)).toBeNull();
  }
});

describe('snipPathByPolyline where a curve stands still on the cut', () => {
  it('cuts a cubic crossing at a stationary point', () => {
    const p = new PathBuilder().moveTo(0, -27).curveTo(0.25, 9, 0.75, -3, 1, 1).build();
    expect(snipPathByPolyline(p, [P(0, 0), P(1, 0)])).toHaveLength(2);
  });
});
