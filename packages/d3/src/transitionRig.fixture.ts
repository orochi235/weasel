import { renderHook, act } from '@testing-library/react';
import { vi } from 'vitest';
import { useScene } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import type { Animator } from '@weasel-js/animator';
import { d3Bind } from './bind';

export interface Datum {
  id: string;
  x: number;
  w?: number;
}
export interface Pose {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A scene and animator on a hand-stepped clock, with a binding of `Datum` to rect poses. */
export function createTransitionRig(poseDescriptor?: PoseDescriptor<Pose>) {
  let next = 1;
  const cbs = new Map<number, (t: number) => void>();
  let now = 0;
  const clock = {
    now: () => now,
    requestFrame: (cb: (t: number) => void): number => {
      const h = next++;
      cbs.set(h, cb);
      return h;
    },
    cancelFrame: (h: number): void => {
      cbs.delete(h);
    },
    advance(deltaMs: number) {
      now += deltaMs;
      const due = Array.from(cbs.entries());
      cbs.clear();
      for (const [, cb] of due) cb(now);
    },
  };
  const scene = renderHook(() =>
    useScene<Record<string, unknown>, 'graph', Pose>({ systemLayers: [{ id: 'graph' }], initial: [] }),
  ).result;
  const animator = renderHook(() => useAnimator(clock)).result;
  const binding = (data: Datum[]) =>
    d3Bind(scene.current, data, { key: (d) => d.id, animator: animator.current as Animator, poseDescriptor })
      .pose((d) => ({ x: d.x, y: 0, width: d.w ?? 10, height: 10 }));
  const bind = (data: Datum[]) => binding(data).join();
  const pose = (id: string) => scene.current.get(id as never)?.pose;
  const x = (id: string) => pose(id)?.x;
  /** Runs frames of `ms` each until `total` has passed. */
  const play = (total: number, ms = 50) => {
    act(() => clock.advance(0));
    for (let t = 0; t < total; t += ms) act(() => clock.advance(ms));
  };
  /** Advances `setTimeout` (faked by the caller) and then the frame clock by `ms`. */
  const tick = (ms: number) => act(() => {
    vi.advanceTimersByTime(ms);
    clock.advance(ms);
  });
  return { clock, scene, binding, bind, pose, x, play, tick, animator: () => animator.current as Animator };
}

/** Whether `p` has settled within a few microtasks. */
export async function settled(p: Promise<void>): Promise<boolean> {
  let done = false;
  void p.then(() => { done = true; });
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  return done;
}
