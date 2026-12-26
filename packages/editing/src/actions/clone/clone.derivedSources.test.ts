/** A copy of a derived node whose sources are not copied with it is stored plain, where what it showed lands. */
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
  const node = f.scene.get(copy!)!;
  expect(node.derivePose).toBeUndefined();
  expect(node.dependsOn).toBeUndefined();
  expect(node.pose).toEqual(box(130 + dx, 0));
  expect(effectivePose(f.scene as never, node as never)).toMatchObject({ x: 130 + dx, y: 0 });
  // Nothing else was copied, and the original still follows its source.
  expect(f.scene.roots).toHaveLength(3);
  expect(f.scene.get(f.src)!.pose).toEqual(box(100, 0));
  expect(effectivePose(f.scene as never, f.scene.get(f.effect)! as never)).toMatchObject({ x: 130, y: 0 });
}

describe('copying a derived node alone', () => {
  it('an Alt-drag stores it plain where the drag leaves what it showed', () => {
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

  it('duplicate stores it plain at what it showed, offset', () => {
    const f = effectScene();
    duplicateSelection({ operands: f.operands, scene: f.scene } as never, 20, 0);
    check(f, 20);
  });

  it('duplicate keeps a copy deriving from its copied source, and offsets both', () => {
    const f = effectScene();
    f.operands.set([f.effect, f.src]);
    duplicateSelection({ operands: f.operands, scene: f.scene } as never, 20, 0);
    const copy = f.selected().find((id) => f.scene.get(id)!.derivePose !== undefined)!;
    const source = f.scene.get(copy)!.dependsOn as NodeId[];
    expect(source).toHaveLength(1);
    expect(source[0]).not.toBe(f.src);
    expect(f.scene.get(source[0]!)!.pose).toEqual(box(120, 0));
    expect(effectivePose(f.scene as never, f.scene.get(copy)! as never)).toMatchObject({ x: 150, y: 0 });
  });
});
