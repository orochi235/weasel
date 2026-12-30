import { describe, expect, it } from 'vitest';
import { pathPoseDescriptor } from './pathPoseDescriptor';
import { boundsOfPath, fitPathToRect, PathBuilder, polygonFromPoints, translatePath, withCorner, worldCoords, type PolygonPath } from '@weasel-js/geom';

describe('pathPoseDescriptor.lerp', () => {
  it('interpolates rect paths linearly', () => {
    const a = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const;
    const b = { kind: 'rect', x: 10, y: 10, width: 20, height: 20 } as const;
    expect(pathPoseDescriptor.lerp!(a, b, 0.5)).toEqual({
      kind: 'rect', x: 5, y: 5, width: 15, height: 15,
    });
  });

  it('lands on the end rect itself at t = 1', () => {
    const b = { kind: 'rect', x: 0.1, y: 0.3, width: 0.2, height: 100.3 } as const;
    expect(pathPoseDescriptor.lerp!({ kind: 'rect', x: 0.7, y: 100.1, width: 3, height: -0.1 }, b, 1)).toEqual(b);
  });

  it("grows a corner's radius between the ends, and takes the nearer end's shape when it changes", () => {
    const tri = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }]);
    const a = withCorner(withCorner(tri, 0, { shape: 'round', radius: 10 }), 1, { shape: 'bevel', radius: 4 });
    const b = withCorner(withCorner(tri, 0, { shape: 'round', radius: 30 }), 1, { shape: 'scoop', radius: 8 });
    const mid = pathPoseDescriptor.lerp!(a, b, 0.25) as PolygonPath;
    expect(mid.corners).toEqual([{ shape: 'round', radius: 15 }, { shape: 'bevel', radius: 4 }]);
  });

  it('measures a midpoint far from the near end from an origin of its own', () => {
    const at = (x: number) => polygonFromPoints([{ x, y: 0.3 }, { x: x + 10.3, y: 0.3 }, { x, y: 10.3 }]);
    const far = { ...at(0), coords: at(0).coords, origin: { x: 2e6, y: 0 } } as PolygonPath;
    const mid = pathPoseDescriptor.lerp!(at(0), far, 0.4) as PolygonPath;
    const world = worldCoords(mid);
    expect(world[0]).toBeCloseTo(8e5, 6);
    expect(world[2]).toBeCloseTo(8e5 + 10.3, 4);
  });
});

describe('pathPoseDescriptor.supportsRotation', () => {
  it('returns false for Path poses so the rotation affordance hides', () => {
    const p = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const;
    expect(pathPoseDescriptor.supportsRotation!(p)).toBe(false);
  });
});

describe('pathPoseDescriptor.remapBounds on a degenerate source axis', () => {
  it('translates the collapsed axis instead of scaling it to zero', () => {
    // A zero-width source box: there is no ratio to scale by, and a zero scale
    // is not invertible. Match `fitPathToRect`, which shifts the axis.
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 5, y: 10 }]);
    const out = pathPoseDescriptor.remapBounds(
      p,
      { x: 0, y: 0, width: 0, height: 10 },
      { x: 100, y: 0, width: 50, height: 10 },
    );
    expect(out.kind).toBe('polygon');
    expect(Array.from((out as { coords: Float32Array }).coords)).toEqual([100, 0, 105, 10]);
  });
});

describe('pathPoseDescriptor.remapBounds on rounded corners', () => {
  const src = { x: 0, y: 0, width: 100, height: 100 };
  const rounded = withCorner(
    polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]), 0, { shape: 'round', radius: 20 });

  it('stretches them under a scale that differs by axis, as fitPathToRect does', () => {
    const dst = { x: 0, y: 0, width: 200, height: 100 };
    const out = pathPoseDescriptor.remapBounds(rounded, src, dst) as PolygonPath;
    expect(boundsOfPath(rounded)).toMatchObject(src);
    expect(out).toEqual(fitPathToRect(rounded, { kind: 'rect', ...dst }));
    expect(out.corners).toBeUndefined();
  });

  it('keeps them editable under one that does not', () => {
    const out = pathPoseDescriptor.remapBounds(rounded, src, { x: 5, y: 0, width: 200, height: 200 }) as PolygonPath;
    expect(out.corners?.[0]).toEqual({ shape: 'round', radius: 40 });
  });
});

describe('pathPoseDescriptor polygon axes', () => {
  const square = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
  const pentagon = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 5, y: 15 }, { x: 0, y: 10 }]);

  it('writes no more than its count for a polygon of another point count', () => {
    const axes = pathPoseDescriptor.axes!(square)!;
    const out = new Float64Array(axes.count * 2).fill(-1);
    axes.write!(pentagon, out, 0);
    expect(Array.from(out.subarray(axes.count))).toEqual(new Array(axes.count).fill(-1));
    expect(axes.to(pentagon)).toEqual([]);
    expect(axes.add!(pentagon, new Array(axes.count).fill(1))).toBe(pentagon);
  });

  it('maps sharp and rounded poses on the same axes', () => {
    const rounded: PolygonPath = { ...square, corners: [{ shape: 'bevel', radius: 6 }] };
    const axes = pathPoseDescriptor.axes!(rounded)!;
    const delta = axes.to(square).map((start, i) => (start - axes.to(rounded)[i]!) / 2);
    expect((axes.add!(rounded, delta) as PolygonPath).corners).toEqual([{ shape: 'bevel', radius: 3 }]);
    expect(axes.from(axes.to(square))).toEqual(square);
  });

  it('preserves the departing corner shape while its radius animates to zero', () => {
    const rounded: PolygonPath = { ...square, corners: [{ shape: 'notch', radius: 8 }] };
    const axes = pathPoseDescriptor.axes!(square)!;
    const end = axes.to(square);
    const half = axes.to(rounded).map((value, i) => (value + end[i]!) / 2);
    expect((axes.from(half) as PolygonPath).corners).toEqual([{ shape: 'notch', radius: 4 }]);
    expect(axes.from(end)).toEqual(square);
  });

  it('keeps the added pose\'s own commands and fields', () => {
    const axes = pathPoseDescriptor.axes!(square)!;
    const evenOdd = { ...square, fillRule: 'evenodd' as const };
    const moved = axes.add!(evenOdd, new Array(axes.count).fill(1)) as PolygonPath;
    expect(moved.fillRule).toBe('evenodd');
    expect(Array.from(moved.coords)).toEqual([1, 1, 11, 1, 11, 11, 1, 11]);
  });
});

describe('pathPoseDescriptor on a polygon that draws before its first move', () => {
  const line = new PathBuilder().lineTo(20, 0).build();
  const moved = translatePath(line, 0, 10) as PolygonPath;
  const quarter = translatePath(line, 0, 2.5) as PolygonPath;

  it('moves the start with the rest of the path as it interpolates', () => {
    expect(pathPoseDescriptor.lerp!(line, moved, 0.25)).toEqual(quarter);
    expect(pathPoseDescriptor.lerp!(line, moved, 0.75)).toEqual(translatePath(line, 0, 7.5));
    expect(pathPoseDescriptor.lerp!(moved, line, 1)).toEqual(line);
  });

  it('carries the start through its axes', () => {
    const axes = pathPoseDescriptor.axes!(line)!;
    expect(axes.count).toBe(6);
    expect(axes.from(axes.to(moved))).toEqual(moved);
    expect(axes.add!(line, [0, 2.5, 0, 2.5, 0, 0])).toEqual(quarter);
    const out = new Float64Array(axes.count);
    axes.write!(moved, out, 0);
    expect(Array.from(out)).toEqual(axes.to(moved));
  });
});

describe('pathPoseDescriptor.lerp between polygons', () => {
  const square = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);

  it('refuses two polygons whose commands differ', () => {
    const other = { ...square, commands: Uint8Array.from(square.commands, (c, i) => (i === 2 ? square.commands[0]! : c)) };
    expect(() => pathPoseDescriptor.lerp!(square, other, 0.5)).toThrow(/incompatible/);
  });

  it('lands on the end polygon\'s fields at t = 1', () => {
    const b = { ...square, fillRule: 'evenodd' as const };
    expect((pathPoseDescriptor.lerp!(square, b, 1) as PolygonPath).fillRule).toBe('evenodd');
    expect((pathPoseDescriptor.lerp!(square, b, 0) as PolygonPath).fillRule).toBe(square.fillRule);
  });
});
