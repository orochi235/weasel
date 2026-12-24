/** Align and flip act on a selection's independent items, whatever order it was made in: a node selected with a
 *  derived node or group that moves it is part of that one item. */
import { describe, expect, it } from 'vitest';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import { createScene, unionOfChildren } from '@weasel-js/core/engine';
import { effectivePose, type DerivedDep, type NodeId, type RectPose } from '@weasel-js/core';
import { alignLeftAction } from './align/action';
import { flipAction } from './flip/action';

const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

/** An effect whose box sits 30 right of its one source. */
function effectScene() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const src = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(100, 0) });
  const effect = scene.add({
    kind: 'mark', layer: 'main', data: {}, pose: box(0, 0), dependsOn: [src],
    derivePose: (_n, deps: readonly (DerivedDep<RectPose> | undefined)[]) => {
      const p = deps[0]?.pose;
      return p ? { ...p, x: p.x + 30 } : null;
    },
  });
  const free = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 50) });
  return { scene, src, effect, free };
}

const run = (action: typeof flipAction, scene: unknown, ids: NodeId[], params: object = {}) =>
  (action.invoker as ImmediateInvoker).run({ operands: { get: () => ids }, scene } as never, params as never);

describe('align over a derived node and its source', () => {
  for (const order of ['effect first', 'source first'] as const) {
    it(`moves the effect as one item, ${order}`, () => {
      const { scene, src, effect, free } = effectScene();
      run(alignLeftAction, scene, order === 'effect first' ? [effect, src, free] : [src, effect, free]);
      expect(effectivePose(scene as never, scene.get(effect)! as never)).toMatchObject({ x: 0 });
      expect(scene.get(src)!.pose).toMatchObject({ x: -30 });
    });
  }

  it('answers NotApplicable for a union align of the effect and its source alone', () => {
    const { scene, src, effect } = effectScene();
    const deps = { operands: { get: () => [effect, src] }, scene } as never;
    expect(alignLeftAction.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
  });
});

describe('a key object stays put', () => {
  it('align leaves an item whose move would rewrite the key, and aligns the rest to it', () => {
    const { scene, src, effect, free } = effectScene();
    run(alignLeftAction, scene, [effect, src, free], { to: { node: src } });
    expect(scene.get(src)!.pose).toEqual(box(100, 0));
    expect(scene.get(free)!.pose).toEqual(box(100, 50));
    const deps = { operands: { get: () => [effect, src] }, scene } as never;
    expect(alignLeftAction.enabled!(deps, undefined, undefined, { to: { node: src } } as never)).toBe(ActionDisabledReason.NotApplicable);
  });

  it('flip mirrors the rest about the key and leaves the key, data-held geometry included', () => {
    const scene = createScene<{ pts?: number[] }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const key = scene.add({ kind: 'mark', layer: 'main', data: { pts: [0, 1] }, pose: box(30, 0) });
    const other = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
    const projection = { transform: (n: { data: unknown }) => ({ pts: [...((n.data as { pts?: number[] }).pts ?? []), 9] }) };
    (flipAction.invoker as ImmediateInvoker).run(
      { operands: { get: () => [key, other] }, scene, geometryProjection: projection } as never,
      { axis: 'x', pivot: { node: key } } as never,
    );
    expect(scene.get(key)!.data).toEqual({ pts: [0, 1] });
    expect(scene.get(other)!.pose).toEqual(box(60, 0));
  });
});

describe('flip over an envelope group and one of its children', () => {
  for (const order of ['group first', 'child first'] as const) {
    it(`mirrors the child about the group's box, ${order}`, () => {
      const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      const group = scene.add({
        kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 1, 1), dependsOn: 'children', derivePose: unionOfChildren,
      });
      const a = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: box(0, 0) });
      scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: box(90, 0) });
      run(flipAction, scene, order === 'group first' ? [group, a] : [a, group], { axis: 'x' });
      // The group spans 0..100, so a at 0..10 lands at 90..100.
      expect((scene.get(a)!.pose as RectPose).x).toBeCloseTo(90, 9);
    });
  }
});
