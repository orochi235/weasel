/**
 * What the animator's move onto blits cost where it could: a spring handed to the compositor as it
 * starts, and a frame of rotation targets against plain ones with as many axes.
 *
 * The handoff rows run unchanged on a tree from before the move, for a before/after on one node.
 * The rotation rows need `TargetAxes.rotations`; on an older tree the option is ignored and both
 * rows time plain axes.
 */
import { act, renderHook } from '@testing-library/react';
import { createElementTarget, createTarget, type Animator, type TargetAxes } from '@weasel-js/animator';
import { useAnimator } from '@weasel-js/animator/react';
import { FakeAnimation } from '../../../packages/animator/src/engine/handoff/testing/fakeAnimate';
import { group } from './group';

const FRAME = 16;

function mount(): { animator: Animator; frame: () => void; timeline: { now: number; animations: FakeAnimation[] } } {
  let now = 0;
  const timeline = { now: 0, animations: [] as FakeAnimation[] };
  Object.defineProperty(document, 'timeline', { configurable: true, value: { get currentTime() { return timeline.now; } } });
  const due: ((t: number) => void)[] = [];
  const { result } = renderHook(() =>
    useAnimator({
      now: () => now,
      requestFrame: (cb: (t: number) => void) => { due.push(cb); return due.length; },
      cancelFrame: () => {},
    }),
  );
  const frame = (): void => act(() => {
    now += FRAME;
    timeline.now = now;
    for (const cb of due.splice(0)) cb(now);
  });
  return { animator: result.current, frame, timeline };
}

group('a spring handed to the compositor, started and canceled', (bench) => {
  const m = mount();
  const el = document.createElement('div');
  (el as unknown as { animate: unknown }).animate = (frames: Record<string, string | number>[], o: { duration: number }) =>
    new FakeAnimation(frames, o.duration, m.timeline);
  let held = { x: 0 };
  const target = createElementTarget({
    element: el,
    get: () => held,
    set: (v) => { held = v; },
    style: (v) => ({ transform: `translateX(${v.x}px)` }),
  });
  let to = 100;
  bench('start', () => {
    to = to === 100 ? 0 : 100;
    m.animator.spring({ target, to: { x: to }, velocity: { x: 300 }, compositor: 'require' }).cancel();
  });
});

const QUAT_AXES = 4;

function rotations(n: number, turn: boolean): { frame: () => void } {
  const m = mount();
  const out = new Float64Array(n * QUAT_AXES);
  const axes: TargetAxes<number[]> = {
    count: QUAT_AXES,
    to: (v) => v,
    from: (a) => Array.from(a),
    ...(turn ? { rotations: [0] } : {}),
  };
  const targets = Array.from({ length: n }, () => {
    let v = [0, 0, 0, 1];
    return createTarget<number[]>({ get: () => v, set: (x) => { v = x; }, axes });
  });
  const s = Math.SQRT1_2;
  for (let i = 0; i < n; i++) {
    m.animator.spring({ target: targets[i]!, to: i % 2 ? [s, 0, 0, s] : [0, s, 0, s], stiffness: 1, damping: 0.001 });
  }
  for (let f = 0; f < 5; f++) m.frame();
  return {
    frame: () => {
      m.frame();
      for (let i = 0; i < n; i++) targets[i]!.readInto(out, i * QUAT_AXES);
    },
  };
}

for (const n of [100, 1000]) {
  group(`${n} springing four-axis targets, a frame read`, (bench) => {
    const plain = rotations(n, false);
    const turned = rotations(n, true);
    bench('plain axes', () => plain.frame());
    bench('one rotation', () => turned.frame());
  });
}
