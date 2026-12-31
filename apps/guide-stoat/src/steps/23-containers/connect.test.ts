import { expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type RectPose, type SnapBegin, type SnapCollect, type SnapSession,
} from '@weasel-js/core';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { boxCenters } from '../21-surfaces/centers';
import { connectAction } from './connect';
import { ID, STOAT_SCENE } from './document';
import { addBox } from './edits';
import type { StoatData, StoatLayer } from './model';

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;
type At = { x: number; y: number };

/** A snap session that puts every point at `to`, as a guide or a center would. */
const snapsTo = (to: At) => () => ({ at: () => ({ point: to, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;

/** Starts a drag from Start's handle, with `under(p)` the nodes drawn at `p`, topmost first. */
function press(scene: StoatScene, { under, snap = createBareSnapSession, from = ID.start }: {
  under: (at: At) => readonly NodeId[]; snap?: (req: SnapBegin) => SnapSession; from?: NodeId;
}) {
  const deps = {
    scene,
    nodeAtPoint: (p: At, exclude: readonly NodeId[] = []) => under(p).find((id) => !exclude.includes(id)) ?? null,
    snap: { begin: snap },
  };
  const ctxAt = (p: At, shift = false) => ({
    deps, world: p, modifiers: { shift, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 180, y: 80 }, current: p, affordance: { payload: { from } } },
  }) as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  const before = new Set(scene.nodes.keys());
  const handle = invoker.start(ctxAt({ x: 180, y: 80 }));
  return {
    handle,
    /** Lets go at `at` and answers the boxes each new link joins. */
    release(at: At, shift = false) {
      handle.onEnd?.(ctxAt(at, shift), 'commit');
      return [...scene.nodes.values()].filter((node) => !before.has(node.id)).flatMap((node) => (
        node.data?.role === 'link' ? [[node.data.from, node.data.to]] : []
      ));
    },
  };
}

/** Drags Start's handle to a point where `under` is drawn, topmost first, and answers what the new link joins. */
const connectOver = (scene: StoatScene, under: readonly NodeId[]) => press(scene, { under: () => under }).release({ x: 280, y: 80 });

/** Work's rect in the world: its group's corner at (210, 30) on the first page, plus its own at (10, 10). */
const overWork = (at: At) => (at.x >= 220 && at.x <= 340 && at.y >= 40 && at.y <= 120 ? [ID.work, ID.group] : []);

it('links the topmost box under the drop, through a link drawn over it', () => {
  const scene = sceneOf();
  expect(connectOver(scene, [ID.done])).toEqual([[ID.start, ID.done]]);
  const link = scene.renderOrderNodes().find((node) => node.data?.role === 'link')!.id;
  expect(connectOver(scene, [link, ID.work, ID.group])).toEqual([[ID.start, ID.work]]);
  expect(connectOver(scene, [link, ID.group, asNodeId('page-1')])).toEqual([]);
});

it('links nothing when let go on the source, even over a box it covers', () => {
  expect(connectOver(sceneOf(), [ID.start, ID.work])).toEqual([]);
});

it('links the box under the pointer when a guide pulls the end just off it, but not under Shift', () => {
  expect(press(sceneOf(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }))
    .toEqual([[ID.start, ID.work]]);
  expect(press(sceneOf(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }, true))
    .toEqual([]);
});

it('links nothing when the end snaps onto the source, whatever is under the pointer', () => {
  const under = (at: At) => (at.x < 200 ? [ID.start] : overWork(at));
  expect(press(sceneOf(), { under, snap: snapsTo({ x: 100, y: 80 }) }).release({ x: 225, y: 60 })).toEqual([]);
});

it('asks the snap to hold the line to angle steps under Shift', () => {
  let asked: SnapBegin | undefined;
  press(sceneOf(), { under: () => [], snap: (req) => ((asked = req), createBareSnapSession(req)) });
  expect(asked?.constrain).toEqual({ step: expect.any(Number) });
});

it('offers a box center only where the drop would pick that box', () => {
  const scene = sceneOf();
  const q = {
    gesture: 'point', probes: [{ id: 'pointer', at: { x: 0, y: 0 }, role: 'pointer' }], exclude: [], scene,
    drawnBox: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    inReach: () => true,
  } as unknown as SnapCollect;
  // Every center is under Work: only Work's own is offered.
  expect([...boxCenters(() => ID.work).collect!(q)]).toHaveLength(1);
  expect([...boxCenters(() => null).collect!(q)]).toHaveLength(0);
});

it('links nothing, and records nothing, when the source is deleted during the drag', () => {
  const scene = sceneOf();
  const drag = press(scene, { under: overWork });
  scene.batch('Delete', () => scene.remove(ID.start));
  const before = scene.historyEntries().length;
  expect(drag.handle.overlay?.()).toBeNull();
  expect(drag.release({ x: 260, y: 60 })).toEqual([]);
  expect(scene.historyEntries()).toHaveLength(before);
});

it('links nothing once the source is replaced by a new box with its id, as an opened file does', () => {
  const scene = sceneOf();
  const drag = press(scene, { under: overWork });
  const { kind, layer, parent, pose, data } = scene.get(ID.start)!;
  scene.remove(ID.start);
  scene.add({ id: ID.start, kind, layer, parent, pose, data } as never);
  expect(drag.handle.overlay?.()).toBeNull();
  expect(drag.release({ x: 260, y: 60 })).toEqual([]);
});

it("runs the link between the boxes' outlines, from where the source is at the drop", () => {
  const scene = sceneOf();
  const drag = press(scene, { under: () => [ID.work] });
  const pose = scene.get(ID.start)!.pose;
  scene.batch('Move', () => scene.setPose(ID.start, { ...pose, x: pose.x + 20 }));
  drag.release({ x: 280, y: 80 });
  const link = scene.renderOrderNodes().find((node) => node.data?.role === 'link')!;
  // Start's right edge is now at x 180 and Work's left at 220, both on the line y = 80 between their centers.
  expect(link.pose).toEqual({ x: 180, y: 80, width: 40, height: 0 });
});

it('links two boxes in the lane above the lane, where the line showed', () => {
  const scene = sceneOf();
  addBox(scene);
  addBox(scene);
  const [first, second] = scene.childrenOf(ID.lane).filter((id) => scene.get(id)?.data?.role === 'box');
  expect(press(scene, { from: first, under: () => [second!, ID.lane] }).release({ x: 0, y: 0 })).toEqual([[first, second]]);
  const order = scene.renderOrderNodes().map((node) => node.id);
  const link = scene.renderOrderNodes().find((node) => node.data?.role === 'link')!.id;
  expect(order.indexOf(link)).toBeGreaterThan(order.indexOf(ID.lane));
});

it('links nothing, and records nothing, between boxes that overlap', () => {
  const scene = sceneOf();
  const over = scene.add({
    kind: 'mark', layer: 'boxes', parent: ID.page1, pose: { x: 100, y: 40, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#000000' } }, stroke: { paint: { color: '#000000' }, width: 1 } },
  });
  const before = scene.historyEntries().length;
  expect(press(scene, { under: () => [over] }).release({ x: 200, y: 80 })).toEqual([]);
  expect(scene.historyEntries()).toHaveLength(before);
});
