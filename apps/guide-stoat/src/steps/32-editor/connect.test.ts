import { expect, it } from 'vitest';
import { createBareSnapSession, type SnapBegin, type SnapCollect, type SnapSession } from '@weasel-js/core';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { boxCenters } from '../21-surfaces/centers';
import { connectAction } from './connect';
import { ID, createFirstScene, loadFirstDocument } from './document';

type StoatScene = ReturnType<typeof createFirstScene>;
type At = { x: number; y: number };

/** A snap session that puts every point at `to`, as a guide or a center would. */
const snapsTo = (to: At) => () => ({ at: () => ({ point: to, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;

/** Starts a drag from Start's handle, with `under(p)` the nodes drawn at `p`, topmost first. */
function press(scene: StoatScene, { under, snap = createBareSnapSession, canvas }: {
  under: (at: At) => readonly NodeId[]; snap?: (req: SnapBegin) => SnapSession;
  /** The canvas's size, its view at 100% from the world's origin; absent, no view is published. */
  canvas?: { width: number; height: number };
}) {
  const view = canvas && { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), hostSize: () => canvas };
  const deps = {
    scene,
    nodeAtPoint: (p: At, exclude: readonly NodeId[] = []) => under(p).find((id) => !exclude.includes(id)) ?? null,
    snap: { begin: snap },
    ...(view ? { view } : {}),
  };
  const ctxAt = (p: At, shift = false) => ({
    deps, world: p, modifiers: { shift, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 160, y: 80 }, current: p, affordance: { payload: { from: ID.start } } },
  }) as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  const before = new Set(scene.nodes.keys());
  const handle = invoker.start(ctxAt({ x: 160, y: 80 }));
  return {
    handle,
    /** Lets go at `at` and answers what the new links join. */
    release(at: At, shift = false) {
      handle.onEnd?.(ctxAt(at, shift), 'commit');
      return [...scene.nodes.values()].filter((node) => !before.has(node.id)).map((node) => node.dependsOn);
    },
  };
}

/** Drags Start's handle to a point where `under` is drawn, topmost first, and answers what the new link joins. */
const connectOver = (scene: StoatScene, under: readonly NodeId[]) => press(scene, { under: () => under }).release({ x: 280, y: 80 });

it('links the topmost box under the drop, through a picture and a link over it', () => {
  const scene = createFirstScene();
  connectOver(scene, [ID.done]);
  const link = scene.renderOrderNodes().find((node) => node.data?.role === 'link')!.id;
  const picture = scene.add({
    kind: 'mark', layer: 'boxes', parent: ID.page1, pose: { x: 270, y: 70, width: 20, height: 20 },
    data: { image: { src: 'data:,' } } as never,
  });
  expect(connectOver(scene, [picture, link, ID.work, ID.group])).toEqual([[ID.start, ID.work]]);
  expect(connectOver(scene, [picture, link, ID.group])).toEqual([]);
});

it('links nothing when let go on the source, even over a box it covers', () => {
  expect(connectOver(createFirstScene(), [ID.start, ID.work])).toEqual([]);
  // A picture over the source is passed through to the source, not to the box beneath it.
  const scene = createFirstScene();
  const picture = scene.add({
    kind: 'mark', layer: 'boxes', parent: ID.page1, pose: { x: 50, y: 50, width: 20, height: 20 },
    data: { image: { src: 'data:,' } } as never,
  });
  expect(connectOver(scene, [picture, ID.start, ID.work])).toEqual([]);
});

/** Work's rect in the world: its group's corner at (210, 30) on the first page, plus its own at (10, 10). */
const overWork = (at: At) => (at.x >= 220 && at.x <= 340 && at.y >= 40 && at.y <= 120 ? [ID.work, ID.group] : []);

it('links the box under the pointer when a guide pulls the end just off it, but not under Shift', () => {
  expect(press(createFirstScene(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }))
    .toEqual([[ID.start, ID.work]]);
  expect(press(createFirstScene(), { under: overWork, snap: snapsTo({ x: 218, y: 60 }) }).release({ x: 225, y: 60 }, true))
    .toEqual([]);
});

it('links nothing when the end snaps onto the source, whatever is under the pointer', () => {
  const under = (at: At) => (at.x < 200 ? [ID.start] : overWork(at));
  expect(press(createFirstScene(), { under, snap: snapsTo({ x: 100, y: 80 }) }).release({ x: 225, y: 60 })).toEqual([]);
});

it('asks the snap to hold the line to angle steps under Shift', () => {
  let asked: SnapBegin | undefined;
  press(createFirstScene(), { under: () => [], snap: (req) => ((asked = req), createBareSnapSession(req)) });
  expect(asked?.constrain).toEqual({ step: expect.any(Number) });
});

it('draws the preview from where the source is now, and nothing once it has left the scene', () => {
  const scene = createFirstScene();
  const { handle } = press(scene, { under: () => [] });
  expect(handle.overlay?.()).toMatchObject({ points: [{ x: 100, y: 80 }, expect.anything()] });
  scene.setPose(ID.start, { x: 140, y: 40, width: 120, height: 80 });
  expect(handle.overlay?.()).toMatchObject({ points: [{ x: 200, y: 80 }, expect.anything()] });
  scene.remove(ID.start);
  expect(handle.overlay?.()).toBeFalsy();
});

it('links nothing once the source has left the scene, even for a new box with its id', () => {
  const scene = createFirstScene();
  const gone = press(scene, { under: overWork });
  scene.remove(ID.start);
  expect(gone.release({ x: 260, y: 60 })).toEqual([]);
  const reloaded = createFirstScene();
  const drag = press(reloaded, { under: overWork });
  const { kind, layer, parent, pose, data } = reloaded.get(ID.start)!;
  reloaded.remove(ID.start);
  reloaded.add({ id: ID.start, kind, layer, parent, pose, data } as never);
  expect(drag.release({ x: 260, y: 60 })).toEqual([]);
});

it('links nothing, and does not throw, once the boxes layer or the page is locked', () => {
  const layer = createFirstScene();
  const onLayer = press(layer, { under: overWork });
  layer.setLayerLocked('boxes', true);
  expect(onLayer.release({ x: 260, y: 60 })).toEqual([]);
  const page = createFirstScene();
  const onPage = press(page, { under: overWork });
  page.setLocked(ID.page1, true);
  expect(onPage.release({ x: 260, y: 60 })).toEqual([]);
});

it('offers a box center only where the drop would pick that box', () => {
  const scene = createFirstScene();
  const q = {
    gesture: 'point', probes: [{ id: 'pointer', at: { x: 0, y: 0 }, role: 'pointer' }], exclude: [], scene,
    drawnBox: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    inReach: () => true,
  } as unknown as SnapCollect;
  // A box covering every center: only its own is offered.
  expect([...boxCenters(() => ID.work).collect!(q)]).toHaveLength(1);
  expect([...boxCenters(() => null).collect!(q)]).toHaveLength(0);
});

it('links the visible part of a box whose center is clipped, when the snap lands where nothing is picked', () => {
  // The snapped end is Work's center under a page clip, where the pick finds nothing; the pointer is on Work.
  expect(press(createFirstScene(), { under: overWork, snap: snapsTo({ x: 400, y: 200 }) }).release({ x: 225, y: 60 }))
    .toEqual([[ID.start, ID.work]]);
});

it('links nothing once the document is replaced mid-drag, though the new one reuses the source id', () => {
  const scene = createFirstScene();
  const drag = press(scene, { under: overWork });
  loadFirstDocument(scene);
  drag.release({ x: 260, y: 60 });
  expect([...scene.nodes.values()].filter((node) => node.data?.role === 'link')).toEqual([]);
});

it('links nothing once an undo takes the source away mid-drag', () => {
  const scene = createFirstScene();
  const id = scene.batch('Draw box', () => scene.add({
    kind: 'mark', layer: 'boxes', parent: ID.page1, pose: { x: 40, y: 200, width: 120, height: 80 },
    data: { role: 'box', fill: {}, stroke: { width: 2 } },
  }));
  const deps = { scene, nodeAtPoint: (p: At) => overWork(p)[0] ?? null, snap: { begin: createBareSnapSession } };
  const ctxAt = (p: At) => ({
    deps, world: p, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 160, y: 240 }, current: p, affordance: { payload: { from: id } } },
  }) as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  const handle = invoker.start(ctxAt({ x: 160, y: 240 }));
  scene.undo();
  const before = scene.nodes.size;
  handle.onEnd?.(ctxAt({ x: 260, y: 60 }), 'commit');
  expect(scene.nodes.size).toBe(before);
});

it.each([
  ['hidden', (scene: StoatScene) => scene.setHidden(ID.start, true)],
  ['locked', (scene: StoatScene) => scene.setLocked(ID.start, true)],
  ['on a hidden layer', (scene: StoatScene) => scene.setLayerVisible('boxes', false)],
])('draws no preview and links nothing once the source is %s mid-drag', (_, change) => {
  const scene = createFirstScene();
  const drag = press(scene, { under: overWork });
  change(scene);
  expect(drag.handle.overlay?.()).toBeFalsy();
  expect(drag.release({ x: 260, y: 60 })).toEqual([]);
});

it('links nothing when let go off the canvas, over a box the canvas does not show', () => {
  const drag = press(createFirstScene(), { under: overWork, canvas: { width: 240, height: 320 } });
  expect(drag.release({ x: 260, y: 60 })).toEqual([]);
  const shown = press(createFirstScene(), { under: overWork, canvas: { width: 560, height: 320 } });
  expect(shown.release({ x: 260, y: 60 })).toEqual([[ID.start, ID.work]]);
});

it('links nothing to a box the source touches, which leaves the link no line to draw', () => {
  const scene = createFirstScene();
  // Start, moved to overlap Work.
  scene.setPose(ID.start, { x: 200, y: 40, width: 120, height: 80 });
  expect(press(scene, { under: overWork }).release({ x: 300, y: 60 })).toEqual([]);
});
