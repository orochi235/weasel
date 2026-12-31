import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { createScene } from '../core/scene/scene';
import { OUTPUT_GRID_KEY } from '../core/scene/poseWrites/outputGrid';
import type { SceneOptions } from '../core/scene/types';
import { effectivePose } from '../core/scene/posing/effectivePose';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import type { RectPose } from '../core/scene/types';
import { sceneToAdapter } from '../canvas/sceneAdapter/sceneAdapter';
import { useAnimator } from '@weasel-js/animator/react';
import { createHostedAnimator, type AnimationHandle, type Animator } from '@weasel-js/animator';
import { springPose, tweenPose, type PoseAnimationAdapter, type SpringPoseOptions, type TweenPoseOptions } from './poseHelpers';

const at = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });

function setup(options: Partial<SceneOptions<object, 'main', RectPose>> = {}) {
  const cbs: ((t: number) => void)[] = [];
  let clock = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
    now: () => clock,
  }));
  const animator: Animator = result.current;
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], ...options });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: at(0), data: {} });
  const adapter = sceneToAdapter(scene) as unknown as PoseAnimationAdapter<RectPose>;
  return {
    animator, scene, a,
    frame: (t: number) => {
      clock = t;
      act(() => { for (const cb of cbs.splice(0)) cb(t); });
    },
    shown: () => effectivePose(scene, scene.get(a)!),
    tween: (o: Partial<TweenPoseOptions<RectPose>>): AnimationHandle =>
      tweenPose(animator, adapter, { id: a, to: at(100), ms: 100, easing: linear, rewind: true, ...o }),
    spring: (o: Partial<SpringPoseOptions<RectPose>> = {}): AnimationHandle =>
      springPose(animator, adapter, { id: a, to: at(100), stiffness: 100, damping: 20, rewind: true, ...o }),
  };
}

describe('the path a rewinding tween goes back along', () => {
  it('is the one its lerp drew, not a new one from the turning point', () => {
    const { frame, scene, shown, tween } = setup();
    const arc: PoseDescriptor<RectPose> = {
      ...RECT_POSE_DESCRIPTOR,
      lerp: (p, q, t) => ({ ...p, x: p.x + (q.x - p.x) * t, y: 100 * Math.sin(Math.PI * t) }),
    };
    tween({ geometry: arc });
    frame(0);
    frame(30);
    const passed = shown();
    expect(passed.y).toBeGreaterThan(50);
    frame(70);
    scene.undo();
    frame(70);
    frame(110);
    expect(shown().x).toBeCloseTo(passed.x);
    expect(shown().y).toBeCloseTo(passed.y);
  });

  it('runs back to an explicit `from`, then rests on the undone pose', () => {
    const { frame, scene, shown, tween } = setup();
    tween({ from: at(0, 100), to: at(100, 100) });
    frame(0);
    frame(50);
    scene.undo();
    frame(50);
    frame(75);
    expect(shown()).toMatchObject({ x: expect.closeTo(25), y: expect.closeTo(100) });
    frame(100);
    frame(116);
    expect(shown()).toEqual(at(0));
  });

  it('is taken up again where it stood by a redo', () => {
    const { frame, scene, shown, tween } = setup();
    tween({ from: at(20) });
    frame(0);
    frame(50);
    scene.undo();
    frame(50);
    frame(75);
    scene.redo();
    frame(75);
    expect(shown().x).toBeCloseTo(40);
    frame(100);
    expect(shown().x).toBeCloseTo(60);
  });

  it('keeps an easing\'s opening plateau for as long as it had shown it', () => {
    const { animator, frame, scene, a, shown, tween } = setup();
    tween({ from: at(-20), ms: 400, easing: { steps: 4 } });
    frame(0);
    frame(50);
    scene.undo();
    frame(50);
    frame(80);
    expect(shown().x).toBeCloseTo(-20);
    frame(100);
    frame(116);
    expect(shown().x).toBe(0);
    expect(animator.isActive(`pose:${a}`)).toBe(false);
  });
});

describe('the pace of a rewinding move', () => {
  it('carries over an undo and a redo of a tween', () => {
    const { frame, scene, shown, tween } = setup();
    const handle = tween({});
    frame(0);
    handle.setTimeScale(0.5);
    frame(100);
    expect(shown().x).toBeCloseTo(50);
    scene.undo();
    frame(100);
    expect(handle.timeScale()).toBe(0.5);
    frame(120);
    expect(shown().x).toBeCloseTo(40);
    handle.setTimeScale(2);
    scene.redo();
    frame(120);
    frame(130);
    expect(handle.timeScale()).toBe(2);
    expect(shown().x).toBeCloseTo(60);
  });

  it('carries over an undo and a redo of a spring', () => {
    const { frame, scene, spring } = setup();
    const handle = spring();
    handle.setTimeScale(0.5);
    for (let t = 0; t <= 160; t += 16) frame(t);
    scene.undo();
    frame(176);
    expect(handle.timeScale()).toBe(0.5);
    handle.setTimeScale(0.25);
    scene.redo();
    frame(192);
    expect(handle.timeScale()).toBe(0.25);
  });

  it('goes the way the document says once turned, whichever way it was playing', () => {
    const { frame, scene, shown, tween } = setup();
    const handle = tween({});
    frame(0);
    frame(60);
    handle.setTimeScale(-1);
    frame(70);
    scene.undo();
    frame(70);
    expect(handle.timeScale()).toBe(1);
    frame(90);
    expect(shown().x).toBeCloseTo(30);
  });

  it('returns toward the undone pose under a reversed animator clock', () => {
    const { animator, frame, scene, shown, tween } = setup();
    const handle = tween({});
    frame(0);
    frame(60);
    animator.setTimeScale(-1);
    scene.undo();
    frame(60);
    expect(handle.timeScale()).toBe(-1);
    frame(80);
    expect(shown().x).toBeCloseTo(40);
  });

  it('returns toward the undone pose while a hosted clock runs backward', () => {
    const { a, scene, shown } = setup();
    let now = 0;
    const host = createHostedAnimator({ now: () => now, requestFrame: () => {} });
    const move = tweenPose(host.animator, sceneToAdapter(scene), { id: a, to: at(100), ms: 100, easing: linear, rewind: true });
    host.follow(now, 1);
    host.follow(now = 60, 1);
    scene.undo();
    host.follow(now, -1);
    expect(move.timeScale()).toBe(-1);
    host.follow(now = 40, -1);
    expect(shown().x).toBeCloseTo(40);
    host.dispose();
  });

  it.each(['tween', 'spring'] as const)('keeps a paused %s paused through undo', (kind) => {
    const rig = setup();
    const handle = kind === 'tween' ? rig.tween({}) : rig.spring();
    rig.frame(0);
    rig.frame(60);
    handle.pause();
    rig.animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
    const shown = rig.shown().x;
    rig.scene.undo();
    rig.frame(60);
    rig.frame(80);
    expect(handle.isPaused()).toBe(true);
    expect(rig.shown().x).toBeCloseTo(shown);
    handle.resume();
    rig.frame(110);
    rig.frame(126);
    expect(rig.shown().x).toBeLessThan(shown);
  });

  for (const kind of ['tween', 'spring'] as const) {
    it(`calls onDone for a ${kind} that arrives and not for one played back to its start`, () => {
      const run = (backward: boolean): number => {
        const s = setup();
        let done = 0;
        const handle = s[kind]({ onDone: () => { done += 1; } });
        for (let t = 0; t <= 64; t += 16) s.frame(t);
        if (backward) handle.setTimeScale(-1);
        for (let t = 80; t <= 6000; t += 16) s.frame(t);
        expect(s.animator.isActive(`pose:${s.a}`)).toBe(false);
        return done;
      };
      expect(run(false)).toBe(1);
      expect(run(true)).toBe(0);
    });
  }
});

describe('a rewinding move the scene rounds', () => {
  const rounding: Partial<SceneOptions<object, 'main', RectPose>> = {
    quantize: { stored: ({ pose }) => ({ pose: { ...pose, x: Math.round(pose.x / 10) * 10 } }) },
    doc: { [OUTPUT_GRID_KEY]: { pitch: 10, origin: { x: 0, y: 0 } } },
  };
  for (const kind of ['tween', 'spring'] as const) {
    it(`turns a ${kind} forward again when it is redone`, () => {
      const { animator, frame, scene, a, shown, ...s } = setup(rounding);
      let done = 0;
      s[kind]({ to: at(103), onDone: () => { done += 1; } });
      expect(scene.get(a)!.pose.x).toBe(100);
      for (let t = 0; t <= 64; t += 16) frame(t);
      scene.undo();
      frame(70);
      frame(80);
      scene.redo();
      frame(90);
      expect(shown().x).toBeLessThan(90);
      expect(animator.isActive(`pose:${a}`)).toBe(true);
      for (let t = 106; t <= 4000; t += 16) frame(t);
      expect(shown().x).toBe(100);
      expect(done).toBe(1);
    });
  }
});

describe('rewinding moves that overlap', () => {
  it.each([false, true])('follows history when moves exchange endpoints (jump: %s)', (jump) => {
    const { frame, scene, tween, shown } = setup();
    const start = scene.historyIndex();
    const first = tween({});
    const initialLeg = first.id;
    frame(0);
    frame(40);
    const second = tween({ to: at(0) });
    const secondLeg = second.id;
    frame(60);
    expect(first.id).toBe(initialLeg);
    if (jump) {
      scene.jumpToHistoryIndex(start);
      frame(60);
      expect(second.id).toBe(secondLeg);
    } else {
      scene.undo();
      frame(60);
      expect(second.id).not.toBe(secondLeg);
      expect(first.id).toBe(initialLeg);
      scene.undo();
      frame(60);
    }
    expect(first.id).not.toBe(initialLeg);
    frame(180);
    expect(shown().x).toBe(0);
  });

  it('rewinds when the committed endpoints differ only outside the mapped axes', () => {
    const { a, frame, scene, shown, tween } = setup();
    const left = { ...at(100), facing: 'left' };
    const right = { ...at(100), facing: 'right' };
    scene.setPose(a, left);
    tween({ from: at(0), to: right });
    frame(0);
    frame(50);
    scene.undo();
    frame(50);
    frame(75);
    expect(shown().x).toBeCloseTo(25);
    expect(scene.get(a)!.pose).toEqual(left);
  });

  it('turns only the one undone', () => {
    const { animator, frame, scene, a, shown, tween } = setup();
    const done: string[] = [];
    tween({ onDone: () => done.push('first') });
    frame(0);
    frame(40);
    tween({ to: at(200), onDone: () => done.push('second') });
    frame(40);
    frame(60);
    // 60 of the first's 100, and 20 of the second's 100.
    expect(shown().x).toBeCloseTo(80);
    scene.undo();
    frame(60);
    expect(shown().x).toBeCloseTo(80);
    frame(70);
    expect(shown().x).toBeCloseTo(80);
    scene.undo();
    frame(70);
    expect(shown().x).toBeCloseTo(80);
    frame(80);
    expect(shown().x).toBeCloseTo(60);
    frame(140);
    frame(156);
    expect(shown().x).toBe(0);
    expect(scene.get(a)!.pose.x).toBe(0);
    expect(animator.isActive()).toBe(false);
    expect(done).toEqual([]);
  });

  it('leaves a plain move under one undone to finish', () => {
    const { frame, scene, shown, tween } = setup();
    let done = 0;
    tween({ rewind: false, onDone: () => { done += 1; } });
    frame(0);
    frame(40);
    tween({ to: at(200) });
    frame(40);
    // Undone with none of its way behind it, so there is nothing to travel back.
    scene.undo();
    frame(40);
    frame(60);
    expect(shown().x).toBeCloseTo(60);
    frame(100);
    frame(116);
    expect(shown().x).toBe(100);
    expect(done).toBe(1);
  });

  it('are undone one at a time, however close together', () => {
    const { frame, scene, a, shown, spring } = setup({ coalesceWindowMs: 60_000 });
    const entries = scene.historyEntries().length;
    spring();
    for (let t = 0; t <= 96; t += 16) frame(t);
    spring({ to: at(200) });
    expect(scene.historyEntries().length).toBe(entries + 2);
    frame(112);
    const before = shown().x;
    scene.undo();
    expect(scene.get(a)!.pose.x).toBe(100);
    frame(128);
    expect(Math.abs(shown().x - before)).toBeLessThan(20);
  });

  it('merge into one undo without `rewind`, as nudges do', () => {
    const { scene, tween } = setup({ coalesceWindowMs: 60_000 });
    const entries = scene.historyEntries().length;
    tween({ rewind: false });
    tween({ rewind: false, to: at(200) });
    expect(scene.historyEntries().length).toBe(entries + 1);
  });
});
