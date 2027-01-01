import { describe, expect, it } from 'vitest';
import { axisIndexes } from './axisNames';
import { jointAxes, skeletonAxes } from './rig/skeletonAxes';
import { IDENTITY_JOINT, type SkeletonPose, type Skeleton } from './rig/types';
import { createHostedAnimator } from './createHostedAnimator';
import { createTarget, type TargetAxes } from './target';

const skeleton: Skeleton = {
  joints: ['hip', 'knee'].map((name) => ({ name, parent: null, bind: { ...IDENTITY_JOINT } })),
};

describe('target.axisIndexes', () => {
  it("answers a plain object's fields by name, wherever its axes put them", () => {
    const target = createTarget({ get: () => ({ y: 1, x: 2, alpha: 3 }), set: () => {} });
    expect(target.axes.names).toEqual(['alpha', 'x', 'y']);
    expect(target.axisIndexes(['y'])).toEqual([2]);
    expect(target.axisIndexes(['y', 'alpha'])).toEqual([2, 0]);
  });

  it('passes indexes through beside names', () => {
    const target = createTarget({ get: () => ({ x: 0, y: 0 }), set: () => {} });
    expect(target.axisIndexes([1, 'x'])).toEqual([1, 0]);
  });

  it('answers every axis under a path, and one axis by its full name', () => {
    const target = createTarget<SkeletonPose>({ get: () => ({}), set: () => {}, axes: skeletonAxes(skeleton) });
    expect(target.axisIndexes(['knee'])).toEqual([5, 6, 7, 8, 9]);
    expect(target.axisIndexes(['knee.rotation', 'hip.x'])).toEqual([7, 0]);
  });

  it('answers an axis named twice, by a path and its own name or by a joint listed twice, once', () => {
    const target = createTarget<SkeletonPose>({ get: () => ({}), set: () => {}, axes: skeletonAxes(skeleton) });
    expect(target.axisIndexes(['knee', 'knee.rotation'])).toEqual([5, 6, 7, 8, 9]);
    expect(target.axisIndexes([7, 'knee.rotation'])).toEqual([7]);
    expect(jointAxes(skeleton, ['knee', 'knee'])).toEqual([5, 6, 7, 8, 9]);
  });

  it('refuses a name no axis has, an index out of range, and a name on axes with none', () => {
    const point = createTarget({ get: () => ({ x: 0, y: 0 }), set: () => {} });
    // @ts-expect-error a point has no field `z`
    expect(() => point.axisIndexes(['z'])).toThrow(/`axes` names "z".*"x", "y"/);
    expect(() => point.axisIndexes([2])).toThrow(/names axis 2 of a target with 2/);
    const list = createTarget({ get: () => [0, 0], set: () => {} });
    // @ts-expect-error an array's axes have indexes only
    expect(() => list.axisIndexes(['x'])).toThrow(/`axes` names "x" on a target whose axes have no names/);
  });
});

describe('target.axisIndexes: names holding a dot', () => {
  const dotted: Skeleton = {
    joints: ['spine', 'spine.001', 'arm', 'arm.x'].map((name) => ({ name, parent: null, bind: { ...IDENTITY_JOINT } })),
  };

  it("answers a joint's own axes, not those of a joint whose name extends it by a dot", () => {
    const target = createTarget<SkeletonPose>({ get: () => ({}), set: () => {}, axes: skeletonAxes(dotted) });
    expect(target.axisIndexes(['spine'])).toEqual([0, 1, 2, 3, 4]);
    expect(target.axisIndexes(['spine.001'])).toEqual([5, 6, 7, 8, 9]);
    expect(target.axisIndexes(['spine.001.rotation'])).toEqual([7]);
    expect(jointAxes(dotted, ['spine'])).toEqual([0, 1, 2, 3, 4]);
  });

  it('refuses a name that is both one axis and the start of others', () => {
    const target = createTarget<SkeletonPose>({ get: () => ({}), set: () => {}, axes: skeletonAxes(dotted) });
    expect(() => target.axisIndexes(['arm.x'])).toThrow(/both an axis/);
  });

  it('refuses a name that is both one axis and the start of others where the axes give no paths', () => {
    const axes = { count: 2, names: ['arm', 'arm.rotation'] };
    expect(() => axisIndexes(axes, ['arm'])).toThrow(/both an axis/);
    expect(axisIndexes(axes, ['arm.rotation'])).toEqual([1]);
  });

  it("does not read a dot in a plain object's field as a path", () => {
    const target = createTarget({ get: () => ({ a: 1, 'a.b': 2 }), set: () => {} });
    expect(target.axisIndexes(['a'])).toEqual([0]);
    expect(target.axisIndexes(['a.b'])).toEqual([1]);
  });
});

describe('target.axisIndexes: names its type carries', () => {
  it("answers a plain object's numeric keys by the names Object.keys gives them", () => {
    const target = createTarget({ get: () => ({ 0: 10, 1: 20 }), set: () => {} });
    expect(target.axisIndexes(['1', '0'])).toEqual([1, 0]);
    // @ts-expect-error no axis is called '2'
    expect(() => target.axisIndexes(['2'])).toThrow(/names "2"/);
  });

  it('answers the names custom axes give a number, an array and an object', () => {
    let opacity = 0;
    const fade = createTarget({
      get: () => opacity, set: (v) => { opacity = v; },
      axes: { count: 1, names: ['opacity'], to: (v: number) => [v], from: (a) => a[0]! },
    });
    expect(fade.axisIndexes(['opacity'])).toEqual([0]);
    // @ts-expect-error the axis is called opacity
    expect(() => fade.axisIndexes(['alpha'])).toThrow();
    const point = createTarget<number[], 'x' | 'y'>({
      get: () => [0, 0], set: () => {},
      axes: { count: 2, names: ['x', 'y'], to: (v) => v.slice(), from: (a) => Array.from(a) },
    });
    expect(point.axisIndexes(['y'])).toEqual([1]);
    let pose = { a: 0, b: 0 };
    const joint = createTarget({
      get: () => pose, set: (v) => { pose = v; },
      axes: { count: 2, names: ['arm.x', 'arm.y'], to: (v: { a: number; b: number }) => [v.a, v.b], from: (n) => ({ a: n[0]!, b: n[1]! }) },
    });
    expect(joint.axisIndexes(['arm'])).toEqual([0, 1]);
    const { animator } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    animator.tween({ target: joint, to: { a: 2, b: 3 }, ms: 100 });
    animator.spring({ target: point, to: [1, 2] });
    animator.decay({ target: fade, velocity: 2 });
    expect(joint.committed()).toEqual({ a: 2, b: 3 });
    animator.cancelAll();
    // @ts-expect-error custom names replace the fields'
    expect(() => joint.axisIndexes(['a'])).toThrow();
  });

  it('uses explicit path steps when inferring accepted prefixes', () => {
    const target = createTarget({
      get: () => 0, set: () => {},
      axes: {
        count: 1, names: ['spine.001.rotation'], paths: [['spine.001', 'rotation']],
        to: (v: number) => [v], from: (a) => a[0]!,
      },
    });
    expect(target.axisIndexes(['spine.001'])).toEqual([0]);
    expect(target.axisIndexes(['spine.001.rotation'])).toEqual([0]);
    // @ts-expect-error a dot inside a path step does not start another path
    expect(() => target.axisIndexes(['spine'])).toThrow();
  });

  it('takes those names in a hold', () => {
    const { animator } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    const axes: TargetAxes<number[], 'x' | 'y'> = { count: 2, names: ['x', 'y'], to: (v) => v.slice(), from: (a) => Array.from(a) };
    let value = [0, 0];
    const target = createTarget({ get: () => value, set: (v) => { value = v; }, axes });
    const held = animator.hold({ target, value: [5, 5], axes: ['x'] });
    expect(target.read()).toEqual([5, 0]);
    held.cancel();
    // @ts-expect-error the target's axes are x and y
    expect(() => animator.hold({ target, value: [1, 1], axes: ['z'] })).toThrow();
  });
});
