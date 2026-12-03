import { quatFromAxisAngle, quatMultiply, type Quat } from '@weasel-js/geom/3d';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createTarget, type TargetAxes } from './target';
import { sampleTrack } from './timeline/sampleTrack';
import type { SampledTrack } from './timeline/types';
import { useAnimator } from './useAnimator';

/** [x, qx, qy, qz, qw]: a plain axis, then a rotation. */
const AXES: TargetAxes<number[]> = { count: 5, rotations: [1], to: (v) => v.slice(), from: (a) => Array.from(a) };
const about = (deg: number, x = 0, y = 0, z = 1): Quat => quatFromAxisAngle({ x, y, z }, (deg * Math.PI) / 180);
const pose = (x: number, q: Quat): number[] => [x, ...q];
const linear = (t: number) => t;

/** The rotation in `v`, signed so `w` is not negative: `q` and `−q` are one rotation. */
const turnOf = (v: readonly number[]): number[] => {
  const q = v.slice(1, 5);
  return q[3]! < 0 ? q.map((x) => -x) : q;
};
const unit = (v: readonly number[]) => expect(Math.hypot(...v.slice(1, 5))).toBeCloseTo(1, 9);
const sameTurn = (v: readonly number[], q: Quat) => turnOf(v).forEach((x, i) => expect(x).toBeCloseTo(turnOf([0, ...q])[i]!, 6));

function setup() {
  let now = 0;
  const frames: ((t: number) => void)[] = [];
  const { result } = renderHook(() => useAnimator({
    now: () => now,
    requestFrame: (cb) => { frames.push(cb); return frames.length; },
    cancelFrame: () => {},
  }));
  const step = (ms: number): void => {
    act(() => {
      now += ms;
      for (const cb of frames.splice(0)) cb(now);
    });
  };
  return { animator: result.current, step };
}

function box(start: number[]) {
  const b = {
    committed: start,
    shown: [] as number[][],
    target: undefined as unknown as ReturnType<typeof createTarget<number[]>>,
  };
  b.target = createTarget<number[]>({
    get: () => b.committed, set: (v) => { b.committed = v; }, show: (v) => { b.shown.push(v); }, axes: AXES,
  });
  return b;
}

describe('a target with a rotation', () => {
  it('tweens along the short arc, staying a unit quaternion', () => {
    const { animator, step } = setup();
    const b = box(pose(0, about(0)));
    act(() => { animator.tween({ target: b.target, to: pose(10, about(90)), ms: 100, easing: linear }); });
    step(50);
    const mid = b.target.read();
    expect(mid[0]).toBeCloseTo(5, 9);
    unit(mid);
    sameTurn(mid, about(45));
    step(60);
    sameTurn(b.target.read(), about(90));
  });

  it('springs to its destination, a unit quaternion all the way', () => {
    const { animator, step } = setup();
    const b = box(pose(0, about(0)));
    act(() => { animator.spring({ target: b.target, to: pose(0, about(120, 1, 0, 0)), stiffness: 200, damping: 20 }); });
    for (let i = 0; i < 20; i++) { step(16); unit(b.target.read()); }
    for (let i = 0; i < 200; i++) step(16);
    sameTurn(b.target.read(), about(120, 1, 0, 0));
  });

  it('composes two tweens started on it in start order', () => {
    const { animator, step } = setup();
    const b = box(pose(0, about(0)));
    act(() => { animator.tween({ target: b.target, to: pose(0, about(90)), ms: 100, easing: linear }); });
    act(() => { animator.tween({ target: b.target, to: pose(0, quatMultiply(about(90, 1, 0, 0), about(90))), ms: 100, easing: linear }); });
    step(50);
    unit(b.target.read());
    step(60);
    sameTurn(b.target.read(), quatMultiply(about(90, 1, 0, 0), about(90)));
  });

  it('reads the same through readInto as through read', () => {
    const { animator, step } = setup();
    const b = box(pose(1, about(10)));
    act(() => { animator.tween({ target: b.target, to: pose(3, about(80, 0, 1, 0)), ms: 100, easing: linear }); });
    step(30);
    const out = new Float64Array(5);
    b.target.readInto(out);
    Array.from(out).forEach((x, i) => expect(x).toBeCloseTo(b.target.read()[i]!, 9));
  });

  it('refuses a destination that is not a unit quaternion', () => {
    const { animator } = setup();
    const b = box(pose(0, about(0)));
    expect(() => animator.tween({ target: b.target, to: [0, 0, 0, 0, 2], ms: 100 })).toThrow(/not a unit quaternion/);
  });

  it('shows a hold at weight one half halfway along the arc', () => {
    const { animator, step } = setup();
    const b = box(pose(0, about(0)));
    act(() => { animator.hold({ target: b.target, value: pose(4, about(100)), weight: 0.5 }); });
    step(16);
    const v = b.target.read();
    expect(v[0]).toBeCloseTo(2, 9);
    sameTurn(v, about(50));
  });

  it('keeps what shows where it was when a hold releases with commit', () => {
    const { animator, step } = setup();
    const b = box(pose(0, about(0)));
    let h1!: { release: (o?: { commit?: boolean }) => void };
    act(() => {
      h1 = animator.hold({ target: b.target, value: pose(0, about(80)), weight: 0.5 });
      animator.hold({ target: b.target, value: pose(0, about(40, 1, 0, 0)), weight: 0.25 });
    });
    step(16);
    const before = b.target.read();
    act(() => { h1.release(); });
    step(16);
    const after = b.target.read();
    unit(after);
    turnOf(after).forEach((x, i) => expect(x).toBeCloseTo(turnOf(before)[i]!, 6));
  });

  it('refuses a hold that covers part of a rotation', () => {
    const { animator } = setup();
    const b = box(pose(0, about(0)));
    expect(() => animator.hold({ target: b.target, value: pose(0, about(10)), axes: [0, 1] })).toThrow(/part of the rotation/);
  });

  it('plays timeline keys along the arc between them, and q then -q as no motion', () => {
    let v = pose(0, about(0));
    const target = createTarget<number[]>({ get: () => v, set: (n) => { v = n; }, axes: AXES });
    const q = about(30);
    const t: SampledTrack<number[]> = {
      kind: 'sampled', target,
      keys: [{ t: 0, value: pose(0, about(0)) }, { t: 100, value: pose(2, about(90)) }, { t: 200, value: pose(2, about(90).map((x) => -x) as unknown as Quat) }],
    };
    const mid = sampleTrack(t, 50)!;
    unit(mid);
    sameTurn(mid, about(45));
    sameTurn(sampleTrack(t, 150)!, about(90));
    void q;
  });

  it('turns no axis a non-rotation target has', () => {
    expect(() => createTarget<number[]>({ get: () => [0, 0, 0], set: () => {}, axes: { ...AXES, count: 3 } })).toThrow(/does not fit/);
  });
});
