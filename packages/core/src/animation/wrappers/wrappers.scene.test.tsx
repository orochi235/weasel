import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { createScene } from '../../core/scene/scene';
import { effectivePose } from '../../core/scene/posing/effectivePose';
import { asNodeId, type RectPose } from '../../core/scene/types';
import { sceneToAdapter } from '../../canvas/sceneAdapter/sceneAdapter';
import { useAnimator } from '@weasel-js/animator/react';
import { animateLifecycle } from './animateLifecycle';
import { animateOnSetPose } from './animateOnSetPose';
import type { Animator } from '@weasel-js/animator';
import { createHistory } from '../../core/ops/createHistory';
import { createDeleteOp } from '../../core/ops/delete';

function setup() {
  const cbs: ((t: number) => void)[] = [];
  let clock = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
    now: () => clock,
  }));
  const frame = (t: number) => {
    clock = t;
    act(() => { for (const cb of cbs.splice(0)) cb(t); });
  };
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  const shown = (id: string = a) => effectivePose(scene, scene.get(asNodeId(id))!);
  const adapter = sceneToAdapter(scene);
  return { animator: (): Animator => result.current, frame, scene, a, adapter, shown };
}

const at = (x: number, size = 10): RectPose => ({ x, y: 0, width: size, height: size });

describe('animateOnSetPose over a scene', () => {
  it('writes the pose at once and glides the node to it', () => {
    const { animator, frame, scene, a, adapter, shown } = setup();
    const wrapped = animateOnSetPose(adapter, animator(), { ms: 100, easing: linear });
    act(() => { wrapped.setPose(a, at(100)); });
    expect(scene.get(a)!.pose.x).toBe(100);
    expect(shown().x).toBeCloseTo(0);
    frame(0);
    frame(50);
    expect(shown().x).toBeCloseTo(50);
  });

  it('bends a glide toward a second write instead of ending it', () => {
    const { animator, frame, scene, a, adapter, shown } = setup();
    const wrapped = animateOnSetPose(adapter, animator(), { ms: 100, easing: linear });
    act(() => { wrapped.setPose(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { wrapped.setPose(a, at(0)); });
    expect(scene.get(a)!.pose.x).toBe(0);
    expect(shown().x).toBeCloseTo(50);
    frame(75);
    expect(shown().x).toBeCloseTo(0 + 25 + 75 - 50);
    frame(150);
    expect(shown().x).toBe(0);
  });

  it('springs a second write from the velocity of the first', () => {
    const { animator, frame, a, adapter, shown } = setup();
    const wrapped = animateOnSetPose(adapter, animator(), { spring: { stiffness: 1, damping: 1, mass: 1 } });
    act(() => { wrapped.setPose(a, at(1000)); });
    frame(0);
    for (let t = 16; t <= 480; t += 16) frame(t);
    const before = shown().x;
    frame(496);
    const speed = shown().x - before;
    act(() => { wrapped.setPose(a, at(shown().x)); });
    frame(512);
    expect(shown().x - before - speed).toBeGreaterThan(speed * 0.8);
  });
});

describe('animateLifecycle over a scene', () => {
  const node = (id: string, pose: RectPose) =>
    ({ id: asNodeId(id), kind: 'mark' as const, layer: 'main' as const, pose, data: {}, parent: null });

  it('enters from the start pose without ever writing it to the document', () => {
    const { animator, frame, scene, adapter, shown } = setup();
    const wrapped = animateLifecycle(adapter, animator(), {
      enterFrom: (p) => ({ ...p, width: 0, height: 0 }), ms: 100, easing: linear,
    });
    act(() => { wrapped.insertNode(node('n', at(5, 20))); });
    expect(scene.get(asNodeId('n'))!.pose.width).toBe(20);
    expect(shown('n').width).toBeCloseTo(0);
    frame(0);
    frame(50);
    expect(shown('n').width).toBeCloseTo(10);
    frame(100);
    expect(shown('n').width).toBe(20);
    act(() => { scene.undo(); });
    expect(scene.get(asNodeId('n'))).toBeUndefined();
  });

  it('shrinks a node out, removes it, and restores it whole on undo', () => {
    const { animator, frame, scene, a, adapter, shown } = setup();
    const wrapped = animateLifecycle(adapter, animator(), {
      exitTo: (p) => ({ ...p, width: 0, height: 0 }), ms: 100, easing: linear,
    });
    act(() => { wrapped.removeNode(a); });
    frame(0);
    frame(50);
    expect(shown().width).toBeCloseTo(5);
    frame(100);
    expect(scene.get(a)).toBeUndefined();
    expect(scene.overrides.has(a)).toBe(false);
    act(() => { scene.undo(); });
    expect(scene.get(a)!.pose.width).toBe(10);
  });

  const EXIT = { exitTo: (p: RectPose) => ({ ...p, x: p.x - 20, width: 0 }), ms: 100, easing: linear };

  it('keeps the document at the pose the node has while it is shown leaving', () => {
    const { animator, frame, scene, a, adapter, shown } = setup();
    const wrapped = animateLifecycle(adapter, animator(), EXIT);
    act(() => { wrapped.removeNode(a); });
    frame(0);
    frame(50);
    expect(shown()).toEqual({ ...at(-10), width: 5 });
    expect(scene.get(a)!.pose).toEqual(at(0));
    expect(JSON.stringify(scene.toJSON().nodes)).toContain('"width":10');
  });

  it('leaves from where the node is shown and ends at the exit pose, however long a glide had left', () => {
    const { animator, frame, scene, a, adapter, shown } = setup();
    const gliding = animateOnSetPose(adapter, animator(), { ms: 1000, easing: linear });
    const wrapped = animateLifecycle(gliding, animator(), EXIT);
    act(() => { wrapped.setPose(a, at(100)); });
    frame(0);
    frame(500);
    act(() => { wrapped.removeNode(a); });
    expect(shown().x).toBeCloseTo(50);
    frame(550);
    expect(shown().x).toBeCloseTo((50 + 80) / 2);
    frame(599.999);
    expect(shown().x).toBeCloseTo(80, 2);
    frame(600);
    expect(scene.get(a)).toBeUndefined();
    act(() => { scene.undo(); });
    expect(scene.get(a)!.pose).toEqual(at(100));
  });

  it('restores the pose the node has on undo when its exit is canceled', () => {
    for (const how of ['key', 'all'] as const) {
      const { animator, frame, scene, a, adapter } = setup();
      const wrapped = animateLifecycle(adapter, animator(), EXIT);
      act(() => { wrapped.removeNode(a); });
      expect(animator().isActive(`pose:${a}`)).toBe(true);
      frame(0);
      frame(50);
      act(() => { if (how === 'key') animator().cancelKey(`pose:${a}`); else animator().cancelAll(); });
      expect(scene.get(a)).toBeUndefined();
      expect(animator().isActive()).toBe(false);
      act(() => { scene.undo(); });
      expect(scene.get(a)!.pose).toEqual(at(0));
    }
  });

  it('ends the exit of a node deleted some other way, leaving one put back under its id alone', () => {
    for (const how of ['undone', 'replaced in one batch', 'gone'] as const) {
      const { animator, frame, scene, a, adapter, shown } = setup();
      const wrapped = animateLifecycle(adapter, animator(), EXIT);
      act(() => { wrapped.removeNode(a); });
      frame(0);
      frame(50);
      act(() => {
        if (how === 'replaced in one batch') {
          scene.batch('replace', () => { scene.remove(a); scene.add({ ...node(a, at(7)), parent: undefined }); });
        } else {
          scene.remove(a);
          if (how === 'undone') scene.undo();
        }
      });
      frame(60);
      expect(animator().isActive()).toBe(false);
      frame(100);
      frame(200);
      if (how === 'gone') {
        expect(scene.get(a)).toBeUndefined();
        continue;
      }
      const stands = how === 'undone' ? at(0) : at(7);
      expect([scene.get(a)!.pose, shown()]).toEqual([stands, stands]);
      act(() => { wrapped.removeNode(a); });
      frame(200);
      frame(400);
      expect(scene.get(a)).toBeUndefined();
    }
  });

  it('leaves a node its exit\'s start listener inserts in its place alone', () => {
    const { animator, frame, scene, a, adapter, shown } = setup();
    const wrapped = animateLifecycle(adapter, animator(), EXIT);
    let put = false;
    animator().watch((e) => {
      if (e.type !== 'start' || put) return;
      put = true;
      wrapped.insertNode(node(a, at(7)));
    });
    act(() => { wrapped.removeNode(a); });
    for (const t of [0, 50, 100, 150]) {
      frame(t);
      expect([scene.get(a)!.pose, shown()]).toEqual([at(7), at(7)]);
    }
  });
});

describe('animateLifecycle under a direct op history, undone mid-exit', () => {
  const EXIT = { exitTo: (p: RectPose) => ({ ...p, width: 0 }), ms: 100, easing: linear };
  const add = (scene: ReturnType<typeof setup>['scene'], id: string, extra: object = {}) =>
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', pose: at(1), data: {}, ...extra });

  function undoMidExit(build: (scene: ReturnType<typeof setup>['scene']) => { target: string; all: string[] }) {
    const { animator, frame, scene, adapter } = setup();
    const { target, all } = build(scene);
    const order = () => scene.roots.slice();
    const before = order();
    const wrapped = animateLifecycle(adapter, animator(), EXIT);
    const history = createHistory(wrapped);
    act(() => { history.apply(createDeleteOp({ node: scene.get(asNodeId(target))! })); });
    frame(0);
    frame(50);
    act(() => { history.undo(); });
    frame(100);
    frame(300);
    for (const id of all) expect(scene.get(asNodeId(id))).toBeDefined();
    expect(order()).toEqual(before);
    expect(animator().isActive()).toBe(false);
  }

  it('keeps a single node', () => {
    undoMidExit((scene) => {
      add(scene, 'n');
      return { target: 'n', all: ['n'] };
    });
  });

  it('keeps a group and its children', () => {
    undoMidExit((scene) => {
      add(scene, 'g', { kind: 'group' });
      add(scene, 'c1', { parent: asNodeId('g') });
      add(scene, 'c2', { parent: asNodeId('g') });
      return { target: 'g', all: ['g', 'c1', 'c2'] };
    });
  });

  it('keeps a node and a dependent at a lower sibling index, which goes back first', () => {
    undoMidExit((scene) => {
      add(scene, 'd', { dependsOn: [asNodeId('s')] });
      add(scene, 's');
      return { target: 's', all: ['d', 's'] };
    });
  });
});
