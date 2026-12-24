/** A copy whose pose derives from other nodes brings copies of them, so it lands where it is put. */
import { describe, it, expect } from 'vitest';
import type { InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import { effectivePose, type DerivedDep, type NodeId, type RectPose } from '@weasel-js/core';
import { cloneAction } from './action';
import { duplicateSelection } from '../edit/duplicate';

const box = (x: number, y: number): RectPose => ({ x, y, width: 10, height: 10 });

function effectScene() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const src = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(100, 0), hidden: true });
  const effect = scene.add({
    kind: 'mark', layer: 'main', data: {}, pose: box(0, 0), dependsOn: [src],
    derivePose: (_n, deps: readonly (DerivedDep<RectPose> | undefined)[]) => {
      const p = deps[0]?.pose;
      return p ? { ...p, x: p.x + 30 } : null;
    },
  });
  let selected: NodeId[] = [effect];
  const operands = { get: () => selected, set: (next: NodeId[]) => { selected = next; } };
  return { scene, src, effect, operands, selected: () => selected };
}

function check(f: ReturnType<typeof effectScene>, dx: number) {
  const [copy] = f.selected();
  expect(f.selected()).toHaveLength(1);
  expect(copy).not.toBe(f.effect);
  expect(effectivePose(f.scene as never, f.scene.get(copy!)! as never)).toMatchObject({ x: 130 + dx, y: 0 });
  const source = f.scene.get(copy!)!.dependsOn as NodeId[];
  expect(source[0]).not.toBe(f.src);
  expect(f.scene.get(source[0]!)).toMatchObject({ hidden: true, pose: box(100 + dx, 0) });
  expect(f.scene.get(f.src)!.pose).toEqual(box(100, 0));
}

describe('copying a derived node alone', () => {
  it('an Alt-drag lands it, and a copy of its source, where the drag leaves it', () => {
    const f = effectScene();
    const deps = { operands: f.operands, scene: f.scene };
    const at = (x: number) => ({
      world: { x, y: 5 }, screen: { x, y: 5 }, modifiers: { alt: true, ctrl: false, meta: false, shift: false }, deps,
      drag: { start: { x: 135, y: 5 }, current: { x, y: 5 }, delta: { x: x - 135, y: 0 } },
    }) as unknown as InvocationCtx;
    const handle = (cloneAction.invoker as OngoingInvoker).start(at(135), undefined) as OngoingHandle;
    handle.onMove!(at(185));
    handle.onEnd!(at(185), 'commit');
    check(f, 50);
  });

  it('duplicate offsets it with a copy of its source', () => {
    const f = effectScene();
    duplicateSelection({ operands: f.operands, scene: f.scene } as never, 20, 0);
    check(f, 20);
  });
});
