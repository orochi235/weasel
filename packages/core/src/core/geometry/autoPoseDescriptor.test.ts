/**
 * Tests for `isPathLike` + `AUTO_POSE_DESCRIPTOR`. The dispatcher delegates
 * to `pathPoseDescriptor` for `Path` poses and `RECT_POSE_DESCRIPTOR` for
 * everything else; verify both branches fire and the type guard rejects
 * malformed input.
 */
import { describe, it, expect } from 'vitest';
import { isPathLike, AUTO_POSE_DESCRIPTOR } from './autoPoseDescriptor';
import { polygonFromPoints } from '@weasel-js/geom';
import { pathPoseDescriptor } from 'core/geometry/pathPoseDescriptor';
import {
  PATH_M,
  PATH_L,
  PATH_Z,
  type PolygonPath,
} from '@weasel-js/geom';

const polyTriangle: PolygonPath = {
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
  coords: new Float32Array([0, 0, 10, 0, 5, 10]),
  fillRule: 'nonzero',
};

describe('isPathLike', () => {
  it('matches polygon poses', () => {
    expect(isPathLike(polyTriangle)).toBe(true);
  });

  it('matches rect-kind poses (the Path RectPath variant)', () => {
    expect(isPathLike({ kind: 'rect', x: 0, y: 0, width: 1, height: 1 })).toBe(true);
  });

  it('rejects a pose of its own that borrows the polygon discriminator without the packed path', () => {
    const custom = { kind: 'polygon', x: 4, y: 6, width: 10, height: 10, vertices: [{ x: 4, y: 6 }] };
    expect(isPathLike(custom)).toBe(false);
    expect(AUTO_POSE_DESCRIPTOR.getBounds(custom)).toMatchObject({ x: 4, y: 6, width: 10, height: 10 });
  });

  it('rejects plain rect poses without a `kind` field', () => {
    expect(isPathLike({ x: 0, y: 0, width: 1, height: 1 })).toBe(false);
  });

  it('rejects null and primitives', () => {
    expect(isPathLike(null)).toBe(false);
    expect(isPathLike(undefined)).toBe(false);
    expect(isPathLike(42)).toBe(false);
    expect(isPathLike('rect')).toBe(false);
  });

  it('rejects objects with unknown kind', () => {
    expect(isPathLike({ kind: 'circle', x: 0, y: 0 })).toBe(false);
  });
});

describe('AUTO_POSE_DESCRIPTOR', () => {
  it('dispatches getBounds to path descriptor for path poses', () => {
    expect(AUTO_POSE_DESCRIPTOR.getBounds(polyTriangle)).toMatchObject({
      x: 0, y: 0, width: 10, height: 10,
    });
  });

  it('dispatches getBounds to rect descriptor for plain rect poses', () => {
    expect(AUTO_POSE_DESCRIPTOR.getBounds(
      { x: 4, y: 5, width: 10, height: 20 } as never,
    )).toEqual({ x: 4, y: 5, width: 10, height: 20 });
  });

  it('translate path pose returns a new path with shifted coords', () => {
    const next = AUTO_POSE_DESCRIPTOR.translate!(polyTriangle, 100, 200) as PolygonPath;
    expect(Array.from(next.coords)).toEqual([100, 200, 110, 200, 105, 210]);
    expect(next.kind).toBe('polygon');
  });

  it('translate plain rect pose updates x/y, leaves w/h', () => {
    const next = AUTO_POSE_DESCRIPTOR.translate!(
      { x: 4, y: 5, width: 10, height: 20 } as never,
      1, 2,
    ) as { x: number; y: number; width: number; height: number };
    expect(next).toEqual({ x: 5, y: 7, width: 10, height: 20 });
  });

  it('remapBounds path: source AABB → target AABB rescales path coords', () => {
    const remapped = AUTO_POSE_DESCRIPTOR.remapBounds(
      polyTriangle,
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 0, y: 0, width: 20, height: 10 },
    ) as PolygonPath;
    // x doubled, y unchanged.
    expect(Array.from(remapped.coords)).toEqual([0, 0, 20, 0, 10, 10]);
  });
});

describe('AUTO on a rect-tagged pose drawn in a frame of its own', () => {
  const turned = { kind: 'rect', x: 20, y: 45, width: 60, height: 10, rotation: Math.PI / 2 };
  const skewed = { kind: 'rect', x: 0, y: 0, width: 10, height: 10, transform: [1, 0, 0.5, 1] };

  it('keeps the frame and the kind through a move, a resize and a rotate', () => {
    for (const p of [turned, skewed]) {
      const { kind, ...frame } = p;
      expect(AUTO_POSE_DESCRIPTOR.translate!(p, 1, 2)).toEqual({ ...p, x: p.x + 1, y: p.y + 2 });
      const box = { x: p.x, y: p.y, width: p.width, height: p.height };
      expect(AUTO_POSE_DESCRIPTOR.remapBounds(p, box, { ...box, width: p.width * 2 })).toEqual({ ...p, width: p.width * 2 });
      expect(AUTO_POSE_DESCRIPTOR.withRotation!(p, 1)).toEqual({ kind, ...frame, rotation: 1 });
      expect(AUTO_POSE_DESCRIPTOR.supportsRotation!(p)).toBe(true);
    }
    expect(AUTO_POSE_DESCRIPTOR.getRotation!(turned)).toBe(Math.PI / 2);
  });

  it('interpolates the frame, from either end that has one', () => {
    const flat = { kind: 'rect', x: 20, y: 45, width: 60, height: 10 };
    expect(AUTO_POSE_DESCRIPTOR.lerp!(flat, turned, 0.5)).toEqual({ ...turned, rotation: Math.PI / 4 });
    expect(AUTO_POSE_DESCRIPTOR.lerp!(turned, flat, 0.5)).toEqual({ ...turned, rotation: Math.PI / 4 });
    const axes = AUTO_POSE_DESCRIPTOR.axes!(turned)!;
    expect(axes.from(axes.to(turned))).toEqual(turned);
  });
});

describe('AUTO fromBounds / withRotation', () => {
  const box = { x: 1, y: 2, width: 30, height: 40 };

  it('matches a path template with a rect Path', () => {
    const template = { kind: 'rect' as const, x: 0, y: 0, width: 1, height: 1 };
    expect(AUTO_POSE_DESCRIPTOR.fromBounds(box, template)).toEqual({ kind: 'rect', ...box });
  });

  it('matches a rect template with a plain rect', () => {
    expect(AUTO_POSE_DESCRIPTOR.fromBounds(box, { x: 0, y: 0, width: 1, height: 1, rotation: 2 }))
      .toEqual(box);
  });

  it('rotates rects and refuses paths', () => {
    expect(AUTO_POSE_DESCRIPTOR.withRotation!({ ...box }, 1)).toEqual({ ...box, rotation: 1 });
    const path = { kind: 'rect' as const, ...box };
    expect(AUTO_POSE_DESCRIPTOR.withRotation!(path, 1)).toBe(path);
  });

  it('lerps a rect pose and a Path pose, each through its own descriptor', () => {
    const lerp = AUTO_POSE_DESCRIPTOR.lerp!;
    expect(lerp({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 20, width: 30, height: 10 }, 0.5))
      .toEqual({ x: 5, y: 10, width: 20, height: 10 });
    expect(lerp({ kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, { kind: 'rect', x: 10, y: 0, width: 10, height: 30 }, 0.5))
      .toEqual({ kind: 'rect', x: 5, y: 0, width: 10, height: 20 });
  });

  it('uses stable axes for a rect Path with or without a frame', () => {
    const flat = { kind: 'rect', ...box };
    const axes = AUTO_POSE_DESCRIPTOR.axes!(flat)!;
    expect(axes.count).toBe(9);
    expect(axes.from(axes.to(flat))).toEqual(flat);
    const turned = { ...flat, rotation: Math.PI / 2 };
    const skewed = { ...flat, transform: [1, 0, 0.5, 1] };
    expect(axes.from(axes.to(turned))).toEqual(turned);
    expect(axes.from(axes.to(skewed))).toEqual(skewed);
    const zero = AUTO_POSE_DESCRIPTOR.withRotation!(turned, 0);
    expect(AUTO_POSE_DESCRIPTOR.supportsRotation!(zero)).toBe(true);
    const cleared = AUTO_POSE_DESCRIPTOR.withTransform!(skewed, [1, 0, 0, 1]);
    expect(AUTO_POSE_DESCRIPTOR.withRotation!(cleared, 1)).toEqual({ ...flat, rotation: 1 });
  });

  it('refuses to lerp a Path pose with a rect pose', () => {
    const polygon = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }]);
    expect(() => AUTO_POSE_DESCRIPTOR.lerp!(polygon, { ...box }, 0.5)).toThrow(/Path pose and a rect pose/);
    expect(() => AUTO_POSE_DESCRIPTOR.lerp!({ ...box }, polygon, 0.5)).toThrow(/Path pose and a rect pose/);
  });

  it('pathPoseDescriptor.fromBounds returns a rect Path', () => {
    expect(pathPoseDescriptor.fromBounds(box, { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }))
      .toEqual({ kind: 'rect', ...box });
  });
});
