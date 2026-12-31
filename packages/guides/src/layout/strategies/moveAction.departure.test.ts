/** Dragging a tile out of a grid that had grown shows the outline give the line back, and the drop lands it. */
import { expect, it } from 'vitest';
import type { InvocationCtx, NodeId, OngoingInvoker } from '@weasel-js/routing';
import { createScene, scenePoseFrame } from '@weasel-js/core/engine';
import { moveAction } from '@weasel-js/editing';
import { tileGrid } from './tileGrid';
import type { P } from './testing/moveLayoutStubs';

it('shows a grown grid shrink and its tiles close up, and commits the same', () => {
  const scene = createScene<object, 'main', P>({ systemLayers: [{ id: 'main' }] });
  const grid = tileGrid<P>({ cols: 1, rows: 1, overflow: 'grow' });
  const src = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 90 } });
  const tile = (y: number) => scene.add({ kind: 'mark', layer: 'main', parent: src, data: {}, pose: { x: 0, y, width: 100, height: 30 } });
  const [a, b, c] = [tile(0), tile(30), tile(60)] as const;
  const dst = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 300, y: 0, width: 100, height: 30 } });
  scene.setLayout(src, grid);
  scene.setLayout(dst, tileGrid<P>({ cols: 1, rows: 1 }));
  expect(scene.get(src)!.pose.height).toBe(90);

  const at = (id: NodeId): P => scenePoseFrame(scene as never).world(id) as P;
  const base = {
    world: { x: 50, y: 15 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => [a] }, scene, layout: { getLayout: (id: string) => scene.layoutOf(id as NodeId) } },
  };
  const drag = { start: base.world, current: { x: 350, y: 15 }, delta: { x: 300, y: 0 } };
  const moved = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
  const handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, undefined);
  handle!.onMove!(moved);
  const shown = [src, b, c].map(at);
  expect(shown).toEqual([
    { x: 0, y: 0, width: 100, height: 60 }, { x: 0, y: 0, width: 100, height: 30 }, { x: 0, y: 30, width: 100, height: 30 },
  ]);
  handle!.onEnd!(moved, 'commit');
  expect(scene.get(a)!.parent).toBe(dst);
  expect([src, b, c].map(at)).toEqual(shown);
});
