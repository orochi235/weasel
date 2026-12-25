/**
 * A flick carries on what the drag carried, along the direction it was thrown: a node in a turned
 * frame, an envelope's members, and not a selected child its selected frame already moves.
 */
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { createScene, unionOfChildren, RIGID_POSE_COMPOSITION, type MoveBehavior } from '@weasel-js/core/engine';
import type { NodeId, RectPose } from '@weasel-js/core';
import { momentum, type MomentumOptions } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import { moveAction } from './action';

const box = (x: number, y: number, w = 10, h = 10, more: Partial<RectPose> = {}): RectPose => ({ x, y, width: w, height: h, ...more });

function makeClock() {
  let now = 0;
  const cbs = new Map<number, (t: number) => void>();
  let h = 1;
  return {
    now: () => now,
    requestFrame: (cb: (t: number) => void) => { const id = h++; cbs.set(id, cb); return id; },
    cancelFrame: (id: number) => cbs.delete(id),
    advance: (dt: number) => { now += dt; const due = [...cbs.values()]; cbs.clear(); for (const cb of due) cb(now); },
  };
}

type Path = 'targets' | 'write';

/** `momentum`, over pose targets or, with them taken off the adapter it ends with, the write coast. */
function behavior(path: Path, opts: MomentumOptions): MoveBehavior<unknown> {
  const beh = momentum<RectPose>(opts) as unknown as MoveBehavior<unknown>;
  if (path === 'targets') return beh;
  return { ...beh, onEnd: (ctx, end) => beh.onEnd?.({ ...ctx, adapter: { ...ctx.adapter, poseTarget: undefined } }, end) };
}

function setup(path: Path, opts: Partial<MomentumOptions> = {}) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
  const add = (kind: 'mark' | 'group', pose: RectPose, parent?: NodeId, more: object = {}): NodeId =>
    scene.add({ kind, layer: 'main', data: {}, pose, ...(parent ? { parent } : {}), ...more });
  const clock = makeClock();
  const { result } = renderHook(() => useAnimator(clock));
  const animator = result.current;
  /** Drag `operands` 20 world units right in 16ms and let go, then let the coast run out. */
  const flick = (operands: NodeId[]) => {
    const opts2: BindingOptions = { behaviors: [behavior(path, { animator, threshold: 0, now: clock.now, friction: 0.5, ...opts })] };
    const frame = (x: number): InvocationCtx => ({
      world: { x, y: 0 },
      screen: { x, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => operands }, scene },
      drag: { start: { x: 0, y: 0 }, current: { x, y: 0 }, delta: { x, y: 0 }, screenDelta: { x, y: 0 } },
    }) as unknown as InvocationCtx;
    const inv = moveAction.invoker;
    if (!inv || inv.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = inv.start(frame(0), opts2);
    clock.advance(16);
    handle.onMove?.(frame(20));
    handle.onEnd?.(frame(20), 'commit');
    for (let i = 0; i < 4000 && animator.isActive(); i++) clock.advance(16);
    clock.advance(16);
  };
  const stored = (id: NodeId) => scene.get(id)!.pose;
  return { scene, add, flick, stored };
}

describe('momentum through the move action', () => {
  for (const path of ['targets', 'write'] as const) {
    it(`coasts a node in a frame turned a quarter along the way it was thrown (${path})`, () => {
      const { add, flick, stored } = setup(path);
      const group = add('group', box(0, 0, 400, 400, { rotation: Math.PI / 2 }));
      const child = add('mark', box(10, 10), group);
      flick([child]);
      // World +x is the turned frame's -y, so the child coasts down its own y and keeps its x.
      expect(stored(child).x).toBeCloseTo(10, 6);
      expect(stored(child).y).toBeLessThan(-10 - 1);
    });

    it(`carries an envelope's members with it (${path})`, () => {
      const { add, flick, stored } = setup(path);
      const envelope = add('group', box(0, 0, 1, 1), undefined, { dependsOn: 'children', derivePose: unionOfChildren });
      const a = add('mark', box(0, 0), envelope);
      const b = add('mark', box(50, 0), envelope);
      flick([envelope]);
      expect(stored(a).x).toBeGreaterThan(21);
      expect(stored(b).x - stored(a).x).toBeCloseTo(50, 6);
    });

    it(`moves a selected child of a selected frame once, with the frame (${path})`, () => {
      const { add, flick, stored } = setup(path);
      const frame = add('group', box(0, 0, 100, 100));
      const child = add('mark', box(10, 10), frame);
      flick([frame, child]);
      expect(stored(frame).x).toBeGreaterThan(21);
      expect(stored(child)).toEqual(box(10, 10));
    });

    it(`stops a node in a turned frame where its world corner meets the bounds (${path})`, () => {
      const { add, flick, stored } = setup(path, { bounds: { x: 0, y: 0, width: 450, height: 1000 } });
      const group = add('group', box(0, 0, 400, 400, { rotation: Math.PI / 2 }));
      // Turned about (200, 200), the child's world box is at (380, 10): the drag leaves it at (400, 10).
      const child = add('mark', box(10, 10), group);
      flick([child]);
      // At rest its world corner is on x = 450, so its stored box is 50 further down its own -y.
      expect(stored(child).x).toBeCloseTo(10, 6);
      expect(stored(child).y).toBeCloseTo(-60, 6);
    });
  }
});
