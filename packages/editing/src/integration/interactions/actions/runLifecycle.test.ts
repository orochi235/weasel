import { describe, it, expect, vi } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene, asNodeId } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/history';
import { moveGestureAdapter } from '../../../actions/move/gestureAdapter';
import {
  closeRun,
  commitRunOps,
  readRunLifecycle,
  reduceBehaviorEnd,
  runBehaviorCancel,
  runBehaviorSettled,
} from '@weasel-js/core';
import type { BehaviorEnd } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';

const refuse = (): never => { throw new Error('refused'); };

describe('reduceBehaviorEnd', () => {
  it('hands every onEnd the action\'s own end fields beside `answered`', () => {
    interface End extends BehaviorEnd { tag: string }
    const seen: End[] = [];
    const behaviors = [
      { onEnd: (_ctx: null, end: End) => { seen.push(end); return []; } },
      { onEnd: (_ctx: null, end: End) => { seen.push(end); } },
    ];
    reduceBehaviorEnd(behaviors, null, { tag: 'mine' });
    expect(seen).toEqual([{ tag: 'mine', answered: false }, { tag: 'mine', answered: true }]);
  });

  it('runs the behaviors after one that throws, telling them the commit is decided, then rethrows the first error', () => {
    const later = vi.fn((_ctx: string, _end: BehaviorEnd) => []);
    const behaviors = [
      { onEnd: refuse },
      { onEnd: later },
      { onEnd: () => { throw new Error('second'); } },
    ];
    expect(() => reduceBehaviorEnd(behaviors, 'ctx')).toThrow('refused');
    expect(later).toHaveBeenCalledWith('ctx', { answered: true });
  });
});

describe('commitRunOps — whether the commit landed', () => {
  type Pose = { x: number; y: number; width: number; height: number };
  const POSE: Pose = { x: 0, y: 0, width: 10, height: 10 };

  /** A loose leaf beside a container whose arrivals `arrive` decides. */
  function target(arrive: 'takes' | 'refuses', applyOps?: (ops: Op[], label: string) => void | boolean) {
    const scene = createScene<unknown, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'group', id: asNodeId('box'), layer: 'main', pose: POSE, data: null });
    scene.add({ kind: 'mark', id: asNodeId('loose'), layer: 'main', pose: POSE, data: null });
    scene.setArrivalHandler(() => (arrive === 'refuses' ? null : new Map()));
    return { scene, at: { scene: scene as never, applyOps, adapter: moveGestureAdapter(scene) } };
  }
  const into = (): Op[] => [ops.reparent({ id: 'loose', fromParentId: null, toParentId: 'box' })];
  const recorded = () => readRunLifecycle({}, 'Test');
  const transient = () => readRunLifecycle({ transient: true }, 'Test');

  it('is true for a batch that lands, recorded or transient, and for an empty one', () => {
    expect(commitRunOps(target('takes').at, recorded(), into())).toBe(true);
    expect(commitRunOps(target('takes').at, transient(), into())).toBe(true);
    expect(commitRunOps(target('takes').at, recorded(), [])).toBe(true);
  });

  it('is false for a refused arrival the scene reverted and swallowed', () => {
    const { scene, at } = target('refuses');
    expect(commitRunOps(at, recorded(), into())).toBe(false);
    expect(scene.get(asNodeId('loose'))!.parent).toBeNull();
  });

  it('is false, and does not throw, for a refused arrival on the transient route', () => {
    const { scene, at } = target('refuses');
    expect(commitRunOps(at, transient(), into())).toBe(false);
    expect(scene.get(asNodeId('loose'))!.parent).toBeNull();
  });

  it('lets any other error out of the transient route', () => {
    const { at } = target('takes');
    const boom = [{ ...into()[0], apply: refuse }] as Op[];
    expect(() => commitRunOps(at, transient(), boom)).toThrow('refused');
  });

  it('runs no follower on an empty batch, as finishTransformOps does', () => {
    const finish = vi.fn((all: Op[]) => [...all, ...into()]);
    const { scene, at } = target('takes');
    const before = scene.historyIndex();
    expect(commitRunOps({ ...at, finish }, recorded(), [])).toBe(true);
    expect(finish).not.toHaveBeenCalled();
    expect(scene.historyIndex()).toBe(before);
  });

  it('takes a consumer applyOps at its word', () => {
    const applyOps = vi.fn();
    expect(commitRunOps(target('refuses', applyOps).at, recorded(), into())).toBe(true);
    expect(applyOps).toHaveBeenCalledTimes(1);
  });

  it('is false where a consumer applyOps answers false, as one delegating to a refusing scene does', () => {
    const t = target('refuses');
    const applyOps = (o: Op[], label: string) => t.scene.applyBatch(o, label, t.at.adapter);
    expect(commitRunOps({ ...t.at, applyOps }, recorded(), into())).toBe(false);
    expect(t.scene.get(asNodeId('loose'))!.parent).toBeNull();
  });
});

describe('runBehaviorSettled', () => {
  it('runs the behaviors after one that throws, then rethrows the first error', () => {
    const later = vi.fn();
    const behaviors = [
      { onSettled: refuse },
      { onSettled: later },
      { onSettled: () => { throw new Error('second'); } },
    ];
    expect(() => runBehaviorSettled(behaviors, 'ctx', true)).toThrow('refused');
    expect(later).toHaveBeenCalledWith('ctx', true);
  });
});

describe('runBehaviorCancel', () => {
  it('runs the behaviors after one that throws, then rethrows the first error', () => {
    const later = vi.fn();
    const behaviors = [
      { onCancel: refuse },
      { onCancel: later },
      { onCancel: () => { throw new Error('second'); } },
    ];
    expect(() => runBehaviorCancel(behaviors, 'ctx')).toThrow('refused');
    expect(later).toHaveBeenCalledWith('ctx');
  });
});

describe('closeRun', () => {
  function closing(onSettled: (ctx: string, committed: boolean) => void, onRunEnd: (committed: boolean) => void) {
    const scene = createScene<object, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const lifecycle = readRunLifecycle({ onRunEnd }, 'Test');
    lifecycle.start([]);
    return {
      hold: scene.overrides.hold(),
      previews: new Map(),
      behaviors: [{ onSettled }],
      ctx: 'ctx',
      lifecycle,
    };
  }

  it('still fires onRunEnd when a behavior\'s onSettled throws', () => {
    const onRunEnd = vi.fn();
    expect(() => closeRun(closing(refuse, onRunEnd), false)).toThrow('refused');
    expect(onRunEnd).toHaveBeenCalledWith(false);
  });

  it('still clears the previews, settles the behaviors, and fires onRunEnd when the hold\'s drop throws', () => {
    const onRunEnd = vi.fn();
    const onSettled = vi.fn();
    const gesture = { ...closing(onSettled, onRunEnd), hold: { drop: refuse } as never };
    gesture.previews.set('a', {});
    expect(() => closeRun(gesture, true)).toThrow('refused');
    expect(gesture.previews.size).toBe(0);
    expect(onSettled).toHaveBeenCalledWith('ctx', true);
    expect(onRunEnd).toHaveBeenCalledWith(true);
  });
});
