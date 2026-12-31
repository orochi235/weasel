import { expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type RectPose, type SnapBegin, type SnapCollect,
} from '@weasel-js/core';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { connectAction } from './connect';
import type { StoatData, StoatLayer } from './model';

const [FROM, TO, OVER] = ['from', 'to', 'over'].map(asNodeId);
type At = { x: number; y: number };
const BOX: StoatData = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } };

it.each<[string, StoatData]>([
  ['a link', { role: 'link', stroke: { paint: { color: '#000' }, width: 1 } }],
  ['a picture', { image: { src: 'data:,' } } as unknown as StoatData],
])('links to the box whose center is under %s', (_what, data) => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const add = (id: NodeId, x: number, of: StoatData) => (
    scene.add({ id, kind: 'mark', layer: 'boxes', pose: { x, y: 0, width: 100, height: 100 }, data: of })
  );
  add(FROM, 0, BOX);
  add(TO, 300, BOX);
  add(OVER, 300, data);
  const at = { x: 350, y: 50 };
  const ctx = {
    deps: {
      scene, snap: { begin: createBareSnapSession },
      // What is drawn at the target's center, topmost first.
      nodeAtPoint: (_at: unknown, exclude: readonly NodeId[] = []) => [OVER, TO].find((id) => !exclude.includes(id)) ?? null,
    },
    world: at, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 50, y: 50 }, current: at, affordance: { payload: { from: FROM } } },
  } as unknown as InvocationCtx;
  if (connectAction.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  connectAction.invoker.start(ctx).onEnd!(ctx, 'commit');
  expect(scene.renderOrderNodes().at(-1)).toMatchObject({ dependsOn: [FROM, TO], data: { role: 'link' } });
});

const OUTER = asNodeId('outer');

/** A box at `x`, and the start of a connect drag from FROM, the box at 0. `under(p)` is what the canvas's pick finds
 *  at `p`, topmost first, in the scope the canvas picks in. */
function dragFrom(boxes: Record<string, number>, under: (at: At) => readonly NodeId[]) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({ id: FROM, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: BOX });
  for (const [id, x] of Object.entries(boxes)) {
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'boxes', pose: { x, y: 0, width: 100, height: 100 }, data: BOX });
  }
  scene.history.clear();
  let asked: SnapBegin | undefined;
  const deps = {
    scene,
    snap: { begin: (req: SnapBegin) => ((asked = req), createBareSnapSession(req)) },
    nodeAtPoint: (at: At, exclude: readonly NodeId[] = []) => under(at).find((id) => !exclude.includes(id)) ?? null,
  };
  const ctxAt = (at: At) => ({
    deps, world: at, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 50, y: 50 }, current: at, affordance: { payload: { from: FROM } } },
  }) as unknown as InvocationCtx;
  if (connectAction.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  const handle = connectAction.invoker.start(ctxAt({ x: 50, y: 50 }));
  const before = new Set(scene.nodes.keys());
  return {
    scene,
    handle,
    /** The ids of the boxes whose centers the drag's snap offers. */
    offered() {
      const q = {
        gesture: 'point', probes: [{ id: 'pointer', at: { x: 0, y: 0 }, role: 'pointer' }], exclude: [FROM], scene,
        drawnBox: (id: NodeId) => scene.get(id)?.pose ?? null,
        inReach: () => true,
      } as unknown as SnapCollect;
      const centers = asked!.sources!.flatMap((source) => [...source.collect!(q)]);
      return centers.map(({ locus }) => under((locus as { at: At }).at)[0]);
    },
    /** Lets go at `at` and answers the nodes the release added. */
    release(at: At) {
      handle.onEnd!(ctxAt(at), 'commit');
      return [...scene.nodes.values()].filter((node) => !before.has(node.id));
    },
  };
}

/** What is drawn at a point among boxes 100 across at these lefts, topmost (last added) first. */
const drawn = (lefts: Record<string, number>) => (at: At) => Object.entries(lefts)
  .filter(([, x]) => at.x >= x && at.x <= x + 100 && at.y >= 0 && at.y <= 100).map(([id]) => asNodeId(id)).reverse();

it('links nothing, and records no undo entry, when let go on a box the source overlaps or touches', () => {
  for (const left of [60, 100]) {
    const drag = dragFrom({ to: left }, drawn({ from: 0, to: left }));
    expect(drag.offered()).toEqual([]);
    expect(drag.release({ x: left + 50, y: 50 })).toEqual([]);
    expect(drag.scene.history.entries().undo).toEqual([]);
  }
});

it('offers no center for a box the release cannot pick, as one outside the entered group', () => {
  // The canvas's pick, scoped to the entered group, never finds the outer box.
  const lefts = { from: 0, to: 300, outer: 600 };
  const scoped = (at: At) => drawn(lefts)(at).filter((id) => id !== OUTER);
  const drag = dragFrom({ to: 300, outer: 600 }, scoped);
  expect(drag.offered()).toEqual([TO]);
  expect(drag.release({ x: 650, y: 50 })).toEqual([]);
});

it('links nothing, and draws no preview, once a load replaces the source mid-drag', () => {
  const drag = dragFrom({ to: 300 }, drawn({ from: 0, to: 300 }));
  expect(drag.handle.overlay?.()).toBeTruthy();
  drag.scene.loadState(drag.scene.toJSON());
  expect(drag.handle.overlay?.()).toBeFalsy();
  expect(drag.offered()).toEqual([]);
  expect(drag.release({ x: 350, y: 50 })).toEqual([]);
});
