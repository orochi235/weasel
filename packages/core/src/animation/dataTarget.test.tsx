import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { createScene } from '../core/scene/scene';
import { nodeAsShown } from '../core/scene/nodeState/nodeAsShown';
import type { RectPose } from '../core/scene/types';
import { useAnimator } from '@weasel-js/animator/react';
import type { Animator } from '@weasel-js/animator';
import { heldDataTargets, sceneDataTarget, type DataLens } from './dataTarget';

type Data = { opacity: number; color: [number, number, number]; label: string };

const field = <K extends 'opacity' | 'color'>(key: K): DataLens<Data, Data[K]> => ({
  key, get: (d) => d[key], with: (d, v) => ({ ...d, [key]: v }),
});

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
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { opacity: 1, color: [0, 0, 0], label: 'a' } });
  const shown = () => nodeAsShown(scene.overrides, scene.get(a)!).data;
  return { animator: (): Animator => result.current, frame, scene, a, shown };
}

describe('sceneDataTarget', () => {
  it('commits the destination to the stored data and shows the travel through the overrides', () => {
    const { animator, frame, scene, a, shown } = setup();
    const target = sceneDataTarget(scene, a, field('opacity'))!;
    act(() => { animator().tween({ target, to: 0, ms: 100, easing: linear }); });
    expect(scene.get(a)!.data.opacity).toBe(0);
    frame(0);
    frame(50);
    expect(shown().opacity).toBeCloseTo(0.5);
    expect(shown().label).toBe('a');
    frame(100);
    expect(scene.overrides.has(a)).toBe(false);
    expect(shown().opacity).toBe(0);
  });

  it('shows two fields of one node through one ply, and lets go of each as it rests', () => {
    const { animator, frame, scene, a, shown } = setup();
    const opacity = sceneDataTarget(scene, a, field('opacity'))!;
    const color = sceneDataTarget(scene, a, field('color'))!;
    act(() => {
      animator().tween({ target: opacity, to: 0, ms: 100, easing: linear });
      animator().tween({ target: color, to: [1, 1, 1], ms: 200, easing: linear });
    });
    frame(0);
    frame(50);
    expect(shown().opacity).toBeCloseTo(0.5);
    expect(shown().color[0]).toBeCloseTo(0.25);
    frame(150);
    expect(shown().opacity).toBe(0);
    expect(shown().color[0]).toBeCloseTo(0.75);
    frame(200);
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('answers the same target for one field, and none for a node not in the scene', () => {
    const { scene, a } = setup();
    expect(sceneDataTarget(scene, a, field('opacity'))).toBe(sceneDataTarget(scene, a, field('opacity')));
    expect(sceneDataTarget(scene, 'nope', field('opacity'))).toBeUndefined();
  });
});

describe('sceneDataTarget once another node has the id', () => {
  it('stops what was moving the first and leaves the second as it was loaded', () => {
    const { animator, frame, scene, a, shown } = setup();
    const target = sceneDataTarget(scene, a, field('opacity'))!;
    act(() => { animator().tween({ target, to: 0, ms: 100, easing: linear }); });
    frame(0);
    frame(50);
    act(() => { scene.loadState(scene.toJSON()); });
    frame(60);
    expect(shown().opacity).toBe(0);
    expect(target.active).toBe(false);
    const next = sceneDataTarget(scene, a, field('opacity'))!;
    expect(next).not.toBe(target);
  });

  it('shows a new move at once, with nothing of the old one', () => {
    const { animator, frame, scene, a, shown } = setup();
    act(() => { animator().tween({ target: sceneDataTarget(scene, a, field('opacity'))!, to: 0, ms: 100, easing: linear }); });
    frame(0);
    frame(50);
    act(() => { scene.loadState(scene.toJSON()); });
    act(() => { animator().tween({ target: sceneDataTarget(scene, a, field('opacity'))!, to: 1, ms: 100, easing: linear }); });
    frame(50);
    frame(100);
    expect(shown().opacity).toBeCloseTo(0.5);
    frame(150);
    expect(shown().opacity).toBe(1);
  });
});

describe('sceneDataTarget over a node deleted or replaced mid-move', () => {
  it('shows nothing for a node deleted mid-tween, and still finishes the tween', () => {
    const { animator, frame, scene, a } = setup();
    let done = false;
    act(() => {
      animator().tween({ target: sceneDataTarget(scene, a, field('opacity'))!, to: 0, ms: 100, easing: linear, onDone: () => { done = true; } });
    });
    frame(0);
    frame(30);
    expect(scene.overrides.has(a)).toBe(true);
    act(() => { scene.remove(a); });
    frame(50);
    expect(scene.overrides.has(a)).toBe(false);
    frame(80);
    expect(scene.overrides.has(a)).toBe(false);
    frame(100);
    expect(done).toBe(true);
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('shows a node loaded under the id its own fields, not the old node\'s, from the first move on it', () => {
    const { animator, frame, scene, a, shown } = setup();
    act(() => {
      animator().tween({ target: sceneDataTarget(scene, a, field('opacity'))!, to: 0, ms: 100, easing: linear });
      animator().tween({ target: sceneDataTarget(scene, a, field('color'))!, to: [1, 1, 1], ms: 100, easing: linear });
    });
    frame(0);
    frame(50);
    const json = scene.toJSON();
    act(() => { scene.loadState(json); });
    act(() => { scene.update(a, { data: { ...scene.get(a)!.data, color: [0.2, 0.2, 0.2] } }); });
    act(() => { animator().tween({ target: sceneDataTarget(scene, a, field('opacity'))!, to: 1, ms: 100, easing: linear }); });
    expect(shown().color).toEqual([0.2, 0.2, 0.2]);
    frame(60);
    expect(shown().color).toEqual([0.2, 0.2, 0.2]);
  });

  it('keeps its table bounded as nodes are animated to rest and deleted, and a live node keeps its target', () => {
    const { animator, frame, scene, a } = setup();
    const kept = sceneDataTarget(scene, a, field('opacity'))!;
    let t = 0;
    for (let i = 0; i < 300; i++) {
      const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { opacity: 1, color: [0, 0, 0], label: '' } });
      act(() => { animator().tween({ target: sceneDataTarget(scene, id, field('opacity'))!, to: 0, ms: 10, easing: linear }); });
      frame(t += 1);
      frame(t += 20);
      act(() => { scene.remove(id); });
    }
    expect(heldDataTargets(scene.overrides)).toBeLessThan(140);
    expect(sceneDataTarget(scene, a, field('opacity'))).toBe(kept);
  });
});
