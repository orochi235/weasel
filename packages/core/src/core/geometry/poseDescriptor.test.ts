/**
 * Every descriptor that can *write* a rotation has to be able to read one
 * back. A descriptor missing `getRotation` reports 0 for a pose it just
 * rotated, and the halves of the kit that read rotation through the descriptor
 * — `useResize`, diagram's port placement — then disagree with the half that
 * duck-types `pose.rotation` to paint it.
 */

import { describe, it, expect } from 'vitest';
import { createTarget } from '@weasel-js/animator';
import { polygonFromPoints } from '@weasel-js/geom';
import { viewAxes } from '../viewport/useViewAnimation';
import { pathPoseDescriptor } from './pathPoseDescriptor';
import { RECT_POSE_DESCRIPTOR, framedBounds, remapRotatedLeaf, visualBoundsViaDescriptor, type PoseDescriptor } from './poseDescriptor';

const DESCRIPTORS: Array<[string, PoseDescriptor<never>]> = [
  ['RECT_POSE_DESCRIPTOR', RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<never>],
];

describe.each(DESCRIPTORS)('%s', (_name, descriptor) => {
  it('lerps the rotation the short way round, as its axes do', () => {
    const lerp = descriptor.lerp as unknown as (a: object, b: object, t: number) => { rotation?: number };
    const a = { x: 0, y: 0, width: 10, height: 10, rotation: 0.2 };
    expect(lerp(a, { ...a, rotation: 0.6 }, 0.5).rotation).toBeCloseTo(0.4);
    expect(lerp(a, { ...a, rotation: 2 * Math.PI - 0.2 }, 0.5).rotation).toBeCloseTo(0);
  });

  it('lands on the end pose itself at t = 1', () => {
    const lerp = descriptor.lerp as unknown as (a: object, b: object, t: number) => object;
    const b = { x: 0.1, y: 0.3, width: 0.2, height: 100.3, rotation: 0.1 };
    expect(lerp({ x: 0.7, y: 100.1, width: 3, height: -0.1, rotation: 0.3 }, b, 1)).toEqual(b);
  });

  it('lerps the transform, landing on the end pose\'s at t = 1', () => {
    const lerp = descriptor.lerp as unknown as (a: object, b: object, t: number) => { transform?: number[] };
    const box = { x: 0, y: 0, width: 10, height: 10, rotation: 0 };
    const skewed = { ...box, transform: [1, 0.5, 0, 1] };
    expect(lerp(skewed, box, 1)).toEqual(box);
    expect(lerp(box, skewed, 1)).toEqual(skewed);
    expect(lerp(box, skewed, 0.5).transform).toEqual([1, 0.25, 0, 1]);
    expect(lerp(skewed, box, 0)).toEqual(skewed);
  });

  it('reads back the rotation it writes', () => {
    expect(descriptor.withRotation).toBeDefined();
    expect(descriptor.getRotation).toBeDefined();
    const pose = { x: 0, y: 0, width: 10, height: 10, rotation: 0 } as never;
    const rotated = descriptor.withRotation!(pose, Math.PI / 4);
    expect(descriptor.getRotation!(rotated)).toBeCloseTo(Math.PI / 4);
  });
});

describe('RECT_POSE_DESCRIPTOR', () => {
  it('reports 0 for a pose that carries no rotation field', () => {
    expect(RECT_POSE_DESCRIPTOR.getRotation!({ x: 0, y: 0, width: 1, height: 1 })).toBe(0);
  });
});

describe('axis names', () => {
  it('names a rect pose\'s axes by its fields', () => {
    const axes = RECT_POSE_DESCRIPTOR.axes!({ x: 0, y: 0, width: 1, height: 1 })!;
    expect(axes.names).toEqual(['x', 'y', 'width', 'height', 'rotation', 'transform', 'transform', 'transform', 'transform']);
  });

  it('carries a rect pose\'s transform through its axes, as lerp does', () => {
    const from = { x: 0, y: 0, width: 10, height: 10 };
    const to = { x: 0, y: 0, width: 10, height: 10, transform: [1, 0, 0.5, 1] as const };
    const axes = RECT_POSE_DESCRIPTOR.axes!(to)!;
    const a = axes.to(from).map((n, i) => (n + axes.to(to)[i]!) / 2);
    expect(axes.from(a)).toEqual(RECT_POSE_DESCRIPTOR.lerp!(from, to, 0.5));
    expect(axes.from(axes.to(from))).not.toHaveProperty('transform');
    expect(axes.add!(from, [0, 0, 0, 0, 0, 0, 0, 0.5, 0]).transform).toEqual([1, 0, 0.5, 1]);
    const out: number[] = [];
    axes.write!(to, out, 0);
    expect(out).toEqual(axes.to(to));
  });

  it('names a rect path pose\'s axes by its fields, and leaves a polygon\'s to indexes', () => {
    const rect = pathPoseDescriptor.axes!({ kind: 'rect', x: 0, y: 0, width: 1, height: 1 })!;
    expect(rect.names).toEqual(['x', 'y', 'width', 'height']);
    const polygon = pathPoseDescriptor.axes!(polygonFromPoints([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]))!;
    expect(polygon.names).toBeUndefined();
  });

  it('resolves a named axis on a target built from the view\'s axes', () => {
    let view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const target = createTarget({ axes: viewAxes, get: () => view, set: (v) => { view = v; } });
    expect(target.axisIndexes(['y', 'scale'])).toEqual([1, 2, 3]);
  });
});

describe('framedBounds', () => {
  const box = { x: 0, y: 0, width: 10, height: 20, rotation: Math.PI / 2 };
  const unturned: PoseDescriptor<typeof box> = { ...RECT_POSE_DESCRIPTOR, getRotation: () => 0 } as never;

  it('answers the descriptor\'s rotation over one its bounds carry', () => {
    expect(framedBounds(box, unturned)).not.toHaveProperty('rotation');
    expect(visualBoundsViaDescriptor(box, unturned)).toEqual({ x: 0, y: 0, width: 10, height: 20 });
    const sheared = { ...box, transform: [1, 0, 0.5, 1] as const };
    expect(framedBounds(sheared, unturned as never)).not.toHaveProperty('rotation');
    const turned = { ...RECT_POSE_DESCRIPTOR, getRotation: () => 1 } as never;
    expect(framedBounds(box, turned).rotation).toBe(1);
  });

  it('collapses a sheared leaf onto a group resized to zero width', () => {
    const leaf = { x: 10, y: 0, width: 10, height: 20, rotation: 0, transform: [1, 0, 1, 2] as const };
    const out = remapRotatedLeaf(leaf, { x: 0, y: 0, width: 40, height: 40 }, { x: 0, y: 0, width: 0, height: 40 });
    expect(out.width).toBe(0);
    expect(out.transform).toEqual([1, 0, 0, 2]);
  });
});
