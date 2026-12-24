/** A clone is repeatable by Transform Again only when every copy moved by one world offset. */
import { describe, it, expect } from 'vitest';
import type { InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import { lastTransform, type NodeId, type RectPose } from '@weasel-js/core';
import { cloneAction } from './action';

const MODS = { alt: true, ctrl: false, meta: false, shift: false };
const view = { get: () => null, planeOf: (layer: string) => (layer === 'far' ? { scale: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 } } : null) };

function cloneOf(layers: ('main' | 'far')[]) {
  const scene = createScene<object, 'main' | 'far', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'far' }] });
  const ids = layers.map((layer, i) => scene.add({ kind: 'mark', layer, data: {}, pose: { x: i * 40, y: 0, width: 10, height: 10 } }));
  let selected: NodeId[] = ids;
  const deps = { operands: { get: () => selected, set: (next: NodeId[]) => { selected = next; } }, scene, view };
  const at = (x: number) => ({
    world: { x, y: 5 }, screen: { x, y: 5 }, modifiers: MODS, deps,
    drag: { start: { x: 5, y: 5 }, current: { x, y: 5 }, delta: { x: x - 5, y: 0 } },
  }) as unknown as InvocationCtx;
  const handle = (cloneAction.invoker as OngoingInvoker).start(at(5), undefined) as OngoingHandle;
  handle.onMove!(at(15));
  handle.onEnd!(at(15), 'commit');
  return scene;
}

describe('clone and Transform Again across planes', () => {
  it('records the offset when every copy is on one plane scale', () => {
    expect(lastTransform(cloneOf(['main', 'main']))).toMatchObject({ kind: 'duplicate' });
  });

  it('records nothing when the copies sit on layers of different plane scale', () => {
    const scene = cloneOf(['main', 'far']);
    expect([...scene.renderOrder()]).toHaveLength(4);
    expect(lastTransform(scene)).toBeUndefined();
  });
});
