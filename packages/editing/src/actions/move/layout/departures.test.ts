/** A drag lays a departure out again only when something it was worked out from changes. */
import { describe, expect, it, vi } from 'vitest';
import type { InvocationCtx, OngoingInvoker, NodeId } from '@weasel-js/routing';
import type { RectPose } from '@weasel-js/core';
import { createScene, scenePoseFrame, type LayoutStrategy } from '@weasel-js/core/engine';
import { moveAction } from '../action';

const box = (x: number, y: number, width = 20, height = 10): RectPose => ({ x, y, width, height });

/** A source of three stacked marks that closes up, and the first of them dragged out over empty canvas. */
function dragOut() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const src = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 100, 60) });
  const [a, b, c] = [0, 10, 20].map((y) => scene.add({ kind: 'mark', layer: 'main', parent: src, data: {}, pose: box(0, y) })) as [NodeId, NodeId, NodeId];
  const closing = (step: number) => {
    const depart = vi.fn((_c: unknown, children: readonly { id: string; pose: RectPose }[]) =>
      ({ poses: new Map(children.map((k, i) => [k.id, { ...k.pose, y: i * step }])) }));
    return { depart, layout: { childPoses: () => new Map(), acceptsDrop: () => false, depart } as unknown as LayoutStrategy<unknown> };
  };
  const { depart, layout } = closing(10);
  let current = layout;
  const at = (to: { x: number; y: number }) => ({
    world: to, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => [a] }, scene, layout: { getLayout: (id: string) => (id === src ? current : null) } },
    drag: { start: { x: 1, y: 1 }, current: to, delta: { x: to.x - 1, y: to.y - 1 } },
  }) as unknown as InvocationCtx;
  const handle = (moveAction.invoker as OngoingInvoker).start(at({ x: 1, y: 1 }), undefined)!;
  return {
    scene, b, c, depart, closing,
    use: (next: LayoutStrategy<unknown>) => { current = next; },
    move: (x: number, y = 500) => handle.onMove!(at({ x, y })),
    end: (x: number, y = 500) => handle.onEnd!(at({ x, y }), 'commit'),
    ys: () => [b, c].map((id) => (scenePoseFrame(scene as never).world(id) as RectPose).y),
  };
}

describe('the departure a drag shows', () => {
  it('is worked out once over empty canvas, and again after the drag was back over its container', () => {
    const d = dragOut();
    d.move(500);
    d.move(510);
    d.move(520);
    expect(d.depart).toHaveBeenCalledTimes(1);
    expect(d.ys()).toEqual([0, 10]);
    d.move(50, 30);
    expect(d.ys()).toEqual([10, 20]);
    d.move(500);
    expect(d.ys()).toEqual([0, 10]);
  });

  it('follows an edit made to a sibling mid-drag', () => {
    const d = dragOut();
    d.move(500);
    d.scene.remove(d.b);
    d.move(510);
    expect((scenePoseFrame(d.scene as never).world(d.c) as RectPose).y).toBe(0);
  });

  it('follows a layout swapped mid-drag, and the release lands what was shown', () => {
    const d = dragOut();
    d.move(500);
    d.use(d.closing(7).layout);
    d.move(510);
    expect(d.ys()).toEqual([0, 7]);
    d.end(510);
    expect(d.ys()).toEqual([0, 7]);
  });
});
